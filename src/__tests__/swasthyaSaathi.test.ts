import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  matchSpokenLanguageChoice,
  STRINGS,
  SUPPORTED_LANGUAGES,
} from '../i18n/languages';
import { classifyUtteranceCommand } from '../intents/commandRouter';
import {
  applyUtteranceToDraft,
  buildDraftPrompt,
  createEmptyDraft,
} from '../measurement/draftManager';
import { normalizeSpokenNumbers, parseMeasurementUtterance } from '../measurement/parser';
import { mapOcrBoxThroughCameraTransform } from '../ocr/coordinateMapper';
import { verifyNumericFieldsBeforePlayback } from '../ocr/numericVerifier';
import { resolveIntendedRow } from '../ocr/rowGrouping';
import type { NativeOcrCaptureResult } from '../plugins/swasthyaOcr';
import {
  deleteSavedMeasurement,
  inspectPersistedStoreSummary,
  listSavedMeasurements,
  saveConfirmedDraftToIndexedDb,
} from '../storage/db';

describe('Requirement 1: 11 Indian languages & unified spoken/typed routing', () => {
  it('recognizes number-repeat commands from code-mixed Hindi and Telugu transcripts', () => {
    expect(classifyUtteranceCommand('मेरा number दोहराएँ।', 'scan')).toEqual({ type: 'just_my_number' });
    expect(classifyUtteranceCommand('నా number మళ్లీ చెప్పండి.', 'scan')).toEqual({ type: 'just_my_number' });
  });
  it('supports all 11 required languages in native script and spoken names', () => {
    expect(SUPPORTED_LANGUAGES).toHaveLength(11);

    const expectedPairs: Array<[string, string]> = [
      ['বাংলা', 'bn-IN'],
      ['ગુજરાતી', 'gu-IN'],
      ['हिन्दी', 'hi-IN'],
      ['ಕನ್ನಡ', 'kn-IN'],
      ['മലയാളം', 'ml-IN'],
      ['मराठी', 'mr-IN'],
      ['ଓଡ଼ିଆ', 'od-IN'],
      ['ਪੰਜਾਬੀ', 'pa-IN'],
      ['தமிழ்', 'ta-IN'],
      ['తెలుగు', 'te-IN'],
      ['Indian English', 'en-IN'],
    ];

    for (const [utterance, code] of expectedPairs) {
      expect(matchSpokenLanguageChoice(utterance)).toBe(code);
      expect(STRINGS[code as keyof typeof STRINGS].welcomePrompt.length).toBeGreaterThan(10);
    }

    expect(STRINGS['en-IN'].welcomePrompt).toBe(
      'Would you like me to read a document or record a measurement?'
    );
  });
});

