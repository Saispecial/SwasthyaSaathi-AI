import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Activity,
  Camera,
  Check,
  FileText,
  Globe,
  History as HistoryIcon,
  Mic,
  RefreshCw,
  ShieldCheck,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import './App.css';
import { speechController } from './audio/speechController';
import {
  renderSampleFixtureToPngDataUrl,
  SAMPLE_FIXTURES,
  type SampleFixtureId,
} from './fixtures/sampleDocuments';
import {
  formatStructuredRowLocally,
  STRINGS,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
} from './i18n/languages';
import { classifyUtteranceCommand } from './intents/commandRouter';
import {
  applyUtteranceToDraft,
  buildDraftPrompt,
  createEmptyDraft,
  type MeasurementDraft,
} from './measurement/draftManager';
import { verifyNumericFieldsBeforePlayback } from './ocr/numericVerifier';
import {
  resolveIntendedRow,
  validateSingleSelectedRow,
  type ReconstructedRow,
  type ScanResolution,
} from './ocr/rowGrouping';
import { SwasthyaOcr, type NativeOcrCaptureResult } from './plugins/swasthyaOcr';
import {
  checkBackendHealthApi,
  explainTermGeminiApi,
  getEffectiveBackendUrl,
  getRuntimeSimulateGeminiOutage,
  setRuntimeBackendUrl,
  setRuntimeSimulateGeminiOutage,
  subscribeOutboundDisclosure,
  translateSelectedLineApi,
  type OutboundDisclosureKind,
} from './services/apiClient';
import {
  deleteSavedMeasurement,
  getSavedBackendUrl,
  getSavedLanguage,
  listSavedMeasurements,
  saveConfirmedDraftToIndexedDb,
  setSavedBackendUrl,
  setSavedLanguage,
  type SavedMeasurementRecord,
} from './storage/db';

type ScreenMode = 'onboarding' | 'home' | 'scan' | 'measure' | 'history';

