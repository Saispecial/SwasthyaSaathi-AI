import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Activity,
  ArrowLeft,
  ChevronRight,
  FlaskConical,
  HeartPulse,
  ImagePlus,
  MessageCircle,
  Pause,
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
import './journey.css';
import { speechController, type VoiceSource } from './audio/speechController';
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
import { NativeMicrophone } from './plugins/nativeMicrophone';
import { matchVisibleAction } from './intents/visibleActions';
import {
  applyUtteranceToDraft,
  buildDraftPrompt,
  createEmptyDraft,
  type MeasurementDraft,
} from './measurement/draftManager';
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

import { journeyCopy } from './i18n/journeyCopy';
import { speechRetry } from './i18n/speechRetry';
import { galleryCopy, questionPrivacyCopy } from './i18n/galleryCopy';
import { findQuestionRow, prepareGalleryPhoto, readGalleryDocument } from './ocr/galleryDocument';

function pagePrompt(text: string): string {
  return text.match(/^.+?[.।](?:\s|$)/)?.[0].trim() ?? text;
}

type DocumentKind = 'lab' | 'medical_bill';
type ScreenMode = 'onboarding' | 'home' | 'scan' | 'measure' | 'history';

export function App() {
  const [bootLoaded, setBootLoaded] = useState(false);
  const [screen, setScreen] = useState<ScreenMode>('onboarding');
  const [language, setLanguage] = useState<LanguageCode>('en-IN');
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);

  const [caption, setCaption] = useState<string>(STRINGS['en-IN'].chooseLanguageHint);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const micOperation = useRef(false);
  const androidListening = useRef(false);
  const trySaarasNext = useRef(false);
  const [micBusy, setMicBusy] = useState(false);
  const [micIssue, setMicIssue] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [holdRecordingActive, setHoldRecordingActive] = useState(false);
  const [questionTarget, setQuestionTarget] = useState<{ rowId: string; generation: number } | null>(null);
  const [disclosureKind, setDisclosureKind] = useState<OutboundDisclosureKind>(null);

  const [cameraPermission, setCameraPermission] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  const [micPermission, setMicPermission] = useState<'granted' | 'denied' | 'prompt'>('prompt');
  const [typedInput, setTypedInput] = useState('');
  const [voiceSource, setVoiceSource] = useState<VoiceSource | null>(null);

  // Journey 1: Scan & Selected Row state
  const [documentKind, setDocumentKind] = useState<DocumentKind>('lab');
  const [cameraPhase, setCameraPhase] = useState<'idle' | 'opening' | 'scanning' | 'failed'>('idle');
  const [sampleMode, setSampleMode] = useState(false);
  const [isGalleryPhoto, setIsGalleryPhoto] = useState(false);
  const [documentRows, setDocumentRows] = useState<ReconstructedRow[] | null>(null);
  const [uncertainRows, setUncertainRows] = useState<ReconstructedRow[]>([]);
  const [showGalleryChooser, setShowGalleryChooser] = useState(false);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [explaining, setExplaining] = useState(false);
  const [onboardingChoice, setOnboardingChoice] = useState<LanguageCode>('en-IN');
  const [savedReading, setSavedReading] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scanGeneration = useRef(0);
  const capturing = useRef(false);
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
  const [dockerProviders, setDockerProviders] = useState<Awaited<ReturnType<typeof checkBackendHealthApi>>['providers']>();
  const [healthStatus, setHealthStatus] = useState<string>('Not checked');

  const s = STRINGS[language];
  const ui = journeyCopy[language];
  const gallery = galleryCopy[language];
  const languageRef = useRef(language);
  languageRef.current = language;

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
    const unsubVoice = speechController.subscribeVoiceSource(setVoiceSource);
    const unsubDisc = subscribeOutboundDisclosure(setDisclosureKind);
    window.addEventListener('click', speechController.unlockWebAudio, true);
    window.addEventListener('keydown', speechController.unlockWebAudio, true);
    return () => {
      window.removeEventListener('click', speechController.unlockWebAudio, true);
      window.removeEventListener('keydown', speechController.unlockWebAudio, true);
      unsubSpeak();
      unsubVoice();
      unsubDisc();
    };
  }, []);

  useEffect(() => {
    if (import.meta.env.VITE_DOCKER_DEMO !== 'true') return;
    void checkBackendHealthApi().then(({ providers }) => setDockerProviders(providers));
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
          const welcome = journeyCopy[savedLang].home;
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

  const previewVisible = screen === 'scan' && !frozenCapture && !showSamplePicker &&
    (cameraLive || cameraPhase === 'opening');
  const getCameraBounds = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return { left: rect.left + el.clientLeft, top: rect.top + el.clientTop,
      width: el.clientWidth, height: el.clientHeight };
  }, []);

  useEffect(() => {
    if (!previewVisible || !Capacitor.isNativePlatform()) return;
    document.documentElement.classList.add('native-camera-live');
    const update = () => {
      const bounds = getCameraBounds();
      if (bounds) void SwasthyaOcr.updateCameraBounds(bounds).catch(() => {});
    };
    const observer = new ResizeObserver(update);
    if (viewportRef.current) observer.observe(viewportRef.current);
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      document.documentElement.classList.remove('native-camera-live');
    };
  }, [getCameraBounds, previewVisible]);

  const cancelExplanation = useCallback(() => {
    ++rowEpochRef.current;
    rowAbortRef.current?.abort();
    setExplaining(false);
    void speechController.interruptPlayback();
  }, []);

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

  const translateVerifyAndSpeakRow = useCallback(async (row: ReconstructedRow, targetLang: LanguageCode) => {
    setQuestionTarget(null);
    cancelExplanation();
    const abort = new AbortController();
    rowAbortRef.current = abort;
    const epoch = rowEpochRef.current;
    activeRowIdRef.current = row.id;
    setSelectedRow(row);
    setAmbiguousPair(null);
    setPendingBelowRow(null);
    setTermExplanation('');
    setExplainFailed(false);

    const reading = formatStructuredRowLocally(row, targetLang);
    setTranslatedLine(reading);
    setCaption(reading);
    if (row.kind !== 'lab' && row.kind !== 'medical_bill') {
      await speechController.speak(reading, targetLang);
      return;
    }
    setExplaining(true);
    const explanation = navigator.onLine
      ? explainTermGeminiApi({ term: row.medicalTerm || row.label, contextKind: row.kind === 'medical_bill' ? 'medicine' : 'lab_test', targetLanguageCode: targetLang, signal: abort.signal })
      : Promise.resolve({ ok: false, explanation: undefined });
    await speechController.speak(reading, targetLang);
    const result = await explanation;
    if (epoch !== rowEpochRef.current) return;
    setExplaining(false);
    if (result.ok && result.explanation) {
      setTermExplanation(result.explanation);
      await speakAndCaption(result.explanation, targetLang);
    } else {
      setExplainFailed(true);
    }
  }, [cancelExplanation, speakAndCaption]);

  // Apply language choice (either during onboarding or mid-journey while preserving row/draft!)
  const handleSelectLanguage = useCallback(
    async (newLang: LanguageCode) => {
      await speechController.interruptPlayback();
      setLanguage(newLang);
      setShowLanguageModal(false);
      await setSavedLanguage(newLang);

      if (screen === 'onboarding') {
        setScreen('home');
        await speakAndCaption(journeyCopy[newLang].home, newLang);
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

      await speakAndCaption(screen === 'scan' ? pagePrompt(journeyCopy[newLang].align) : journeyCopy[newLang].home, newLang);
    },
    [draft, screen, selectedRow, speakAndCaption, translateVerifyAndSpeakRow]
  );

  const enterScanJourney = useCallback(async (kind: DocumentKind = documentKind, fromGallery = false) => {
    const generation = ++scanGeneration.current;
    cancelExplanation();
    setDocumentKind(kind);
    setSampleMode(false);
    setDocumentRows(null);
    setIsGalleryPhoto(false);
    setUncertainRows([]);
    setAllRows([]);
    setShowSamplePicker(false);
    setShowGalleryChooser(false);
    setCameraPhase(fromGallery ? 'idle' : 'opening');
    setGuideNormalizedY(0.5);
    setFrozenCapture(null);
    setSelectedRow(null);
    setAmbiguousPair(null);
    setPendingBelowRow(null);
    setTranslatedLine('');
    setTermExplanation('');
    setExplainFailed(false);
    setScreen('scan');
    await stopLiveCamera();
    if (generation !== scanGeneration.current) return;
    if (fromGallery) {
      setCaption(galleryCopy[languageRef.current][0]);
      return;
    }
    if (!Capacitor.isNativePlatform()) {
      setCameraPhase('idle');
      setShowSamplePicker(true);
      return;
    }
    let failure = ui.cameraError;
    try {
      const perm = await SwasthyaOcr.requestCameraAccess();
      if (generation !== scanGeneration.current) return;
      setCameraPermission(perm.camera);
      if (perm.camera !== 'granted') {
        failure = s.cameraDeniedInfo;
        throw new Error('Camera permission');
      }
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      if (generation !== scanGeneration.current) return;
      const bounds = getCameraBounds();
      if (!bounds) throw new Error('Camera viewport');
      await SwasthyaOcr.startCameraPreview(bounds);
      if (generation !== scanGeneration.current) return;
      setCameraLive(true);
      setCameraPhase('idle');
      void speakAndCaption(pagePrompt(ui.align));
    } catch {
      if (generation !== scanGeneration.current) return;
      await stopLiveCamera();
      if (generation !== scanGeneration.current) return;
      setCameraPhase('failed');
      void speakAndCaption(failure);
    }
  }, [cancelExplanation, documentKind, getCameraBounds, s.cameraDeniedInfo, speakAndCaption, stopLiveCamera, ui]);

  const applyCaptureOutcome = useCallback(
    async (capture: NativeOcrCaptureResult, targetGuideY: number, generation = scanGeneration.current) => {
      await stopLiveCamera();
      if (generation !== scanGeneration.current) return;
      setFrozenCapture(capture);
      setCameraPhase('idle');

      const resolution: ScanResolution = resolveIntendedRow(capture, targetGuideY, documentKind);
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
        setSelectedRow(null);
        await speakAndCaption(s.glareHiddenDigit(resolution.affectedLabel));
        return;
      }

      if (resolution.status === 'unmatched_value') {
        setSelectedRow(null);
        await speakAndCaption(s.unmatchedValuePrompt(resolution.orphanValue));
        return;
      }

      if (resolution.status === 'unreadable_handwriting') {
        setSelectedRow(null);
        await speakAndCaption(documentKind === 'medical_bill' ? ui.unclearBill : s.printedCopyPrompt);
        return;
      }

      setSelectedRow(null);
      await speakAndCaption(documentKind === 'medical_bill' ? ui.unclearBill : ui.cameraError);
    },
    [
      language, documentKind, ui,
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

  const applyPageCapture = useCallback(async (capture: NativeOcrCaptureResult, generation: number) => {
    await stopLiveCamera();
    if (generation !== scanGeneration.current) return;
    const result = readGalleryDocument(capture, documentKind);
    setFrozenCapture(capture);
    setDocumentRows(result.readable);
    setUncertainRows(result.uncertain);
    setAllRows(result.readable);
    setCameraPhase('idle');
    const activeLanguage = languageRef.current;
    if (result.readable[0]) {
      await translateVerifyAndSpeakRow(result.readable[0], activeLanguage);
    } else {
      await speakAndCaption(documentKind === 'medical_bill'
        ? journeyCopy[activeLanguage].unclearBill : galleryCopy[activeLanguage][3], activeLanguage);
    }
  }, [documentKind, speakAndCaption, stopLiveCamera, translateVerifyAndSpeakRow]);

  const handleCaptureLiveFrame = useCallback(async () => {
    if (!cameraLive || capturing.current) return;
    capturing.current = true;
    const generation = scanGeneration.current;
    cancelExplanation();
    setCameraPhase('scanning');
    try {
      const capture = await SwasthyaOcr.captureFrameAndRecognize({ guideNormalizedY: 0.5 });
      if (generation === scanGeneration.current) await applyPageCapture(capture, generation);
    } catch {
      if (generation !== scanGeneration.current) return;
      await stopLiveCamera();
      if (generation !== scanGeneration.current) return;
      setCameraPhase('failed');
      await speakAndCaption(ui.cameraError);
    } finally {
      capturing.current = false;
    }
  }, [applyPageCapture, cameraLive, cancelExplanation, speakAndCaption, stopLiveCamera, ui.cameraError]);

  const importGalleryPhoto = async (file: File) => {
    const generation = ++scanGeneration.current;
    cancelExplanation();
    setCameraPhase('scanning');
    setShowSamplePicker(false);
    setSampleMode(false);
    setFrozenCapture(null);
    setSelectedRow(null);
    setAllRows([]);
    setDocumentRows(null);
    setIsGalleryPhoto(true);
    setUncertainRows([]);
    setAmbiguousPair(null);
    setPendingBelowRow(null);
    setTranslatedLine('');
    setTermExplanation('');
    setExplainFailed(false);
    await stopLiveCamera();
    try {
      const base64Png = await prepareGalleryPhoto(file);
      if (generation !== scanGeneration.current) return;
      const capture = await SwasthyaOcr.recognizeBase64Image({ base64Png, guideNormalizedY: 0.5 });
      if (generation !== scanGeneration.current) return;
      await applyPageCapture(capture, generation);
    } catch {
      if (generation !== scanGeneration.current) return;
      setCameraPhase('failed');
      await speakAndCaption(galleryCopy[languageRef.current][3], languageRef.current);
    }
  };

  // Run bundled on-device ML Kit OCR on one of the sample clinical sheets
  const handleScanSampleFixture = useCallback(
    async (fixtureId: SampleFixtureId, customGuideY?: number) => {
      await speechController.interruptPlayback();
      const generation = ++scanGeneration.current;
      setSampleMode(true);
      setCameraPhase('scanning');
      const targetY =
        customGuideY ??
        SAMPLE_FIXTURES.find((f) => f.id === fixtureId)?.defaultGuideY ??
        guideNormalizedY;
      setGuideNormalizedY(targetY);

      const rendered = renderSampleFixtureToPngDataUrl(fixtureId);

      const applySample = (capture: NativeOcrCaptureResult) => fixtureId === 'fictional_medical_bill'
        ? applyPageCapture(capture, generation)
        : applyCaptureOutcome(capture, targetY, generation);

      if (Capacitor.isNativePlatform()) {
        const nativeCapture = await SwasthyaOcr.recognizeBase64Image({
          base64Png: rendered.base64Png,
          guideNormalizedY: targetY,
        });
        if (generation === scanGeneration.current) await applySample(nativeCapture);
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
            : fixtureId === 'fictional_medical_bill'
              ? [
                  {
                    text: 'Tab. Metformin 500 mg   10 tablets   45.00',
                    confidence: 0.96,
                    angle: 0,
                    box: { left: 75, top: 616, right: 980, bottom: 652 },
                    elements: [],
                  },
                  {
                    text: 'Tab. Amlodipine 5 mg   10 tablets   32.00',
                    confidence: 0.96,
                    angle: 0,
                    box: { left: 75, top: 730, right: 995, bottom: 766 },
                    elements: [],
                  },
                ]
              : [];

      await applySample(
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
        }
      );
    },
    [applyCaptureOutcome, applyPageCapture, guideNormalizedY]
  );

  // Row follow-up actions: "Just my number", "The line below", "What does that test measure?"
  const handleJustMyNumber = useCallback(async () => {
    if (!selectedRow) return;
    await speechController.interruptPlayback();
    if (selectedRow.kind === 'medical_bill') {
      await speakAndCaption(formatStructuredRowLocally(selectedRow, language));
    } else if (selectedRow.value) {
      const msg = s.justNumberTemplate(selectedRow.value, selectedRow.unit || '');
      await speakAndCaption(msg);
    } else {
      const nums = selectedRow.rawText.match(/\d+(?:\.\d+)?\s*(?:mg|mcg|g\/dL|mg\/dL|mmol\/L|%)?/i);
      await speakAndCaption(nums ? nums[0] : selectedRow.rawText);
    }
  }, [language, s, selectedRow, speakAndCaption]);

  const handleLineBelow = useCallback(async () => {
    if (!selectedRow || allRows.length === 0) return;
    await speechController.interruptPlayback();
    const contentRows = allRows.filter((r) => r.kind === documentKind);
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
  }, [allRows, documentKind, s.thisOne, s.unclearRowPrompt, selectedRow, speakAndCaption]);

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
        setSelectedRow(null);
        await speakAndCaption(s.glareHiddenDigit(checked.affectedLabel));
      } else if (checked.status === 'unmatched_value') {
        setAmbiguousPair(null);
        setPendingBelowRow(null);
        setSelectedRow(null);
        await speakAndCaption(s.unmatchedValuePrompt(checked.orphanValue));
      } else if (checked.status === 'unreadable_handwriting') {
        setAmbiguousPair(null);
        setPendingBelowRow(null);
        setSelectedRow(null);
        await speakAndCaption(ui.unclearBill);
      }
    },
    [
      allRows,
      frozenCapture,
      language,
      ui.unclearBill,
      s.glareHiddenDigit,
      s.unmatchedValuePrompt,
      speakAndCaption,
      translateVerifyAndSpeakRow,
    ]
  );

  const handleExplainTerm = useCallback(async (row = selectedRow, question?: string) => {
    if (!row) return;
    setQuestionTarget(null);
    await speechController.interruptPlayback();

    const myEpoch = ++rowEpochRef.current;
    if (rowAbortRef.current) rowAbortRef.current.abort();
    const abort = new AbortController();
    rowAbortRef.current = abort;
    activeRowIdRef.current = row.id;
    setSelectedRow(row);
    setPendingBelowRow(null);
    setTranslatedLine(formatStructuredRowLocally(row, language));
    setTermExplanation('');
    setExplainFailed(false);
    setExplaining(true);

    const term = row.medicalTerm || row.label;
    const contextKind = row.kind === 'medical_bill' ? 'medicine' : 'lab_test';

    const res = await explainTermGeminiApi({
      term,
      contextKind,
      ...(question ? { question } : {}),
      targetLanguageCode: language,
      signal: abort.signal,
    });

    // Stale-reply check: ignore late explanation if row or epoch changed!
    if (myEpoch !== rowEpochRef.current || activeRowIdRef.current !== row.id) {
      return;
    }

    setExplaining(false);
    if (res.ok && res.explanation) {
      setExplainFailed(false);
      setTermExplanation(res.explanation);
      await speakAndCaption(res.explanation);
    } else if (res.error !== 'ABORTED') {
      // Retain selected row and offer repeat!
      setExplainFailed(!question);
      setTermExplanation('');
      await speakAndCaption(s.explainUnavailable);
    }
  }, [language, s.explainUnavailable, selectedRow, speakAndCaption]);

  const releaseDocument = useCallback(() => {
    ++scanGeneration.current;
    cancelExplanation();
    setFrozenCapture(null);
    setDocumentRows(null);
    setUncertainRows([]);
    setAllRows([]);
    setSelectedRow(null);
    setAmbiguousPair(null);
    setPendingBelowRow(null);
    setTranslatedLine('');
    setTermExplanation('');
  }, [cancelExplanation]);

  // Journey 2: Record, correct, and confirm measurement
  const enterMeasurementJourney = useCallback(
    async (initialUtterance?: string) => {
      releaseDocument();
      await stopLiveCamera();
      setScreen('measure');
      setSavedReading(false);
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
    [language, releaseDocument, s.askMeasurementStart, speakAndCaption, stopLiveCamera]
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
        setDraft(null);
        setSavedReading(true);
        setScreen('history');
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
    releaseDocument();
    await stopLiveCamera();
    const items = await listSavedMeasurements();
    setHistoryItems(items);
    setPendingDeleteId(null);
    setScreen('history');
  }, [releaseDocument, stopLiveCamera]);

  // Unified handler for BOTH spoken transcripts and typed requests!
  const handleUnifiedUserUtterance = useCallback(
    async (rawText: string) => {
      const selectedAction = matchVisibleAction(rawText, [
        ...(screen === 'home' ? [
          { label: ui.scanLab, command: { type: 'go_scan', kind: 'lab' } },
          { label: ui.scanBill, command: { type: 'go_scan', kind: 'medical_bill' } },
          { label: ui.record, command: { type: 'go_measure' } },
          { label: s.history, command: { type: 'go_history' } },
        ] as const : []),
        ...(screen === 'scan' ? [
          ...(cameraLive && cameraPhase !== 'scanning' ? [{ label: ui.scan, command: { type: 'capture_line' } } as const] : []),
          ...(selectedRow && !ambiguousPair ? [
            { label: documentKind === 'medical_bill' ? ui.strength : s.justMyNumber, command: { type: 'just_my_number' } },
            { label: s.lineBelow, command: { type: 'line_below' } },
            { label: explainFailed ? ui.retry : documentKind === 'medical_bill' ? ui.explainMedicine : s.whatDoesItMeasure, command: { type: 'explain_term' } },
            { label: s.repeatReading, command: { type: 'repeat_row' } },
            { label: ui.pause, command: { type: 'stop_playback' } },
          ] as const : []),
          ...(frozenCapture ? [{ label: s.rescan, command: { type: 'rescan' } } as const] : []),
          ...(ambiguousPair ? [
            { label: s.upper, command: { type: 'choose_upper' } },
            { label: s.lower, command: { type: 'choose_lower' } },
          ] as const : []),
        ] : []),
        ...(screen === 'measure' && !draft?.readyToConfirm
          ? (['bp', 'pulse', 'temperature', 'glucose'] as const).map((type) => ({
            label: s.measurementNames[type], command: { type: 'delegate_to_measurement', utterance: type } as const,
          })) : []),
      ]);
      if (rawText.trim() && screen === 'scan' && selectedRow && questionTarget?.rowId === selectedRow.id &&
          questionTarget.generation === scanGeneration.current) {
        const row = findQuestionRow(rawText, documentRows ?? [selectedRow]) ?? selectedRow;
        await handleExplainTerm(row, rawText.trim());
        return;
      }
      const cmd = selectedAction ?? classifyUtteranceCommand(rawText, screen);
      const namedRow = screen === 'scan' && documentRows ? findQuestionRow(rawText, documentRows) : undefined;
      const galleryReading = namedRow ?? selectedRow;
      if (screen === 'scan' && documentRows && galleryReading &&
        ['repeat_row', 'just_my_number', 'unrecognized'].includes(cmd.type) &&
        /\b(?:repeat|value|range|number|reading|result)\b/i.test(rawText) &&
        !/\b(?:meaning|normal|high|low|why|explain|means?|good|bad|should)\b/i.test(rawText)) {
        cancelExplanation();
        setSelectedRow(galleryReading);
        setPendingBelowRow(null);
        setTermExplanation('');
        setExplainFailed(false);
        const reading = formatStructuredRowLocally(galleryReading, language);
        setTranslatedLine(reading);
        await speakAndCaption(reading);
        return;
      }

      switch (cmd.type) {
        case 'switch_language':
          await handleSelectLanguage(cmd.lang);
          return;
        case 'stop_playback':
          cancelExplanation();
          return;
        case 'go_scan':
          await enterScanJourney(cmd.kind ?? 'lab');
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
          await handleExplainTerm(namedRow ?? selectedRow);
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
          } else if (screen === 'scan' && documentRows?.length) {
            await handleExplainTerm(namedRow ?? selectedRow);
          } else {
            await speakAndCaption(speechRetry[language]);
          }
          return;
      }
    },
    [
      ambiguousPair,
      cameraLive,
      cameraPhase,
      cancelExplanation,
      draft?.readyToConfirm,
      enterHistoryScreen,
      enterMeasurementJourney,
      enterScanJourney,
      documentRows,
      explainFailed,
      frozenCapture,
      handleCaptureLiveFrame,
      handleConfirmDisambiguatedRow,
      handleExplainTerm,
      handleJustMyNumber,
      handleLineBelow,
      handleSelectLanguage,
      language,
      pendingBelowRow,
      processMeasurementInput,
      questionTarget,
      s,
      screen,
      selectedRow,
      speakAndCaption,
      translateVerifyAndSpeakRow,
      translatedLine,
      ui,
    ]
  );

  // Microphone toggle / press-and-hold handlers
  const handleToggleMic = useCallback(async () => {
    if (micOperation.current) return;
    micOperation.current = true;
    setMicBusy(true);
    setMicIssue(null);
    const generation = scanGeneration.current;
    try {
      if (isRecording) {
        if (androidListening.current) {
          await NativeMicrophone.endRecognition();
          return;
        }
        setIsRecording(false);
        const stt = await speechController.stopRecordingAndTranscribe(
          screen === 'onboarding' ? undefined : language
        );
        if (generation !== scanGeneration.current) return;
        if (stt.ok && stt.transcript?.trim()) {
          setTypedInput(stt.transcript.trim());
          // Release the mic button before the assistant starts a potentially long spoken reply.
          void handleUnifiedUserUtterance(stt.transcript).catch(() => setCaption(speechRetry[language]));
        } else if (screen === 'measure') {
          setMicIssue(stt.error ?? 'STT_EMPTY_TRANSCRIPT');
          void processMeasurementInput('').catch(() => setCaption(speechRetry[language]));
        } else {
          setMicIssue(stt.error ?? 'STT_EMPTY_TRANSCRIPT');
          setCaption(speechRetry[language]);
        }
        return;
      }

      cancelExplanation();
      await speechController.interruptPlayback();
      if (Capacitor.isNativePlatform()) {
        const perm = await SwasthyaOcr.requestMicrophoneAccess();
        setMicPermission(perm.microphone);
        if (perm.microphone !== 'granted') {
          setMicIssue('MIC_PERMISSION_DENIED');
          setCaption(s.micDeniedInfo);
          return;
        }
        const useSaaras = trySaarasNext.current;
        trySaarasNext.current = false;
        const available = !useSaaras && (await NativeMicrophone.recognitionAvailable()
          .catch(() => ({ available: false }))).available;
        if (available && generation === scanGeneration.current) {
          androidListening.current = true;
          setIsRecording(true);
          const recognitionLanguage = screen === 'onboarding'
            ? undefined : SUPPORTED_LANGUAGES.find((candidate) => candidate.code === language)?.ttsLocale;
          void NativeMicrophone.recognize({ language: recognitionLanguage }).then(({ transcript }) => {
            if (generation !== scanGeneration.current) return;
            const text = transcript.trim();
            if (text) {
              setTypedInput(text);
              void handleUnifiedUserUtterance(text).catch(() => setCaption(speechRetry[language]));
            } else {
              setMicIssue('ANDROID_STT_NO_MATCH');
              setCaption(speechRetry[language]);
            }
          }).catch((error: { code?: string }) => {
            if (generation !== scanGeneration.current || error?.code === 'ANDROID_STT_CANCELLED') return;
            const code = error?.code ?? 'ANDROID_STT_UNAVAILABLE';
            if (code !== 'ANDROID_STT_9') trySaarasNext.current = true;
            setMicIssue(code);
            setCaption(speechRetry[language]);
          }).finally(() => {
            androidListening.current = false;
            setIsRecording(false);
          });
          return;
        }
      }

      if (generation !== scanGeneration.current) return;
      const result = await speechController.startRecording();
      if (result.started) {
        setIsRecording(true);
      } else {
        setMicIssue(result.error ?? 'MIC_UNAVAILABLE');
        setCaption(speechRetry[language]);
      }
    } catch {
      setMicIssue('MIC_UNAVAILABLE');
      setCaption(speechRetry[language]);
    } finally {
      micOperation.current = false;
      setMicBusy(false);
    }
  }, [cancelExplanation, handleUnifiedUserUtterance, isRecording, language, processMeasurementInput, s.micDeniedInfo, screen, speakAndCaption]);

  useEffect(() => {
    if (!isRecording || holdRecordingActive) return;
    const finish = window.setTimeout(() => void handleToggleMic(), 12000);
    return () => window.clearTimeout(finish);
  }, [handleToggleMic, holdRecordingActive, isRecording]);

  const handlePressHoldStart = useCallback(async () => {
    if (holdRecordingActive || isRecording || micOperation.current) return;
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
    if (stt.ok && stt.transcript?.trim()) {
      setTypedInput(stt.transcript.trim());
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
    <div className={`app-shell screen-${screen}`}>
      {Capacitor.isNativePlatform() && <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const photo = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (photo) void importGalleryPhoto(photo);
        }}
      />}
      {/* Top Navigation & Immediate Stop / Language Switcher */}
      <header className="top-bar">
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
          onClick={() => {
            if (screen !== 'onboarding') {
              releaseDocument();
              void stopLiveCamera();
              setCaption(ui.home);
              setScreen('home');
            }
          }}
          role="button"
          aria-label="Home"
        >
          {screen === 'home' || screen === 'onboarding' ? <HeartPulse size={25} /> : <ArrowLeft size={21} />}
          <h1 className="brand-title">SwasthyaSaathi AI</h1>
        </div>

        <div className="top-actions">
          {isSpeaking && (
            <button
              type="button"
              id="btn-stop-playback"
              className="pill-btn stop-btn"
              onClick={cancelExplanation}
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
          {import.meta.env.DEV && (
            <button
              type="button"
              id="btn-backend-settings"
              className="pill-btn"
              aria-label="Service settings"
              onClick={() => setShowSettingsSheet((v) => !v)}
            >
              HTTPS
            </button>
          )}
        </div>
      </header>

      {/* Privacy & Data Leaving Phone Disclosure */}
      <div className="disclosure-banner" role="note">
        <ShieldCheck size={18} style={{ flexShrink: 0 }} />
        <span>{(screen === 'scan' && questionTarget?.rowId === selectedRow?.id &&
          questionTarget?.generation === scanGeneration.current) || disclosureKind === 'question'
          ? questionPrivacyCopy[language] : s.privacyNotice}</span>
      </div>

      {disclosureKind && disclosureKind !== 'question' && (
        <div className="disclosure-live-pill" role="status">
          {disclosureKind === 'audio'
            ? s.sendingAudioBadge
            : disclosureKind === 'medical-term'
              ? s.sendingTermBadge
              : s.sendingSelectedTextBadge}
        </div>
      )}

      {dockerProviders && (!dockerProviders.sarvamConfigured ||
        (!dockerProviders.geminiConfigured && !dockerProviders.openRouterConfigured)) && (
        <div className="disclosure-banner" role="note">
          <span>
            {!dockerProviders.sarvamConfigured && 'Sarvam key not set. Type your questions or readings. '}
            {!dockerProviders.geminiConfigured && !dockerProviders.openRouterConfigured &&
              'AI explanation key not set. Sample documents and reading history are available.'}
          </span>
        </div>
      )}

      {/* Backend / Test Diagnostics Sheet */}
      {import.meta.env.DEV && showSettingsSheet && (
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
          {isRecording ? ui.listening : micBusy ? s.sendingAudioBadge : cameraPhase === 'scanning' && screen === 'scan' ? ui.scanning : caption}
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
                disabled={micBusy}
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
                  className={`lang-btn ${onboardingChoice === lang.code ? 'active' : ''}`}
                  aria-pressed={onboardingChoice === lang.code}
                  onClick={() => setOnboardingChoice(lang.code)}
                >
                  <span className="lang-native">{lang.nativeName}</span>
                  <span className="lang-eng">{lang.englishName}</span>
                </button>
              ))}
            </div>
            <button className="choice-btn filled" onClick={() => void handleSelectLanguage(onboardingChoice)}>{journeyCopy[onboardingChoice].continue}</button>
          </>
        )}

        {/* 2. Home Screen: Large Read document, Record measurement, History controls */}
        {screen === 'home' && (
          <div className="home-actions">
            <h2 className="journey-title">{ui.home}</h2>
            {!Capacitor.isNativePlatform() && (
              <section className="card-panel" aria-label="Sample demo">
                <strong>Sample demo</strong>
                <p>Try a sample lab report or medical bill in your browser.</p>
                <a href="https://github.com/Saispecial/SwasthyaSaathi-AI/releases/download/v1.0.5-clean-header-preview/SwasthyaSaathi-AI-clean-header-debug.apk">Download the Android APK for live scans and photo import</a>
              </section>
            )}
            <button id="btn-home-scan-lab" className="journey-action" onClick={() => void enterScanJourney('lab')}>
              <FlaskConical size={33} /><span>{ui.scanLab}</span><ChevronRight size={23} />
            </button>
            <button id="btn-home-scan-medical-bill" className="journey-action" onClick={() => void enterScanJourney('medical_bill')}>
              <FileText size={33} /><span>{ui.scanBill}</span><ChevronRight size={23} />
            </button>
            <button id="btn-home-record-measurement" className="journey-action" onClick={() => void enterMeasurementJourney()}>
              <Mic size={33} /><span>{ui.record}</span><ChevronRight size={23} />
            </button>
            {Capacitor.isNativePlatform() && <button className="choice-btn gallery-pick"
              aria-expanded={showGalleryChooser} onClick={() => setShowGalleryChooser((shown) => !shown)}>
              <ImagePlus size={20} /> {gallery[0]}
            </button>}
            {showGalleryChooser && <div className="action-grid-2">
              {(['lab', 'medical_bill'] as const).map((kind) => (
                <button key={kind} className="choice-btn" onClick={() => {
                  void enterScanJourney(kind, true);
                  galleryInputRef.current?.click();
                }}>{kind === 'lab' ? ui.lab : ui.bill}</button>
              ))}
            </div>}
            <button id="btn-home-history" className="history-link" onClick={() => void enterHistoryScreen()}>
              <HistoryIcon size={19} />{s.history}
            </button>
          </div>
        )}

        {/* 3. Journey 1: Read the Intended Printed Line */}
        {screen === 'scan' && (
          <>
            <h2 className="journey-title">{documentKind === 'lab' ? ui.lab : ui.bill}</h2>
            {sampleMode && <strong className="sample-label">{ui.sample}</strong>}
            {isGalleryPhoto && documentRows !== null && <strong className="sample-label">{gallery[1]}</strong>}
            <div
              ref={viewportRef}
              hidden={!previewVisible && !frozenCapture}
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
                  {cameraPhase === 'opening' ? ui.opening : pagePrompt(ui.align)}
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
                    disabled={cameraPhase === 'scanning'}
                    onClick={() => void handleCaptureLiveFrame()}
                  >
                    <Camera size={26} />
                    <span>{cameraPhase === 'scanning' ? ui.scanning : ui.scan}</span>
                  </button>
                )}

                <button
                  type="button"
                  id="btn-toggle-samples"
                  className="choice-btn"
                  onClick={() => {
                    ++scanGeneration.current;
                    void stopLiveCamera();
                    setCameraPhase('idle');
                    setShowSamplePicker(true);
                  }}
                >
                  {ui.trySample}
                </button>
              </div>
            )}

            {Capacitor.isNativePlatform() && (
              <button
                id="btn-import-gallery"
                className="choice-btn gallery-pick"
                disabled={cameraPhase === 'scanning'}
                onClick={() => galleryInputRef.current?.click()}
              >
                <ImagePlus size={20} /> {gallery[0]}
              </button>
            )}

            {uncertainRows.length > 0 && (
              <div className="card-panel" role="status">
                <p>{gallery[4]}</p>
                {uncertainRows.some((row) => row.label) && (
                  <ul>{uncertainRows.filter((row) => row.label).map((row) => <li key={row.id}>{row.label}</li>)}</ul>
                )}
              </div>
            )}

            {cameraPhase === 'failed' && cameraPermission === 'denied' && Capacitor.isNativePlatform() && (
              <button className="choice-btn" onClick={() => void SwasthyaOcr.openAppSettings()}>{ui.settings}</button>
            )}
            {/* Sample / Printable Clinical Test Sheets (Camera-denied fallback & deterministic verification) */}
            {showSamplePicker && !frozenCapture && (
              <div className="card-panel">
                <div style={{ fontWeight: 800, marginBottom: 8 }}>{Capacitor.isNativePlatform() ? s.useSampleDocument : "Sample demo"}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {SAMPLE_FIXTURES.filter((fx) => documentKind === 'lab' ? fx.id.includes('lab') : fx.id === 'fictional_medical_bill').map((fx) => (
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
                  {documentKind === 'lab' && <button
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
                  </button>}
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
                <strong>{selectedRow.label}</strong>
                {selectedRow.value && <div className="result-value">{selectedRow.value} {selectedRow.unit}</div>}
                {selectedRow.range && <div>{ui.range} {selectedRow.range}</div>}
                {selectedRow.hasUnclearRange && <div>{gallery[5]}</div>}
                {(explaining || isSpeaking) && <div className="speaking-panel" role="status">
                  <Activity size={23} />{documentKind === 'lab' ? ui.explainingLab : ui.explainingBill}
                </div>}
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
                  <button className="choice-btn filled" onClick={cancelExplanation}><Pause size={16} /> {ui.pause}</button>
                  <button id="btn-ask-question" className="choice-btn" onClick={() => {
                    cancelExplanation();
                    setQuestionTarget({ rowId: selectedRow.id, generation: scanGeneration.current });
                    inputRef.current?.focus();
                    inputRef.current?.select();
                  }}><MessageCircle size={16} /> {ui.ask}</button>
                  {(documentKind !== 'medical_bill' || selectedRow.value) && (
                    <button
                      type="button"
                      id="btn-just-my-number"
                      className="choice-btn"
                      onClick={() => void handleJustMyNumber()}
                    >
                      {documentKind === 'medical_bill' ? ui.strength : s.justMyNumber}
                    </button>
                  )}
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
                    {explainFailed ? ui.retry : documentKind === 'medical_bill' ? ui.explainMedicine : s.whatDoesItMeasure}
                  </button>
                  <button
                    type="button"
                    id="btn-repeat-row"
                    className="choice-btn filled"
                    onClick={() => {
                      if (termExplanation) {
                        cancelExplanation();
                        void speakAndCaption(termExplanation);
                      } else {
                        void translateVerifyAndSpeakRow(selectedRow, language);
                      }
                    }}
                  >
                    <Volume2 size={17} style={{ display: 'inline', marginRight: 5 }} />
                    {s.repeatReading}
                  </button>
                </div>
              </div>
            )}

            {documentRows && documentRows.length > 1 && (
              <section className="card-panel">
                <h3>{gallery[2]}</h3>
                <div className="gallery-rows">
                  {documentRows.map((row) => (
                    <button key={row.id} className="choice-btn gallery-row"
                      aria-pressed={selectedRow?.id === row.id}
                      onClick={() => void translateVerifyAndSpeakRow(row, language)}>
                      <strong>{row.medicalTerm || row.label}</strong>
                      {row.value && <span>{row.value} {row.unit}</span>}
                      {row.range && <small>{ui.range} {row.range}</small>}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {(frozenCapture || cameraPhase === 'failed' || showSamplePicker || (!previewVisible && cameraPhase === 'idle')) && (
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
          <div className="measurement-flow">
            <h2 className="journey-title">{draft?.readyToConfirm ? ui.confirm : ui.record}</h2>
            {!draft?.readyToConfirm && <button className={`mic-fab measure-mic ${isRecording ? 'recording' : ''}`} aria-label={s.askMeasurementStart} onClick={() => void handleToggleMic()}><Mic size={42} /></button>}
            {/* Quick Measurement Type Chips */}
            {!draft?.readyToConfirm && <div className="measure-types">
              {(['bp', 'pulse', 'temperature', 'glucose'] as const).map((mType) => (
                <button
                  key={mType}
                  type="button"
                  id={`btn-type-${mType}`}
                  className={`choice-btn ${draft?.type === mType ? 'filled' : ''}`}
                  onClick={() => void processMeasurementInput(mType)}
                >
                  {s.measurementNames[mType]} <ChevronRight size={18} />
                </button>
              ))}
            </div>}

            {/* In-Memory Draft Card */}
            {draft && draft.type && (
              <div className="card-panel" id="measurement-draft-card">
                <strong>{s.measurementNames[draft.type]}</strong>
                <div id="draft-value-summary" className="result-value">
                  {draft.type === 'bp' ? `${draft.systolic ?? '—'}/${draft.diastolic ?? '—'}` : draft.value ?? '—'}
                </div>
                <strong>{draft.unit}</strong>
                <time dateTime={draft.measuredAtIso}>{new Date(draft.measuredAtIso).toLocaleString(language)}</time>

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
                    {ui.save}
                  </button>
                  {draft.readyToConfirm && <button className="choice-btn" onClick={() => inputRef.current?.focus()}>{ui.correct}</button>}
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
            {savedReading && <p className="saved-reading" role="status"><Check size={19} /> {s.saved}</p>}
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
                      {new Date(item.measuredAtIso).toLocaleString(language)}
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
        {micIssue && <div className="voice-source" role="status">
          {speechRetry[language]} <span>({micIssue})</span>
        </div>}
        {voiceSource && <div className="voice-source" aria-live="polite">
          {{ 'sarvam-bulbul': 'Sarvam Bulbul · Cloud voice', 'android-tts': 'Android · Built-in voice',
            'web-speech': 'WebView · Device voice', 'caption-only': 'Text only · Voice unavailable' }[voiceSource]}
        </div>}
        {micPermission === 'denied' && (
          <div style={{ fontSize: '0.82rem', color: '#92400e', fontWeight: 700 }}>
            {s.micDeniedInfo}
          </div>
        )}
        <form className="unified-input-row" onSubmit={(e) => void handleSubmitTyped(e)}>
          <button
            type="button"
            id="btn-dock-mic"
            disabled={micBusy}
            className={`mic-fab ${isRecording ? 'recording' : ''}`}
            aria-label={isRecording ? 'Stop recording' : 'Speak'}
            onClick={() => void handleToggleMic()}
          >
            <Mic size={24} />
          </button>
          <input
            ref={inputRef}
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