describe('Requirement 2: Camera coordinate transform & row reconstruction', () => {
  it('maps OCR boxes accurately across 90-degree rotation and center-crop scaling', () => {
    // Raw landscape sensor 1600x1200 rotated 90 deg -> upright 1200x1600 -> viewport 1080x1440 (same 3:4 aspect)
    const mapped = mapOcrBoxThroughCameraTransform(
      { left: 760, top: 200, right: 840, bottom: 1000 },
      {
        rawWidth: 1600,
        rawHeight: 1200,
        rotationDegrees: 90,
        viewportWidth: 1080,
        viewportHeight: 1440,
        coordsAlreadyRotated: false,
      }
    );
    expect(mapped.centerY).toBeCloseTo(0.5, 2);
    expect(mapped.left).toBeCloseTo(200 / 1200, 2);
    expect(mapped.right).toBeCloseTo(1000 / 1200, 2);
  });

  it('groups horizontal column entries into one row keeping test name, result, unit, and printed range', () => {
    const capture: NativeOcrCaptureResult = {
      frozenFrameDataUrl: 'data:image/jpeg;base64,AA==',
      imageWidth: 1080,
      imageHeight: 1440,
      rotationDegrees: 0,
      viewportWidth: 1080,
      viewportHeight: 1440,
      guideGlareRatio: 0.01,
      guideInkStrokeRatio: 0.03,
      lines: [
        { text: 'Hemoglobin', confidence: 0.96, angle: 0, box: { left: 75, top: 590, right: 260, bottom: 626 }, elements: [] },
        { text: '10.8', confidence: 0.96, angle: 0, box: { left: 520, top: 592, right: 595, bottom: 626 }, elements: [] },
        { text: 'g/dL', confidence: 0.95, angle: 0, box: { left: 690, top: 591, right: 760, bottom: 626 }, elements: [] },
        { text: '12.0 - 15.5', confidence: 0.95, angle: 0, box: { left: 820, top: 590, right: 985, bottom: 626 }, elements: [] },
        { text: 'Fasting Blood Glucose', confidence: 0.96, angle: 0, box: { left: 75, top: 750, right: 410, bottom: 786 }, elements: [] },
        { text: '126', confidence: 0.96, angle: 0, box: { left: 520, top: 750, right: 585, bottom: 786 }, elements: [] },
        { text: 'mg/dL', confidence: 0.95, angle: 0, box: { left: 690, top: 750, right: 785, bottom: 786 }, elements: [] },
        { text: '70 - 100', confidence: 0.95, angle: 0, box: { left: 820, top: 750, right: 955, bottom: 786 }, elements: [] },
      ],
    };

    const res = resolveIntendedRow(capture, 0.422);
    expect(res.status).toBe('matched_single');
    if (res.status === 'matched_single') {
      expect(res.row.label).toBe('Hemoglobin');
      expect(res.row.value).toBe('10.8');
      expect(res.row.unit).toBe('g/dL');
      expect(res.row.range).toBe('12.0 - 15.5');
    }
  });

  it('highlights both rows and asks Upper or lower when two rows match the guide', () => {
    const capture: NativeOcrCaptureResult = {
      frozenFrameDataUrl: 'data:image/jpeg;base64,AA==',
      imageWidth: 1080,
      imageHeight: 1440,
      rotationDegrees: 0,
      viewportWidth: 1080,
      viewportHeight: 1440,
      guideGlareRatio: 0.01,
      guideInkStrokeRatio: 0.03,
      lines: [
        { text: 'Hemoglobin  10.8  g/dL  12.0 - 15.5', confidence: 0.95, angle: 0, box: { left: 75, top: 610, right: 980, bottom: 646 }, elements: [] },
        { text: 'Fasting Blood Glucose  126  mg/dL  70 - 100', confidence: 0.95, angle: 0, box: { left: 75, top: 685, right: 980, bottom: 721 }, elements: [] },
      ],
    };

    const res = resolveIntendedRow(capture, 0.463);
    expect(res.status).toBe('ambiguous_two_rows');
    if (res.status === 'ambiguous_two_rows') {
      expect(res.upperRow.label).toContain('Hemoglobin');
      expect(res.lowerRow.label).toContain('Fasting Blood Glucose');
    }
  });

  it('detects glare hiding a decimal digit and requests a rescan', () => {
    const capture: NativeOcrCaptureResult = {
      frozenFrameDataUrl: 'data:image/jpeg;base64,AA==',
      imageWidth: 1080,
      imageHeight: 1440,
      rotationDegrees: 0,
      viewportWidth: 1080,
      viewportHeight: 1440,
      guideGlareRatio: 0.29,
      guideInkStrokeRatio: 0.03,
      lines: [
        { text: 'Hemoglobin  10.  g/dL  12.0 - 15.5', confidence: 0.55, angle: 0, box: { left: 75, top: 600, right: 980, bottom: 636 }, elements: [] },
      ],
    };

    const res = resolveIntendedRow(capture, 0.43);
    expect(res.status).toBe('unclear_glare_or_decimal');
  });

  it('offers a printed-copy prompt for unreadable handwriting', () => {
    const capture: NativeOcrCaptureResult = {
      frozenFrameDataUrl: 'data:image/jpeg;base64,AA==',
      imageWidth: 1080,
      imageHeight: 1440,
      rotationDegrees: 0,
      viewportWidth: 1080,
      viewportHeight: 1440,
      guideGlareRatio: 0.01,
      guideInkStrokeRatio: 0.085,
      lines: [],
    };
    const res = resolveIntendedRow(capture, 0.48);
    expect(res.status).toBe('unreadable_handwriting');
  });
});