export function App() {
  const [bootLoaded, setBootLoaded] = useState(false);
  const [screen, setScreen] = useState<ScreenMode>('onboarding');
  const [language, setLanguage] = useState<LanguageCode>('en-IN');
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);

  const [caption, setCaption] = useState<string>(STRINGS['en-IN'].chooseLanguageHint);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [holdRecordingActive, setHoldRecordingActive] = useState(false);
  const [disclosureKind, setDisclosureKind] = useState<OutboundDisclosureKind>(null);

  const [cameraPermission, setCameraPermission] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  const [micPermission, setMicPermission] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  const [typedInput, setTypedInput] = useState('');

  // Journey 1: Scan & Selected Row state
  const [guideNormalizedY, setGuideNormalizedY] = useState(0.45);
  const [cameraLive, setCameraLive] = useState(false);
  const [showSamplePicker, setShowSamplePicker] = useState(false);
  const [frozenCapture, setFrozenCapture] = useState<NativeOcrCaptureResult | null>(null);
  const [allRows, setAllRows] = useState<ReconstructedRow[]>([]);
  const [selectedRow, setSelectedRow] = useState<ReconstructedRow | null>(null);
  const [ambiguousPair, setAmbiguousPair] = useState<{
    upper: ReconstructedRow;
    lower: ReconstructedRow;
  } | null>(null);
  const [pendingBelowRow, setPendingBelowRow] = useState<ReconstructedRow | null>(null);
  const [translatedLine, setTranslatedLine] = useState<string>('');
  const [termExplanation, setTermExplanation] = useState<string>('');
  const [explainFailed, setExplainFailed] = useState(false);

  // Monotonic epoch & AbortController to ignore late replies for previously selected rows
  const rowEpochRef = useRef(0);
  const rowAbortRef = useRef<AbortController | null>(null);
  const activeRowIdRef = useRef<string | null>(null);

  // Journey 2: Measurement Draft & History state
  const [draft, setDraft] = useState<MeasurementDraft | null>(null);
  const [offerFallbackControls, setOfferFallbackControls] = useState(false);
  const [keypadBuffer, setKeypadBuffer] = useState('');
  const [historyItems, setHistoryItems] = useState<SavedMeasurementRecord[]>([]);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Backend config diagnostics
  const [backendUrlInput, setBackendUrlInput] = useState(getEffectiveBackendUrl());
  const [simOutageMode, setSimOutageMode] = useState<'none' | 'timeout' | '429'>(
    getRuntimeSimulateGeminiOutage()
  );
  const [healthStatus, setHealthStatus] = useState<string>('Not checked');

  const s = STRINGS[language];

  const speakAndCaption = useCallback(
    async (text: string, langOverride?: LanguageCode) => {
      const targetLang = langOverride ?? language;
      setCaption(text);
      await speechController.speak(text, targetLang);
    },
    [language]
  );

  // Subscribe to playback and active outbound network disclosure
  useEffect(() => {
    const unsubSpeak = speechController.subscribeSpeakingState(setIsSpeaking);
    const unsubDisc = subscribeOutboundDisclosure(setDisclosureKind);
    return () => {
      unsubSpeak();
      unsubDisc();
    };
  }, []);

  // Load saved language & backend URL from IndexedDB on startup
  useEffect(() => {
    (async () => {
      try {
        const savedBackend = await getSavedBackendUrl();
        if (savedBackend) {
          setRuntimeBackendUrl(savedBackend);
          setBackendUrlInput(savedBackend);
        }
        const savedLang = await getSavedLanguage();
        if (savedLang) {
          setLanguage(savedLang);
          setScreen('home');
          const welcome = STRINGS[savedLang].welcomePrompt;
          setCaption(welcome);
          void speechController.speak(welcome, savedLang);
        } else {
          setScreen('onboarding');
          setCaption(STRINGS['en-IN'].chooseLanguageHint);
        }

        if (Capacitor.isNativePlatform()) {
          const perms = await SwasthyaOcr.checkPermissionsStatus();
          setCameraPermission(perms.camera);
          setMicPermission(perms.microphone);
        }
      } catch {
        setScreen('onboarding');
      } finally {
        setBootLoaded(true);
      }
    })();
  }, []);

  // Manage transparent body class while live native CameraX preview is active
  useEffect(() => {
    if (cameraLive && screen === 'scan' && !frozenCapture) {
      document.body.classList.add('native-camera-live');
    } else {
      document.body.classList.remove('native-camera-live');
    }
    return () => {
      document.body.classList.remove('native-camera-live');
    };
  }, [cameraLive, screen, frozenCapture]);

  const stopLiveCamera = useCallback(async () => {
    setCameraLive(false);
    if (Capacitor.isNativePlatform()) {
      try {
        await SwasthyaOcr.stopCameraPreview();
      } catch {
        // ignore
      }
    }
  }, []);

  // Translate, verify numeric fields, and speak a newly selected row
  const translateVerifyAndSpeakRow = useCallback(
    async (row: ReconstructedRow, targetLang: LanguageCode) => {
      if (rowAbortRef.current) {
        rowAbortRef.current.abort();
      }
      const abort = new AbortController();
      rowAbortRef.current = abort;
      const myEpoch = ++rowEpochRef.current;
      activeRowIdRef.current = row.id;

      setSelectedRow(row);
      setAmbiguousPair(null);
      setPendingBelowRow(null);
      setTermExplanation('');
      setExplainFailed(false);

      // Build canonical English reading of the structured row first
      const englishSourceReading = formatStructuredRowLocally(row, 'en-IN');

      let candidateText = formatStructuredRowLocally(row, targetLang);
      if (targetLang !== 'en-IN' && navigator.onLine) {
        const apiRes = await translateSelectedLineApi({
          text: englishSourceReading,
          targetLanguageCode: targetLang,
          signal: abort.signal,
        });
        // Ignore late reply if user changed row or rescanned!
        if (myEpoch !== rowEpochRef.current || activeRowIdRef.current !== row.id) {
          return;
        }
        if (apiRes.ok && apiRes.translatedText) {
          candidateText = apiRes.translatedText;
        }
      }

      if (myEpoch !== rowEpochRef.current || activeRowIdRef.current !== row.id) {
        return;
      }

      // Mandatory numeric verification against the selected source row BEFORE playback!
      const verified = verifyNumericFieldsBeforePlayback(row, candidateText, targetLang);
      setTranslatedLine(verified.finalText);
      setCaption(verified.finalText);
      await speechController.speak(verified.finalText, targetLang);
    },
    []
  );

  // Apply language choice (either during onboarding or mid-journey while preserving row/draft!)
  const handleSelectLanguage = useCallback(
    async (newLang: LanguageCode) => {
      await speechController.interruptPlayback();
      setLanguage(newLang);
      setShowLanguageModal(false);
      await setSavedLanguage(newLang);

      if (screen === 'onboarding') {
        setScreen('home');
        await speakAndCaption(STRINGS[newLang].welcomePrompt, newLang);
        return;
      }

      // Preserve current row if on scan screen!
      if (screen === 'scan' && selectedRow) {
        await translateVerifyAndSpeakRow(selectedRow, newLang);
        return;
      }

      // Preserve current draft if on measurement screen!
      if (screen === 'measure' && draft) {
        const updatedPrompt = buildDraftPrompt(draft, newLang);
        await speakAndCaption(updatedPrompt, newLang);
        return;
      }

      await speakAndCaption(STRINGS[newLang].welcomePrompt, newLang);
    },
    [draft, screen, selectedRow, speakAndCaption, translateVerifyAndSpeakRow]
  );

  // Start Read Document journey (requests camera permission when needed; offers sample doc if denied)
  const enterScanJourney = useCallback(async () => {
    await speechController.interruptPlayback();
    rowEpochRef.current += 1;
    activeRowIdRef.current = null;
    setFrozenCapture(null);
    setSelectedRow(null);
    setAmbiguousPair(null);
    setPendingBelowRow(null);
    setTranslatedLine('');
    setTermExplanation('');
    setExplainFailed(false);
    setScreen('scan');

    if (Capacitor.isNativePlatform()) {
      const perm = await SwasthyaOcr.requestCameraAccess();
      setCameraPermission(perm.camera);
      if (perm.camera === 'granted') {
        setShowSamplePicker(false);
        try {
          await SwasthyaOcr.startCameraPreview({ guideNormalizedY });
          setCameraLive(true);
          await speakAndCaption(s.alignGuideHint);
          return;
        } catch {
          setCameraLive(false);
          setShowSamplePicker(true);
        }
      } else {
        setCameraLive(false);
        setShowSamplePicker(true);
        await speakAndCaption(s.cameraDeniedInfo);
        return;
      }
    } else {
      // Browser/desktop fallback: offer sample documents immediately
      setCameraPermission('denied');
      setShowSamplePicker(true);
      await speakAndCaption(s.alignGuideHint);
    }
  }, [guideNormalizedY, s.alignGuideHint, s.cameraDeniedInfo, speakAndCaption]);

  const applyCaptureOutcome = useCallback(
    async (capture: NativeOcrCaptureResult, targetGuideY: number) => {
      await stopLiveCamera();
      setFrozenCapture(capture);

      const resolution: ScanResolution = resolveIntendedRow(capture, targetGuideY);
      setAllRows(resolution.allRows);

      if (resolution.status === 'matched_single') {
        await translateVerifyAndSpeakRow(resolution.row, language);
        return;
      }

      if (resolution.status === 'ambiguous_two_rows') {
        setSelectedRow(null);
        setAmbiguousPair({
          upper: resolution.upperRow,
          lower: resolution.lowerRow,
        });
        await speakAndCaption(s.upperOrLower);
        return;
      }

      if (resolution.status === 'unclear_glare_or_decimal') {
        setSelectedRow(resolution.suspectRow ?? null);
        await speakAndCaption(s.glareHiddenDigit(resolution.affectedLabel));
        return;
      }

      if (resolution.status === 'unmatched_value') {
        setSelectedRow(resolution.suspectRow);
        await speakAndCaption(s.unmatchedValuePrompt(resolution.orphanValue));
        return;
      }

      if (resolution.status === 'unreadable_handwriting') {
        setSelectedRow(null);
        await speakAndCaption(s.printedCopyPrompt);
        return;
      }

      setSelectedRow(null);
      await speakAndCaption(s.unclearRowPrompt);
    },
    [
      language,
      s.glareHiddenDigit,
      s.printedCopyPrompt,
      s.unclearRowPrompt,
      s.unmatchedValuePrompt,
      s.upperOrLower,
      speakAndCaption,
      stopLiveCamera,
      translateVerifyAndSpeakRow,
    ]
  );

  // Capture live rear-camera frame and run bundled ML Kit Text Recognition v2
  const handleCaptureLiveFrame = useCallback(async () => {
    await speechController.interruptPlayback();
    if (Capacitor.isNativePlatform() && cameraLive) {
      try {
        const capture = await SwasthyaOcr.captureFrameAndRecognize({ guideNormalizedY });
        await applyCaptureOutcome(capture, guideNormalizedY);
        return;
      } catch {
        setShowSamplePicker(true);
      }
    }
    setShowSamplePicker(true);
  }, [applyCaptureOutcome, cameraLive, guideNormalizedY]);

  // Run bundled on-device ML Kit OCR on one of the sample clinical sheets
  const handleScanSampleFixture = useCallback(
    async (fixtureId: SampleFixtureId, customGuideY?: number) => {
      await speechController.interruptPlayback();
      const targetY =
        customGuideY ??
        SAMPLE_FIXTURES.find((f) => f.id === fixtureId)?.defaultGuideY ??
        guideNormalizedY;
      setGuideNormalizedY(targetY);

      const rendered = renderSampleFixtureToPngDataUrl(fixtureId);

      if (Capacitor.isNativePlatform()) {
        const nativeCapture = await SwasthyaOcr.recognizeBase64Image({
          base64Png: rendered.base64Png,
          guideNormalizedY: targetY,
        });
        await applyCaptureOutcome(nativeCapture, targetY);
        return;
      }

      // Deterministic web fallback when running in non-Android desktop preview
      const fallbackLines =
        fixtureId === 'two_row_lab'
          ? [
              {
                text: 'Hemoglobin',
                confidence: 0.96,
                angle: 0,
                box: { left: 75, top: 590, right: 260, bottom: 626 },
                elements: [],
              },
              {
                text: '10.8',
                confidence: 0.96,
                angle: 0,
                box: { left: 520, top: 590, right: 595, bottom: 626 },
                elements: [],
              },
              {
                text: 'g/dL',
                confidence: 0.95,
                angle: 0,
                box: { left: 690, top: 590, right: 760, bottom: 626 },
                elements: [],
              },
              {
                text: '12.0 - 15.5',
                confidence: 0.95,
                angle: 0,
                box: { left: 820, top: 590, right: 985, bottom: 626 },
                elements: [],
              },
              {
                text: 'Fasting Blood Glucose',
                confidence: 0.96,
                angle: 0,
                box: { left: 75, top: 692, right: 410, bottom: 728 },
                elements: [],
              },
              {
                text: '126',
                confidence: 0.96,
                angle: 0,
                box: { left: 520, top: 692, right: 585, bottom: 728 },
                elements: [],
              },
              {
                text: 'mg/dL',
                confidence: 0.95,
                angle: 0,
                box: { left: 690, top: 692, right: 785, bottom: 728 },
                elements: [],
              },
              {
                text: '70 - 100',
                confidence: 0.95,
                angle: 0,
                box: { left: 820, top: 692, right: 955, bottom: 728 },
                elements: [],
              },
            ]
          : fixtureId === 'obscured_decimal_lab'
            ? [
                {
                  text: 'Hemoglobin',
                  confidence: 0.94,
                  angle: 0,
                  box: { left: 75, top: 590, right: 260, bottom: 626 },
                  elements: [],
                },
                {
                  text: '10.',
                  confidence: 0.52,
                  angle: 0,
                  box: { left: 520, top: 590, right: 568, bottom: 626 },
                  elements: [],
                },
                {
                  text: 'g/dL',
                  confidence: 0.94,
                  angle: 0,
                  box: { left: 690, top: 590, right: 760, bottom: 626 },
                  elements: [],
                },
                {
                  text: '12.0 - 15.5',
                  confidence: 0.94,
                  angle: 0,
                  box: { left: 820, top: 590, right: 985, bottom: 626 },
                  elements: [],
                },
              ]
            : fixtureId === 'fictional_prescription'
              ? [
                  {
                    text: 'Tab. Metformin 500 mg   1 tablet twice daily after food   30 days',
                    confidence: 0.96,
                    angle: 0,
                    box: { left: 75, top: 616, right: 980, bottom: 652 },
                    elements: [],
                  },
                  {
                    text: 'Tab. Amlodipine 5 mg   1 tablet once daily in the morning   30 days',
                    confidence: 0.96,
                    angle: 0,
                    box: { left: 75, top: 730, right: 995, bottom: 766 },
                    elements: [],
                  },
                ]
              : [];

      await applyCaptureOutcome(
        {
          frozenFrameDataUrl: rendered.dataUrl,
          imageWidth: rendered.width,
          imageHeight: rendered.height,
          rotationDegrees: 0,
          viewportWidth: rendered.width,
          viewportHeight: rendered.height,
          lines: fallbackLines,
          guideGlareRatio: fixtureId === 'obscured_decimal_lab' ? 0.28 : 0.01,
          guideInkStrokeRatio: fixtureId === 'unreadable_handwriting' ? 0.09 : 0.03,
        },
        targetY
      );
    },
    [applyCaptureOutcome, guideNormalizedY]
  );

  // Row follow-up actions: "Just my number", "The line below", "What does that test measure?"
  const handleJustMyNumber = useCallback(async () => {
    if (!selectedRow) return;
    await speechController.interruptPlayback();
    if (selectedRow.value) {
      const msg = s.justNumberTemplate(selectedRow.value, selectedRow.unit || '');
      await speakAndCaption(msg);
    } else {
      const nums = selectedRow.rawText.match(/\d+(?:\.\d+)?\s*(?:mg|mcg|g\/dL|mg\/dL|mmol\/L|%)?/i);
      await speakAndCaption(nums ? nums[0] : selectedRow.rawText);
    }
  }, [s, selectedRow, speakAndCaption]);

  const handleLineBelow = useCallback(async () => {
    if (!selectedRow || allRows.length === 0) return;
    await speechController.interruptPlayback();
    const contentRows = allRows.filter((r) => r.kind !== 'header');
    const curIdx = contentRows.findIndex((r) => r.id === selectedRow.id);
    const nextRow =
      curIdx >= 0 && curIdx + 1 < contentRows.length ? contentRows[curIdx + 1] : null;
    if (!nextRow) {
      await speakAndCaption(s.unclearRowPrompt);
      return;
    }
    // Increment epoch so any pending reply for the old row is ignored!
    rowEpochRef.current += 1;
    if (rowAbortRef.current) rowAbortRef.current.abort();
    setPendingBelowRow(nextRow);
    await speakAndCaption(s.thisOne);
  }, [allRows, s.thisOne, s.unclearRowPrompt, selectedRow, speakAndCaption]);

  const handleConfirmDisambiguatedRow = useCallback(
    async (chosen: ReconstructedRow) => {
      if (!frozenCapture) return;
      const checked = validateSingleSelectedRow(
        chosen,
        frozenCapture.guideGlareRatio,
        allRows
      );
      if (checked.status === 'matched_single') {
        await translateVerifyAndSpeakRow(checked.row, language);
      } else if (checked.status === 'unclear_glare_or_decimal') {
        setAmbiguousPair(null);
        setPendingBelowRow(null);
        setSelectedRow(chosen);
        await speakAndCaption(s.glareHiddenDigit(checked.affectedLabel));
      } else if (checked.status === 'unmatched_value') {
        setAmbiguousPair(null);
        setPendingBelowRow(null);
        setSelectedRow(chosen);
        await speakAndCaption(s.unmatchedValuePrompt(checked.orphanValue));
      }
    },
    [
      allRows,
      frozenCapture,
      language,
      s.glareHiddenDigit,
      s.unmatchedValuePrompt,
      speakAndCaption,
      translateVerifyAndSpeakRow,
    ]
  );

  const handleExplainTerm = useCallback(async () => {
    if (!selectedRow) return;
    await speechController.interruptPlayback();

    const myEpoch = ++rowEpochRef.current;
    if (rowAbortRef.current) rowAbortRef.current.abort();
    const abort = new AbortController();
    rowAbortRef.current = abort;
    activeRowIdRef.current = selectedRow.id;

    const term = selectedRow.medicalTerm || selectedRow.label;
    const contextKind = selectedRow.kind === 'prescription' ? 'medicine' : 'lab_test';

    const res = await explainTermGeminiApi({
      term,
      contextKind,
      targetLanguageCode: language,
      signal: abort.signal,
    });

    // Stale-reply check: ignore late explanation if row or epoch changed!
    if (myEpoch !== rowEpochRef.current || activeRowIdRef.current !== selectedRow.id) {
      return;
    }

    if (res.ok && res.explanation) {
      setExplainFailed(false);
      setTermExplanation(res.explanation);
      await speakAndCaption(res.explanation);
    } else if (res.error !== 'ABORTED') {
      // Retain selected row and offer repeat!
      setExplainFailed(true);
      setTermExplanation('');
      await speakAndCaption(s.explainUnavailable);
    }
  }, [language, s.explainUnavailable, selectedRow, speakAndCaption]);

  // Journey 2: Record, correct, and confirm measurement
  const enterMeasurementJourney = useCallback(
    async (initialUtterance?: string) => {
      await stopLiveCamera();
      await speechController.interruptPlayback();
      setScreen('measure');
      const freshDraft = createEmptyDraft();
      setDraft(freshDraft);
      setOfferFallbackControls(false);
      setKeypadBuffer('');

      if (initialUtterance) {
        const outcome = applyUtteranceToDraft({
          currentDraft: freshDraft,
          utterance: initialUtterance,
          lang: language,
          lastAssistantPrompt: speechController.getLastSpokenText(),
        });
        setDraft(outcome.draft);
        setOfferFallbackControls(outcome.offerPressHoldAndTapChoices);
        await speakAndCaption(outcome.assistantMessage);
      } else {
        await speakAndCaption(s.askMeasurementStart);
      }
    },
    [language, s.askMeasurementStart, speakAndCaption, stopLiveCamera]
  );

  const processMeasurementInput = useCallback(
    async (utterance: string, expectedConfirmVersion?: number) => {
      await speechController.interruptPlayback();
      const outcome = applyUtteranceToDraft({
        currentDraft: draft,
        utterance,
        lang: language,
        lastAssistantPrompt: speechController.getLastSpokenText(),
        expectedConfirmVersion,
      });

      if (outcome.action === 'echo_ignored' || outcome.action === 'stale_or_incomplete_confirm_ignored') {
        return;
      }

      if (outcome.action === 'cancelled') {
        setDraft(null);
        setOfferFallbackControls(false);
        await speakAndCaption(s.cancelled);
        return;
      }

      if (outcome.action === 'confirm_ready_to_persist' && outcome.draft) {
        // Persist to IndexedDB FIRST; announce "Saved" ONLY after IndexedDB write succeeds!
        await saveConfirmedDraftToIndexedDb(outcome.draft);
        const items = await listSavedMeasurements();
        setHistoryItems(items);
        await speakAndCaption(s.saved);
        return;
      }

      setDraft(outcome.draft);
      setOfferFallbackControls(outcome.offerPressHoldAndTapChoices);
      await speakAndCaption(outcome.assistantMessage);
    },
    [draft, language, s.cancelled, s.saved, speakAndCaption]
  );

  const enterHistoryScreen = useCallback(async () => {
    await stopLiveCamera();
    await speechController.interruptPlayback();
    const items = await listSavedMeasurements();
    setHistoryItems(items);
    setPendingDeleteId(null);
    setScreen('history');
  }, [stopLiveCamera]);

  // Unified handler for BOTH spoken transcripts and typed requests!
  const handleUnifiedUserUtterance = useCallback(
    async (rawText: string) => {
      const cmd = classifyUtteranceCommand(rawText, screen);

      switch (cmd.type) {
        case 'switch_language':
          await handleSelectLanguage(cmd.lang);
          return;
        case 'stop_playback':
          await speechController.interruptPlayback();
          return;
        case 'go_scan':
          await enterScanJourney();
          return;
        case 'go_measure':
          await enterMeasurementJourney(cmd.initialUtterance);
          return;
        case 'go_history':
          await enterHistoryScreen();
          return;
        case 'capture_line':
          await handleCaptureLiveFrame();
          return;
        case 'choose_upper':
          if (ambiguousPair) await handleConfirmDisambiguatedRow(ambiguousPair.upper);
          return;
        case 'choose_lower':
          if (ambiguousPair) await handleConfirmDisambiguatedRow(ambiguousPair.lower);
          return;
        case 'just_my_number':
          await handleJustMyNumber();
          return;
        case 'line_below':
          await handleLineBelow();
          return;
        case 'explain_term':
          await handleExplainTerm();
          return;
        case 'repeat_row':
          if (selectedRow) await translateVerifyAndSpeakRow(selectedRow, language);
          return;
        case 'rescan':
          await enterScanJourney();
          return;
        case 'affirm':
          if (pendingBelowRow) {
            await handleConfirmDisambiguatedRow(pendingBelowRow);
          }
          return;
        case 'negate_or_cancel':
          if (pendingBelowRow) {
            setPendingBelowRow(null);
            if (selectedRow) await speakAndCaption(translatedLine || selectedRow.rawText);
          }
          return;
        case 'delegate_to_measurement':
          await processMeasurementInput(cmd.utterance);
          return;
        case 'unrecognized':
          if (screen === 'onboarding') {
            await speakAndCaption(STRINGS['en-IN'].chooseLanguageHint, 'en-IN');
          } else if (screen === 'measure') {
            await processMeasurementInput(cmd.utterance);
          }
          return;
      }
    },
    [
      ambiguousPair,
      enterHistoryScreen,
      enterMeasurementJourney,
      enterScanJourney,
      handleCaptureLiveFrame,
      handleConfirmDisambiguatedRow,
      handleExplainTerm,
      handleJustMyNumber,
      handleLineBelow,
      handleSelectLanguage,
      language,
      pendingBelowRow,
      processMeasurementInput,
      screen,
      selectedRow,
      speakAndCaption,
      translateVerifyAndSpeakRow,
      translatedLine,
    ]
  );

  // Microphone toggle / press-and-hold handlers
  const handleToggleMic = useCallback(async () => {
    if (isRecording) {
      setIsRecording(false);
      const stt = await speechController.stopRecordingAndTranscribe(
        screen === 'onboarding' ? undefined : language
      );
      if (stt.ok && stt.transcript) {
        await handleUnifiedUserUtterance(stt.transcript);
      } else if (screen === 'measure') {
        await processMeasurementInput('');
      }
      return;
    }

    if (Capacitor.isNativePlatform()) {
      const perm = await SwasthyaOcr.requestMicrophoneAccess();
      setMicPermission(perm.microphone);
      if (perm.microphone === 'denied') {
        setCaption(s.micDeniedInfo);
        return;
      }
    }

    const res = await speechController.startRecording();
    if (res.started) {
      setIsRecording(true);
    } else {
      setMicPermission('denied');
      setCaption(s.micDeniedInfo);
    }
  }, [handleUnifiedUserUtterance, isRecording, language, processMeasurementInput, s.micDeniedInfo, screen]);

  const handlePressHoldStart = useCallback(async () => {
    if (holdRecordingActive || isRecording) return;
    const res = await speechController.startRecording();
    if (res.started) {
      setHoldRecordingActive(true);
      setIsRecording(true);
    }
  }, [holdRecordingActive, isRecording]);

  const handlePressHoldEnd = useCallback(async () => {
    if (!holdRecordingActive) return;
    setHoldRecordingActive(false);
    setIsRecording(false);
    const stt = await speechController.stopRecordingAndTranscribe(language);
    if (stt.ok && stt.transcript) {
      await handleUnifiedUserUtterance(stt.transcript);
    } else if (screen === 'measure') {
      await processMeasurementInput('');
    }
  }, [handleUnifiedUserUtterance, holdRecordingActive, language, processMeasurementInput, screen]);

  const handleSubmitTyped = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const val = typedInput.trim();
      if (!val) return;
      setTypedInput('');
      await handleUnifiedUserUtterance(val);
    },
    [handleUnifiedUserUtterance, typedInput]
  );

  if (!bootLoaded) {
    return null;
  }

  return (
    <div className="app-shell">
      {/* Top Navigation & Immediate Stop / Language Switcher */}
      <header className="top-bar">
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
          onClick={() => {
            if (screen !== 'onboarding') {
              void stopLiveCamera();
              void speechController.interruptPlayback();
              setScreen('home');
            }
          }}
          role="button"
          aria-label="Home"
        >
          <h1 className="brand-title">SwasthyaSaathi AI</h1>
        </div>

        <div className="top-actions">
          {isSpeaking && (
            <button
              type="button"
              id="btn-stop-playback"
              className="pill-btn stop-btn"
              onClick={() => void speechController.interruptPlayback()}
            >
              <Square size={14} style={{ display: 'inline', marginRight: 4 }} />
              {s.stopSpeaking}
            </button>
          )}
          <button
            type="button"
            id="btn-language-switcher"
            className="pill-btn"
            aria-label="Switch language"
            onClick={() => setShowLanguageModal((v) => !v)}
          >
            <Globe size={15} style={{ display: 'inline', marginRight: 5 }} />
            {SUPPORTED_LANGUAGES.find((l) => l.code === language)?.nativeName}
          </button>
          <button
            type="button"
            id="btn-backend-settings"
            className="pill-btn"
            aria-label="Service settings"
            onClick={() => setShowSettingsSheet((v) => !v)}
          >
            HTTPS
          </button>
        </div>
      </header>

      {/* Privacy & Data Leaving Phone Disclosure */}
      <div className="disclosure-banner" role="note">
        <ShieldCheck size={18} style={{ flexShrink: 0 }} />
        <span>{s.privacyNotice}</span>
      </div>

      {disclosureKind && (
        <div className="disclosure-live-pill" role="status">
          {disclosureKind === 'audio'
            ? s.sendingAudioBadge
            : disclosureKind === 'medical-term'
              ? s.sendingTermBadge
              : s.sendingSelectedTextBadge}
        </div>
      )}

      {/* Backend / Test Diagnostics Sheet */}
      {showSettingsSheet && (
        <section className="card-panel" style={{ margin: '10px 14px 0' }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '1rem' }}>HTTPS Backend & Resilience Settings</h2>
          <label style={{ display: 'block', fontSize: '0.88rem', marginBottom: 6 }}>
            Next.js HTTPS API Base URL:
          </label>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            <input
              id="input-backend-url"
              className="text-entry"
              value={backendUrlInput}
              onChange={(e) => setBackendUrlInput(e.target.value)}
            />
            <button
              type="button"
              id="btn-save-backend-url"
              className="send-btn"
              onClick={async () => {
                setRuntimeBackendUrl(backendUrlInput);
                await setSavedBackendUrl(backendUrlInput);
                const h = await checkBackendHealthApi();
                setHealthStatus(
                  h.reachable
                    ? `Connected (HTTPS=${Boolean(h.https)}, Sarvam=${Boolean(h.providers?.sarvamConfigured)}, Gemini=${Boolean(h.providers?.geminiConfigured)}, OpenRouter=${Boolean(h.providers?.openRouterConfigured)})`
                    : 'Unreachable (offline / local mode active)'
                );
              }}
            >
              Apply
            </button>
          </div>

          <label style={{ display: 'block', fontSize: '0.88rem', marginBottom: 6 }}>
            Simulate Gemini Outage (Verification):
          </label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {(['none', 'timeout', '429'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                id={`btn-sim-gemini-${mode}`}
                className={`choice-btn ${simOutageMode === mode ? 'filled' : ''}`}
                style={{ minHeight: 40, padding: '6px 12px', fontSize: '0.88rem' }}
                onClick={() => {
                  setSimOutageMode(mode);
                  setRuntimeSimulateGeminiOutage(mode);
                }}
              >
                {mode === 'none' ? 'Normal Gemini' : `Simulate ${mode}`}
              </button>
            ))}
          </div>
          <div style={{ fontSize: '0.82rem', color: '#475569' }}>Status: {healthStatus}</div>
        </section>
      )}

      {/* Language Switch Modal (preserves current row or draft!) */}
      {showLanguageModal && (
        <section className="card-panel" style={{ margin: '10px 14px 0' }} aria-label="Language chooser">
          <h2 style={{ margin: '0 0 10px', fontSize: '1.05rem' }}>{s.chooseLanguageTitle}</h2>
          <div className="lang-grid">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                id={`modal-lang-${lang.code}`}
                className={`lang-btn ${language === lang.code ? 'active' : ''}`}
                onClick={() => void handleSelectLanguage(lang.code)}
              >
                <span className="lang-native">{lang.nativeName}</span>
                <span className="lang-eng">{lang.englishName}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Spoken + Captioned Assistant Card */}
      <section className="caption-card" aria-live="polite">
        <p id="assistant-caption" className="caption-text">
          {caption}
        </p>
      </section>

      {/* Main Screen Content */}
      <main className="main-area">
        {/* 1. First Launch Onboarding: Microphone + 11 Language Scripts */}
        {screen === 'onboarding' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 8px' }}>
              <button
                type="button"
                id="btn-onboarding-mic"
                className={`mic-fab ${isRecording ? 'recording' : ''}`}
                style={{ width: 76, height: 76 }}
                aria-label="Speak language choice"
                onClick={() => void handleToggleMic()}
              >
                <Mic size={34} />
              </button>
            </div>
            <div className="lang-grid">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  id={`lang-choice-${lang.code}`}
                  className="lang-btn"
                  onClick={() => void handleSelectLanguage(lang.code)}
                >
                  <span className="lang-native">{lang.nativeName}</span>
                  <span className="lang-eng">{lang.englishName}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* 2. Home Screen: Large Read document, Record measurement, History controls */}
        {screen === 'home' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 6 }}>
            <button
              type="button"
              id="btn-home-read-document"
              className="jumbo-btn jumbo-primary"
              onClick={() => void enterScanJourney()}
            >
              <FileText size={30} />
              <span>{s.readDocument}</span>
            </button>

            <button
              type="button"
              id="btn-home-record-measurement"
              className="jumbo-btn jumbo-secondary"
              onClick={() => void enterMeasurementJourney()}
            >
              <Activity size={30} />
              <span>{s.recordMeasurement}</span>
            </button>

            <button
              type="button"
              id="btn-home-history"
              className="jumbo-btn jumbo-neutral"
              onClick={() => void enterHistoryScreen()}
            >
              <HistoryIcon size={30} />
              <span>{s.history}</span>
            </button>
          </div>
        )}

        {/* 3. Journey 1: Read the Intended Printed Line */}
        {screen === 'scan' && (
          <>
            <div
              id="scan-viewport"
              className={`camera-viewport ${!frozenCapture ? 'live-preview' : ''}`}
              style={
                frozenCapture
                  ? { aspectRatio: `${frozenCapture.imageWidth} / ${frozenCapture.imageHeight}` }
                  : undefined
              }
              onClick={() => {
                if (!frozenCapture && cameraLive) {
                  void handleCaptureLiveFrame();
                }
              }}
              role="button"
              aria-label="Camera scan frame"
            >
              {frozenCapture ? (
                <img
                  src={frozenCapture.frozenFrameDataUrl}
                  alt="Captured document frame"
                  className="frozen-image"
                />
              ) : (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'center',
                    padding: 12,
                    color: '#ffffff',
                    fontWeight: 700,
                    textShadow: '0 1px 4px rgba(0,0,0,0.8)',
                  }}
                >
                  {cameraPermission === 'denied' ? s.cameraDeniedInfo : s.alignGuideHint}
                </div>
              )}

              {/* Horizontal Reading Guide */}
              {!frozenCapture && (
                <div
                  className="guide-band"
                  style={{ top: `${guideNormalizedY * 100}%` }}
                >
                  <span
                    style={{
                      background: '#facc15',
                      color: '#0f172a',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      padding: '2px 6px',
                      borderRadius: 4,
                    }}
                  >
                    GUIDE
                  </span>
                </div>
              )}

              {/* Single Selected Row Highlight Overlay */}
              {frozenCapture && selectedRow && !ambiguousPair && (
                <div
                  id="highlight-selected-row"
                  className="row-highlight-box"
                  style={{
                    left: `${Math.max(1, selectedRow.rect.left * 100 - 1)}%`,
                    top: `${Math.max(1, selectedRow.rect.top * 100 - 0.8)}%`,
                    width: `${Math.min(98, selectedRow.rect.width * 100 + 2)}%`,
                    height: `${Math.max(3.5, selectedRow.rect.height * 100 + 1.6)}%`,
                  }}
                />
              )}

              {/* Pending "The line below" -> "This one?" Highlight */}
              {frozenCapture && pendingBelowRow && (
                <div
                  id="highlight-pending-below-row"
                  className="row-highlight-box pending-candidate"
                  style={{
                    left: `${Math.max(1, pendingBelowRow.rect.left * 100 - 1)}%`,
                    top: `${Math.max(1, pendingBelowRow.rect.top * 100 - 0.8)}%`,
                    width: `${Math.min(98, pendingBelowRow.rect.width * 100 + 2)}%`,
                    height: `${Math.max(3.5, pendingBelowRow.rect.height * 100 + 1.6)}%`,
                  }}
                />
              )}

              {/* Two-Row Disambiguation Highlights ("Upper or lower?") */}
              {frozenCapture && ambiguousPair && (
                <>
                  <div
                    id="highlight-upper-row"
                    className="row-highlight-box upper-candidate"
                    style={{
                      left: `${Math.max(1, ambiguousPair.upper.rect.left * 100 - 1)}%`,
                      top: `${Math.max(1, ambiguousPair.upper.rect.top * 100 - 0.6)}%`,
                      width: `${Math.min(98, ambiguousPair.upper.rect.width * 100 + 2)}%`,
                      height: `${Math.max(3.5, ambiguousPair.upper.rect.height * 100 + 1.2)}%`,
                    }}
                  />
                  <div
                    id="highlight-lower-row"
                    className="row-highlight-box lower-candidate"
                    style={{
                      left: `${Math.max(1, ambiguousPair.lower.rect.left * 100 - 1)}%`,
                      top: `${Math.max(1, ambiguousPair.lower.rect.top * 100 - 0.6)}%`,
                      width: `${Math.min(98, ambiguousPair.lower.rect.width * 100 + 2)}%`,
                      height: `${Math.max(3.5, ambiguousPair.lower.rect.height * 100 + 1.2)}%`,
                    }}
                  />
                </>
              )}
            </div>

            {/* Capture / Sample Document Controls when Live */}
            {!frozenCapture && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {cameraLive && (
                  <button
                    type="button"
                    id="btn-capture-line"
                    className="jumbo-btn jumbo-primary"
                    onClick={() => void handleCaptureLiveFrame()}
                  >
                    <Camera size={26} />
                    <span>{s.readThisLine}</span>
                  </button>
                )}

                <button
                  type="button"
                  id="btn-toggle-samples"
                  className="choice-btn"
                  onClick={() => setShowSamplePicker((v) => !v)}
                >
                  {s.useSampleDocument}
                </button>
              </div>
            )}

            {/* Sample / Printable Clinical Test Sheets (Camera-denied fallback & deterministic verification) */}
            {(showSamplePicker || cameraPermission === 'denied') && !frozenCapture && (
              <div className="card-panel">
                <div style={{ fontWeight: 800, marginBottom: 8 }}>{s.useSampleDocument}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {SAMPLE_FIXTURES.map((fx) => (
                    <button
                      key={fx.id}
                      type="button"
                      id={`btn-sample-${fx.id}`}
                      className="choice-btn"
                      style={{ textAlign: 'left' }}
                      onClick={() => void handleScanSampleFixture(fx.id)}
                    >
                      <div>{fx.title}</div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 500, color: '#475569' }}>
                        {fx.subtitle}
                      </div>
                    </button>
                  ))}
                  <button
                    type="button"
                    id="btn-sample-two-row-ambiguous"
                    className="choice-btn"
                    style={{ textAlign: 'left' }}
                    onClick={() => void handleScanSampleFixture('two_row_lab', 0.465)}
                  >
                    <div>Two-Row Lab Report (Guide Between Both Rows)</div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 500, color: '#475569' }}>
                      Triggers “Upper or lower?” two-row disambiguation
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* Disambiguation Choices: "Upper or lower?" */}
            {ambiguousPair && (
              <div className="card-panel">
                <div style={{ fontWeight: 800, marginBottom: 8 }}>{s.upperOrLower}</div>
                <div className="action-grid-2">
                  <button
                    type="button"
                    id="btn-choose-upper"
                    className="choice-btn filled"
                    onClick={() => void handleConfirmDisambiguatedRow(ambiguousPair.upper)}
                  >
                    {s.upper}
                  </button>
                  <button
                    type="button"
                    id="btn-choose-lower"
                    className="choice-btn filled"
                    onClick={() => void handleConfirmDisambiguatedRow(ambiguousPair.lower)}
                  >
                    {s.lower}
                  </button>
                </div>
              </div>
            )}

            {/* Confirmation for "The line below" -> "This one?" */}
            {pendingBelowRow && (
              <div className="card-panel">
                <div style={{ fontWeight: 800, marginBottom: 6 }}>{s.thisOne}</div>
                <div className="source-row-box" style={{ marginBottom: 10 }}>
                  {pendingBelowRow.rawText}
                </div>
                <div className="action-grid-2">
                  <button
                    type="button"
                    id="btn-confirm-this-one"
                    className="choice-btn filled"
                    onClick={() => void handleConfirmDisambiguatedRow(pendingBelowRow)}
                  >
                    <Check size={18} style={{ display: 'inline', marginRight: 4 }} />
                    {s.yesConfirm.split(',')[0]}
                  </button>
                  <button
                    type="button"
                    id="btn-cancel-this-one"
                    className="choice-btn"
                    onClick={() => setPendingBelowRow(null)}
                  >
                    {s.noCancel}
                  </button>
                </div>
              </div>
            )}

            {/* Selected Row Details & Follow-up Actions */}
            {selectedRow && !ambiguousPair && (
              <div className="card-panel">
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#475569' }}>
                  Matched Printed Row:
                </div>
                <div id="matched-source-row" className="source-row-box">
                  {selectedRow.rawText}
                </div>

                {translatedLine && (
                  <div
                    id="translated-row-output"
                    style={{ marginTop: 10, fontSize: '1.05rem', fontWeight: 700, color: '#0f4c5c' }}
                  >
                    {translatedLine}
                  </div>
                )}

                {termExplanation && (
                  <div
                    id="term-explanation-output"
                    style={{
                      marginTop: 10,
                      padding: 10,
                      borderRadius: 10,
                      background: '#f0fdf4',
                      border: '1px solid #86efac',
                      fontSize: '0.98rem',
                    }}
                  >
                    {termExplanation}
                  </div>
                )}

                {explainFailed && (
                  <div
                    id="explain-outage-banner"
                    style={{
                      marginTop: 10,
                      padding: 10,
                      borderRadius: 10,
                      background: '#fef2f2',
                      border: '1px solid #fca5a5',
                      fontSize: '0.95rem',
                      fontWeight: 700,
                      color: '#991b1b',
                    }}
                  >
                    {s.explainUnavailable}
                  </div>
                )}

                <div className="action-grid-2" style={{ marginTop: 12 }}>
                  <button
                    type="button"
                    id="btn-just-my-number"
                    className="choice-btn"
                    onClick={() => void handleJustMyNumber()}
                  >
                    {s.justMyNumber}
                  </button>
                  <button
                    type="button"
                    id="btn-line-below"
                    className="choice-btn"
                    onClick={() => void handleLineBelow()}
                  >
                    {s.lineBelow}
                  </button>
                  <button
                    type="button"
                    id="btn-explain-term"
                    className="choice-btn"
                    onClick={() => void handleExplainTerm()}
                  >
                    {s.whatDoesItMeasure}
                  </button>
                  <button
                    type="button"
                    id="btn-repeat-row"
                    className="choice-btn filled"
                    onClick={() => void translateVerifyAndSpeakRow(selectedRow, language)}
                  >
                    <Volume2 size={17} style={{ display: 'inline', marginRight: 5 }} />
                    {s.repeatReading}
                  </button>
                </div>
              </div>
            )}

            {frozenCapture && (
              <button
                type="button"
                id="btn-rescan"
                className="jumbo-btn jumbo-neutral"
                onClick={() => void enterScanJourney()}
              >
                <RefreshCw size={22} />
                <span>{s.rescan}</span>
              </button>
            )}
          </>
        )}

        {/* 4. Journey 2: Record, Correct, and Confirm Home Measurement */}
        {screen === 'measure' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Quick Measurement Type Chips */}
            <div className="action-grid-2">
              {(['bp', 'pulse', 'temperature', 'glucose'] as const).map((mType) => (
                <button
                  key={mType}
                  type="button"
                  id={`btn-type-${mType}`}
                  className={`choice-btn ${draft?.type === mType ? 'filled' : ''}`}
                  onClick={() => void processMeasurementInput(mType)}
                >
                  {s.measurementNames[mType]}
                </button>
              ))}
            </div>

            {/* In-Memory Draft Card */}
            {draft && draft.type && (
              <div className="card-panel" id="measurement-draft-card">
                <div style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 700 }}>
                  Draft #{draft.version} ({s.measurementNames[draft.type]})
                </div>
                <div
                  id="draft-value-summary"
                  style={{ fontSize: '1.45rem', fontWeight: 800, margin: '6px 0' }}
                >
                  {draft.type === 'bp'
                    ? `${draft.systolic ?? '—'} / ${draft.diastolic ?? '—'} ${draft.unit || 'mmHg'}`
                    : `${draft.value ?? '—'} ${draft.unit || '?'}`}
                </div>

                {/* Unit Disambiguation Buttons when Temperature or Glucose lacks unit */}
                {draft.missingField === 'temp_unit' && (
                  <div className="action-grid-2" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      id="btn-unit-celsius"
                      className="choice-btn filled"
                      onClick={() => void processMeasurementInput('°C')}
                    >
                      °C (Celsius)
                    </button>
                    <button
                      type="button"
                      id="btn-unit-fahrenheit"
                      className="choice-btn filled"
                      onClick={() => void processMeasurementInput('°F')}
                    >
                      °F (Fahrenheit)
                    </button>
                  </div>
                )}

                {draft.missingField === 'glucose_unit' && (
                  <div className="action-grid-2" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      id="btn-unit-mgdl"
                      className="choice-btn filled"
                      onClick={() => void processMeasurementInput('mg/dL')}
                    >
                      mg/dL
                    </button>
                    <button
                      type="button"
                      id="btn-unit-mmoll"
                      className="choice-btn filled"
                      onClick={() => void processMeasurementInput('mmol/L')}
                    >
                      mmol/L
                    </button>
                  </div>
                )}

                {/* Confirm & Cancel Draft Buttons (reuses draft.entryId across duplicate taps!) */}
                <div className="action-grid-2" style={{ marginTop: 12 }}>
                  <button
                    type="button"
                    id="btn-confirm-save-measurement"
                    className="choice-btn filled"
                    disabled={!draft.readyToConfirm}
                    style={{ opacity: draft.readyToConfirm ? 1 : 0.45 }}
                    onClick={() => void processMeasurementInput('yes', draft.version)}
                  >
                    <Check size={18} style={{ display: 'inline', marginRight: 5 }} />
                    {s.yesConfirm}
                  </button>
                  <button
                    type="button"
                    id="btn-cancel-measurement"
                    className="choice-btn"
                    onClick={() => void processMeasurementInput('cancel')}
                  >
                    {s.noCancel}
                  </button>
                </div>
              </div>
            )}

            {/* Escalated Noise Fallback after Two Unclear Attempts: Press-and-Hold + Large Tap Keypad */}
            {offerFallbackControls && (
              <div className="card-panel" id="noise-fallback-panel">
                <div style={{ fontWeight: 800, marginBottom: 8 }}>{s.unclearSpeechFallbackHint}</div>
                <button
                  type="button"
                  id="btn-press-and-hold-mic"
                  className={`jumbo-btn ${holdRecordingActive ? 'jumbo-danger' : 'jumbo-primary'}`}
                  onMouseDown={() => void handlePressHoldStart()}
                  onMouseUp={() => void handlePressHoldEnd()}
                  onTouchStart={() => void handlePressHoldStart()}
                  onTouchEnd={() => void handlePressHoldEnd()}
                >
                  <Mic size={26} />
                  <span>{s.holdToSpeak}</span>
                </button>

                <div style={{ marginTop: 10 }}>
                  <div className="source-row-box" style={{ fontSize: '1.2rem', fontWeight: 800 }}>
                    {keypadBuffer || '—'}
                  </div>
                  <div className="keypad-grid">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '/'].map((k) => (
                      <button
                        key={k}
                        type="button"
                        id={`btn-key-${k === '.' ? 'dot' : k === '/' ? 'slash' : k}`}
                        className="choice-btn"
                        onClick={() => setKeypadBuffer((prev) => prev + k)}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                  <div className="action-grid-2" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      id="btn-keypad-clear"
                      className="choice-btn"
                      onClick={() => setKeypadBuffer('')}
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      id="btn-keypad-apply"
                      className="choice-btn filled"
                      onClick={() => {
                        const v = keypadBuffer.trim();
                        if (v) {
                          setKeypadBuffer('');
                          void processMeasurementInput(v);
                        }
                      }}
                    >
                      Enter
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. History Screen: Review & Confirmed Deletion */}
        {screen === 'history' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: '4px 0', fontSize: '1.2rem' }}>
              {s.history} ({historyItems.length})
            </h2>
            {historyItems.length === 0 ? (
              <div className="card-panel" id="history-empty-state">
                {s.emptyHistory}
              </div>
            ) : (
              historyItems.map((item, idx) => (
                <div key={item.id} id={`history-entry-${idx}`} className="history-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{s.measurementNames[item.type]}</strong>
                    <span style={{ fontSize: '0.82rem', color: '#475569' }}>
                      {new Date(item.measuredAtIso).toLocaleString()}
                    </span>
                  </div>
                  <div
                    id={`history-value-${idx}`}
                    style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f4c5c' }}
                  >
                    {item.type === 'bp'
                      ? `${item.systolic}/${item.diastolic} ${item.unit}`
                      : `${item.value} ${item.unit}`}
                  </div>

                  {pendingDeleteId === item.id ? (
                    <div style={{ marginTop: 6 }}>
                      <div style={{ fontWeight: 700, color: '#b91c1c', marginBottom: 6 }}>
                        {s.confirmDeletePrompt}
                      </div>
                      <div className="action-grid-2">
                        <button
                          type="button"
                          id={`btn-confirm-delete-${idx}`}
                          className="choice-btn"
                          style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
                          onClick={async () => {
                            await deleteSavedMeasurement(item.id);
                            setPendingDeleteId(null);
                            setHistoryItems(await listSavedMeasurements());
                          }}
                        >
                          {s.deleteBtn}
                        </button>
                        <button
                          type="button"
                          id={`btn-cancel-delete-${idx}`}
                          className="choice-btn"
                          onClick={() => setPendingDeleteId(null)}
                        >
                          {s.noCancel}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      id={`btn-request-delete-${idx}`}
                      className="choice-btn"
                      style={{ alignSelf: 'flex-start', minHeight: 42, padding: '6px 12px' }}
                      onClick={() => setPendingDeleteId(item.id)}
                    >
                      <Trash2 size={16} style={{ display: 'inline', marginRight: 5 }} />
                      Delete
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* Bottom Dock: Microphone + Unified Typed Input (routes typed & spoken through exact same flow!) */}
      <footer className="input-dock">
        {micPermission === 'denied' && (
          <div style={{ fontSize: '0.82rem', color: '#92400e', fontWeight: 700 }}>
            {s.micDeniedInfo}
          </div>
        )}
        <form className="unified-input-row" onSubmit={(e) => void handleSubmitTyped(e)}>
          <button
            type="button"
            id="btn-dock-mic"
            className={`mic-fab ${isRecording ? 'recording' : ''}`}
            aria-label={isRecording ? 'Stop recording' : 'Speak'}
            onClick={() => void handleToggleMic()}
          >
            <Mic size={24} />
          </button>
          <input
            id="input-unified-utterance"
            type="text"
            className="text-entry"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            placeholder="Speak or type in your language…"
            aria-label="Typed utterance input"
          />
          <button type="submit" id="btn-send-utterance" className="send-btn">
            Send
          </button>
        </form>
      </footer>
    </div>
  );
}

export default App;
