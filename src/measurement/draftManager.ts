import { STRINGS, type LanguageCode } from '../i18n/languages';
import {
  parseMeasurementUtterance,
  type MeasurementType,
  type MeasurementUnit,
} from './parser';

export interface MeasurementDraft {
  /** Stable UUID reused across edits and duplicate confirmations of this draft */
  entryId: string;
  /** Increments on every modification; confirmation is accepted ONLY for the latest version */
  version: number;
  type?: MeasurementType;
  systolic?: number;
  diastolic?: number;
  value?: number;
  unit?: MeasurementUnit;
  timeDescription?: string;
  measuredAtIso: string;
  /** True only when all required fields & disambiguated units are present */
  readyToConfirm: boolean;
  missingField:
    | 'type'
    | 'digits'
    | 'bp_systolic'
    | 'bp_diastolic'
    | 'temp_unit'
    | 'glucose_unit'
    | null;
  unclearAttempts: number;
}

export interface DraftTransitionResult {
  draft: MeasurementDraft | null;
  action:
    | 'prompt_missing'
    | 'prompt_confirm'
    | 'confirm_ready_to_persist'
    | 'stale_or_incomplete_confirm_ignored'
    | 'echo_ignored'
    | 'cancelled';
  assistantMessage: string;
  offerPressHoldAndTapChoices: boolean;
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `m-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyDraft(nowIso = new Date().toISOString()): MeasurementDraft {
  return {
    entryId: makeUuid(),
    version: 1,
    measuredAtIso: nowIso,
    readyToConfirm: false,
    missingField: 'type',
    unclearAttempts: 0,
  };
}

function computeReadiness(draft: MeasurementDraft): {
  ready: boolean;
  missingField: MeasurementDraft['missingField'];
} {
  if (!draft.type) {
    return { ready: false, missingField: 'type' };
  }
  if (draft.type === 'bp') {
    if (draft.systolic === undefined && draft.diastolic === undefined) {
      return { ready: false, missingField: 'digits' };
    }
    if (draft.systolic === undefined) {
      return { ready: false, missingField: 'bp_systolic' };
    }
    if (draft.diastolic === undefined) {
      return { ready: false, missingField: 'bp_diastolic' };
    }
    return { ready: true, missingField: null };
  }

  if (draft.value === undefined) {
    return { ready: false, missingField: 'digits' };
  }

  if (draft.type === 'temperature' && draft.unit !== '°C' && draft.unit !== '°F') {
    return { ready: false, missingField: 'temp_unit' };
  }

  if (draft.type === 'glucose' && draft.unit !== 'mg/dL' && draft.unit !== 'mmol/L') {
    return { ready: false, missingField: 'glucose_unit' };
  }

  return { ready: true, missingField: null };
}

export function buildDraftPrompt(draft: MeasurementDraft, lang: LanguageCode): string {
  const s = STRINGS[lang];
  if (!draft.type || draft.missingField === 'type') {
    return s.askMeasurementStart;
  }

  const typeLabel = s.measurementNames[draft.type];

  if (draft.missingField === 'digits') {
    return s.askMissingDigits(typeLabel);
  }

  if (draft.missingField === 'bp_diastolic' && draft.systolic !== undefined) {
    return s.askBpMissingHalf(s.upper, draft.systolic);
  }

  if (draft.missingField === 'bp_systolic' && draft.diastolic !== undefined) {
    return s.askBpMissingHalf(s.lower, draft.diastolic);
  }

  if (draft.missingField === 'temp_unit' && draft.value !== undefined) {
    return s.askTempUnit(draft.value);
  }

  if (draft.missingField === 'glucose_unit' && draft.value !== undefined) {
    return s.askGlucoseUnit(draft.value);
  }

  // Ready to confirm! Format full read-back including unit:
  if (draft.type === 'bp' && draft.systolic !== undefined && draft.diastolic !== undefined) {
    return s.confirmBpCurrent(draft.systolic, draft.diastolic, draft.timeDescription);
  }

  const val = draft.value ?? 0;
  let spokenUnit = s.unitSpoken.bpm;
  if (draft.unit === '°C') spokenUnit = s.unitSpoken.celsius;
  else if (draft.unit === '°F') spokenUnit = s.unitSpoken.fahrenheit;
  else if (draft.unit === 'mg/dL') spokenUnit = s.unitSpoken.mgdl;
  else if (draft.unit === 'mmol/L') spokenUnit = s.unitSpoken.mmoll;

  return s.confirmSingleCurrent(typeLabel, val, spokenUnit, draft.timeDescription);
}

/**
 * Applies a spoken or typed user utterance to the current in-memory draft.
 * Preserves existing fields during partial corrections ("The lower number was 82",
 * "नाही, seventy-six"), retains measurement type when chatter masks digits,
 * escalates after two unclear attempts, and accepts confirmation ONLY for the latest version.
 */
export function applyUtteranceToDraft(params: {
  currentDraft: MeasurementDraft | null;
  utterance: string;
  lang: LanguageCode;
  lastAssistantPrompt?: string;
  expectedConfirmVersion?: number;
  nowIso?: string;
}): DraftTransitionResult {
  const s = STRINGS[params.lang];
  const baseDraft = params.currentDraft ?? createEmptyDraft(params.nowIso);
  const parsed = parseMeasurementUtterance(params.utterance, params.lastAssistantPrompt);

  if (parsed.kind === 'assistant_echo_ignored') {
    return {
      draft: baseDraft,
      action: 'echo_ignored',
      assistantMessage: buildDraftPrompt(baseDraft, params.lang),
      offerPressHoldAndTapChoices: baseDraft.unclearAttempts >= 2,
    };
  }

  if (parsed.kind === 'cancel') {
    return {
      draft: null,
      action: 'cancelled',
      assistantMessage: s.cancelled,
      offerPressHoldAndTapChoices: false,
    };
  }

  if (parsed.kind === 'confirm') {
    if (
      params.expectedConfirmVersion !== undefined &&
      params.expectedConfirmVersion !== baseDraft.version
    ) {
      return {
        draft: baseDraft,
        action: 'stale_or_incomplete_confirm_ignored',
        assistantMessage: buildDraftPrompt(baseDraft, params.lang),
        offerPressHoldAndTapChoices: baseDraft.unclearAttempts >= 2,
      };
    }

    if (!baseDraft.readyToConfirm) {
      return {
        draft: baseDraft,
        action: 'stale_or_incomplete_confirm_ignored',
        assistantMessage: buildDraftPrompt(baseDraft, params.lang),
        offerPressHoldAndTapChoices: baseDraft.unclearAttempts >= 2,
      };
    }

    return {
      draft: baseDraft,
      action: 'confirm_ready_to_persist',
      assistantMessage: s.saved,
      offerPressHoldAndTapChoices: false,
    };
  }

  if (parsed.kind === 'unclear') {
    const nextUnclear = baseDraft.unclearAttempts + 1;
    const updated: MeasurementDraft = {
      ...baseDraft,
      unclearAttempts: nextUnclear,
    };
    const baseMsg = buildDraftPrompt(updated, params.lang);
    const msg =
      nextUnclear >= 2 ? `${s.unclearSpeechFallbackHint} ${baseMsg}` : baseMsg;
    return {
      draft: updated,
      action: 'prompt_missing',
      assistantMessage: msg,
      offerPressHoldAndTapChoices: nextUnclear >= 2,
    };
  }

  // parsed.kind === 'measurement_input'
  const nextDraft: MeasurementDraft = {
    ...baseDraft,
    version: baseDraft.version + 1,
  };

  // Determine measurement type (keep existing type unless user switched to a new explicit type)
  if (parsed.measurementType && parsed.measurementType !== baseDraft.type) {
    nextDraft.type = parsed.measurementType;
    if (parsed.measurementType === 'bp') {
      nextDraft.unit = 'mmHg';
      nextDraft.value = undefined;
    } else if (parsed.measurementType === 'pulse') {
      nextDraft.unit = 'bpm';
      nextDraft.systolic = undefined;
      nextDraft.diastolic = undefined;
    } else {
      nextDraft.systolic = undefined;
      nextDraft.diastolic = undefined;
      if (baseDraft.type !== parsed.measurementType) {
        nextDraft.unit = undefined;
      }
    }
  }

  if (parsed.timeDescription) {
    nextDraft.timeDescription = parsed.timeDescription;
  }

  if (parsed.unit) {
    nextDraft.unit = parsed.unit;
  }

  let digitsCaptured = false;

  if (nextDraft.type === 'bp' || parsed.partialBpTarget) {
    nextDraft.type = 'bp';
    nextDraft.unit = 'mmHg';
    if (parsed.systolic !== undefined && parsed.diastolic !== undefined) {
      nextDraft.systolic = parsed.systolic;
      nextDraft.diastolic = parsed.diastolic;
      digitsCaptured = true;
    } else if (parsed.singleValue !== undefined) {
      digitsCaptured = true;
      if (parsed.partialBpTarget === 'lower') {
        nextDraft.diastolic = parsed.singleValue;
      } else if (parsed.partialBpTarget === 'upper') {
        nextDraft.systolic = parsed.singleValue;
      } else if (nextDraft.systolic !== undefined && nextDraft.diastolic === undefined) {
        nextDraft.diastolic = parsed.singleValue;
      } else if (nextDraft.diastolic !== undefined && nextDraft.systolic === undefined) {
        nextDraft.systolic = parsed.singleValue;
      } else {
        nextDraft.systolic = parsed.singleValue;
      }
    }
  } else if (parsed.singleValue !== undefined) {
    digitsCaptured = true;
    if (!nextDraft.type) {
      // Infer pulse only if bpm given; otherwise ask type or default based on unit
      if (parsed.unit === '°C' || parsed.unit === '°F') nextDraft.type = 'temperature';
      else if (parsed.unit === 'mg/dL' || parsed.unit === 'mmol/L') nextDraft.type = 'glucose';
      else if (parsed.unit === 'bpm') nextDraft.type = 'pulse';
    }
    nextDraft.value = parsed.singleValue;
    if (nextDraft.type === 'pulse' && !nextDraft.unit) {
      nextDraft.unit = 'bpm';
    }
  }

  // Increment unclearAttempts whenever digits are still missing (e.g., chatter masked the number in "माझा pulse ...")
  const answeredUnitQuestion = Boolean(parsed.unit) && nextDraft.value !== undefined;
  if (!digitsCaptured && !answeredUnitQuestion) {
    nextDraft.unclearAttempts = baseDraft.unclearAttempts + 1;
  } else {
    nextDraft.unclearAttempts = 0;
  }

  const readiness = computeReadiness(nextDraft);
  nextDraft.readyToConfirm = readiness.ready;
  nextDraft.missingField = readiness.missingField;

  const basePrompt = buildDraftPrompt(nextDraft, params.lang);
  const fullPrompt =
    nextDraft.unclearAttempts >= 2
      ? `${s.unclearSpeechFallbackHint} ${basePrompt}`
      : basePrompt;

  return {
    draft: nextDraft,
    action: readiness.ready ? 'prompt_confirm' : 'prompt_missing',
    assistantMessage: fullPrompt,
    offerPressHoldAndTapChoices: nextDraft.unclearAttempts >= 2,
  };
}