describe('Requirement 3: Numeric verification before playback', () => {
  it('accepts Indic numerals matching exact source numbers and repairs dropped decimals', () => {
    const row = {
      id: 'row-0',
      index: 0,
      rect: { left: 0.1, top: 0.4, right: 0.9, bottom: 0.44, width: 0.8, height: 0.04, centerY: 0.42 },
      rawText: 'Hemoglobin  10.8  g/dL  12.0 - 15.5',
      columns: ['Hemoglobin', '10.8', 'g/dL', '12.0 - 15.5'],
      kind: 'lab' as const,
      label: 'Hemoglobin',
      value: '10.8',
      unit: 'g/dL',
      range: '12.0 - 15.5',
      minConfidence: 0.95,
      hasBrokenDecimal: false,
      hasMissingLabel: false,
      hasMissingResultWithUnitOrRange: false,
    };

    // Valid Devanagari numerals ("१०.८", "१२.०", "१५.५") pass verification!
    const validDevanagari = verifyNumericFieldsBeforePlayback(
      row,
      'हीमोग्लोबिन: परिणाम १०.८ g/dL, संदर्भ सीमा १२.० - १५.५',
      'hi-IN'
    );
    expect(validDevanagari.repairedFromSource).toBe(false);

    // Corrupted decimal ("108" instead of "10.8") is caught and repaired from verified source!
    const corrupted = verifyNumericFieldsBeforePlayback(
      row,
      'हीमोग्लोबिन: परिणाम 108 g/dL, सीमा 12.0 - 15.5',
      'hi-IN'
    );
    expect(corrupted.repairedFromSource).toBe(true);
    expect(corrupted.finalText).toContain('10.8');
    expect(corrupted.finalText).toContain('12.0 - 15.5');
  });
});

describe('Requirements 4 & 5: Measurements, corrections, code-mixed Marathi, echo guard, and idempotent IndexedDB', () => {
  it('handles 120/80 -> "The lower number was 82" -> duplicate confirmations -> strictly 1 IndexedDB record', async () => {
    const step1 = applyUtteranceToDraft({
      currentDraft: createEmptyDraft('2026-11-30T08:30:00.000Z'),
      utterance: 'My BP is one twenty over eighty',
      lang: 'en-IN',
    });

    expect(step1.action).toBe('prompt_confirm');
    expect(step1.assistantMessage).toBe(
      '120 over 80 millimetres of mercury. Save it with the current time?'
    );
    expect(step1.draft?.systolic).toBe(120);
    expect(step1.draft?.diastolic).toBe(80);
    const originalId = step1.draft!.entryId;
    const v1 = step1.draft!.version;

    // Partial correction: "The lower number was 82"
    const step2 = applyUtteranceToDraft({
      currentDraft: step1.draft,
      utterance: 'The lower number was 82',
      lang: 'en-IN',
    });

    expect(step2.action).toBe('prompt_confirm');
    expect(step2.draft?.entryId).toBe(originalId);
    expect(step2.draft?.systolic).toBe(120);
    expect(step2.draft?.diastolic).toBe(82);
    expect(step2.assistantMessage).toBe(
      '120 over 82 millimetres of mercury. Save it with the current time?'
    );

    // Stale confirmation for v1 must be ignored!
    const staleConfirm = applyUtteranceToDraft({
      currentDraft: step2.draft,
      utterance: 'yes',
      lang: 'en-IN',
      expectedConfirmVersion: v1,
    });
    expect(staleConfirm.action).toBe('stale_or_incomplete_confirm_ignored');

    // Assistant's own spoken "Save it?" must NOT trigger confirmation!
    const selfEcho = applyUtteranceToDraft({
      currentDraft: step2.draft,
      utterance: '120 over 82 millimetres of mercury. Save it with the current time?',
      lang: 'en-IN',
      lastAssistantPrompt: step2.assistantMessage,
    });
    expect(selfEcho.action).toBe('echo_ignored');

    // Confirm twice concurrently AND sequentially for latest version -> must create exactly 1 record!
    const confirm1 = applyUtteranceToDraft({
      currentDraft: step2.draft,
      utterance: 'yes',
      lang: 'en-IN',
      expectedConfirmVersion: step2.draft!.version,
    });
    expect(confirm1.action).toBe('confirm_ready_to_persist');

    await Promise.all([
      saveConfirmedDraftToIndexedDb(confirm1.draft!),
      saveConfirmedDraftToIndexedDb(confirm1.draft!),
    ]);
    await saveConfirmedDraftToIndexedDb(confirm1.draft!);

    const stored = await listSavedMeasurements();
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe(originalId);
    expect(stored[0].systolic).toBe(120);
    expect(stored[0].diastolic).toBe(82);
    expect(stored[0].unit).toBe('mmHg');

    const audit = await inspectPersistedStoreSummary();
    expect(audit.hasForbiddenFields).toBe(false);

    await deleteSavedMeasurement(originalId);
    expect(await listSavedMeasurements()).toHaveLength(0);
  });

  it('handles Marathi mixed speech "माझा pulse seventy-eight आहे." and correction "नाही, seventy-six"', () => {
    expect(normalizeSpokenNumbers('माझा pulse seventy-eight आहे.')).toContain('78');

    const s1 = applyUtteranceToDraft({
      currentDraft: createEmptyDraft(),
      utterance: 'माझा pulse seventy-eight आहे.',
      lang: 'mr-IN',
    });
    expect(s1.action).toBe('prompt_confirm');
    expect(s1.draft?.type).toBe('pulse');
    expect(s1.draft?.value).toBe(78);
    expect(s1.draft?.unit).toBe('bpm');
    expect(s1.assistantMessage).toContain('78');
    expect(s1.assistantMessage).toContain('bpm');

    const s2 = applyUtteranceToDraft({
      currentDraft: s1.draft,
      utterance: 'नाही, seventy-six',
      lang: 'mr-IN',
    });
    expect(s2.action).toBe('prompt_confirm');
    expect(s2.draft?.type).toBe('pulse');
    expect(s2.draft?.value).toBe(76);
    expect(s2.assistantMessage).toContain('76');
  });

  it('retains pulse when chatter masks digits, escalates after two unclear attempts, and asks missing temp/glucose units', () => {
    const u1 = applyUtteranceToDraft({
      currentDraft: createEmptyDraft(),
      utterance: 'माझा pulse ...',
      lang: 'mr-IN',
    });
    expect(u1.draft?.type).toBe('pulse');
    expect(u1.draft?.missingField).toBe('digits');
    expect(u1.offerPressHoldAndTapChoices).toBe(false);

    const u2 = applyUtteranceToDraft({
      currentDraft: u1.draft,
      utterance: 'हं आवाज ...',
      lang: 'mr-IN',
    });
    expect(u2.draft?.type).toBe('pulse');
    expect(u2.offerPressHoldAndTapChoices).toBe(true);

    // Temperature without unit asks °C vs °F
    const tempDraft = applyUtteranceToDraft({
      currentDraft: createEmptyDraft(),
      utterance: 'My temperature is ninety eight point six',
      lang: 'en-IN',
    });
    expect(tempDraft.draft?.value).toBe(98.6);
    expect(tempDraft.draft?.missingField).toBe('temp_unit');
    expect(tempDraft.draft?.readyToConfirm).toBe(false);

    // Glucose without unit asks mg/dL vs mmol/L
    const glucDraft = applyUtteranceToDraft({
      currentDraft: createEmptyDraft(),
      utterance: 'My glucose is 110',
      lang: 'en-IN',
    });
    expect(glucDraft.draft?.missingField).toBe('glucose_unit');

    // Language switch preserves draft
    const switchedPrompt = buildDraftPrompt(glucDraft.draft!, 'ta-IN');
    expect(switchedPrompt).toContain('110');
    expect(switchedPrompt).toContain('mg/dL');
  });

  it('routes spoken and typed intents identically across screens', () => {
    expect(classifyUtteranceCommand('Just my number', 'scan').type).toBe('just_my_number');
    expect(classifyUtteranceCommand('फक्त माझा आकडा', 'scan').type).toBe('just_my_number');
    expect(classifyUtteranceCommand('The line below', 'scan').type).toBe('line_below');
    expect(classifyUtteranceCommand('What does that test measure?', 'scan').type).toBe('explain_term');
    expect(parseMeasurementUtterance('Save it?').kind).toBe('assistant_echo_ignored');
  });
});
