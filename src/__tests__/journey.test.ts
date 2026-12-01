import 'fake-indexeddb/auto';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from '../App';
import { NativeMicrophone } from '../plugins/nativeMicrophone';
import { setSavedLanguage, listSavedMeasurements } from '../storage/db';
import type { NativeOcrCaptureResult } from '../plugins/swasthyaOcr';

const native = vi.hoisted(() => ({
  speak: vi.fn().mockResolvedValue(undefined),
  explain: vi.fn().mockResolvedValue({ ok: true, explanation: 'This test measures hemoglobin.' }),
  permission: vi.fn().mockResolvedValue({ camera: 'granted' }),
  preview: vi.fn().mockResolvedValue({ started: true }),
  capture: vi.fn(),
  settings: vi.fn(),
  sample: vi.fn(),
  startRecording: vi.fn().mockResolvedValue({ started: true }),
  transcribe: vi.fn(),
  interrupt: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@capacitor/core', async (importOriginal) => {
  const original = await importOriginal<typeof import('@capacitor/core')>();
  return { ...original, Capacitor: { ...original.Capacitor, isNativePlatform: () => true } };
});
vi.mock('../audio/speechController', () => ({
  speechController: {
    speak: native.speak,
    subscribeSpeakingState: () => () => {},
    subscribeVoiceSource: () => () => {},
    interruptPlayback: native.interrupt,
    startRecording: native.startRecording,
    stopRecordingAndTranscribe: native.transcribe,
    getLastSpokenText: () => '',
  },
}));
vi.mock('../services/apiClient', async (importOriginal) => ({
  ...await importOriginal<typeof import('../services/apiClient')>(),
  explainTermGeminiApi: native.explain,
}));
vi.mock('../plugins/swasthyaOcr', () => ({
  SwasthyaOcr: {
    checkPermissionsStatus: async () => ({ camera: 'prompt', microphone: 'prompt' }),
    requestCameraAccess: native.permission,
    requestMicrophoneAccess: async () => ({ microphone: 'granted' }),
    startCameraPreview: native.preview,
    updateCameraBounds: async () => {},
    stopCameraPreview: async () => {},
    openAppSettings: native.settings,
    captureFrameAndRecognize: native.capture,
    recognizeBase64Image: native.sample,
  },
}));
vi.mock('../plugins/nativeMicrophone', () => ({
  NativeMicrophone: {
    recognitionAvailable: vi.fn().mockResolvedValue({ available: false }),
    recognize: vi.fn(),
    endRecognition: vi.fn(),
  },
}));

it('uses Android recognition and runs its final transcript without another tap', async () => {
  await mount();
  vi.mocked(NativeMicrophone.recognitionAvailable).mockResolvedValueOnce({ available: true });
  vi.mocked(NativeMicrophone.recognize).mockResolvedValueOnce({ transcript: 'Record a Reading' });
  await click('#btn-dock-mic');
  expect(NativeMicrophone.recognize).toHaveBeenCalledWith({ language: 'en-IN' });
  expect(host.querySelector('.screen-measure')).toBeTruthy();
  expect(host.querySelector<HTMLInputElement>('#input-unified-utterance')?.value).toBe('Record a Reading');
  expect(native.startRecording).not.toHaveBeenCalled();
});
vi.mock('../fixtures/sampleDocuments', async (importOriginal) => ({
  ...await importOriginal<typeof import('../fixtures/sampleDocuments')>(),
  renderSampleFixtureToPngDataUrl: () => ({
    dataUrl: 'data:image/png;base64,fixture', base64Png: 'fixture',
    width: 1000, height: 1000,
  }),
}));
vi.mock('../ocr/galleryDocument', async (importOriginal) => ({
  ...await importOriginal<typeof import('../ocr/galleryDocument')>(),
  prepareGalleryPhoto: vi.fn().mockResolvedValue('gallery-photo'),
}));

function capture(text: string): NativeOcrCaptureResult {
  return {
    frozenFrameDataUrl: 'data:image/png;base64,fixture',
    imageWidth: 1000, imageHeight: 1000, viewportWidth: 1000, viewportHeight: 1000,
    rotationDegrees: 0, guideGlareRatio: 0, guideInkStrokeRatio: 0,
    lines: [{ text, confidence: 0.98, angle: 0, elements: [],
      box: { left: 80, top: 480, right: 850, bottom: 520 } }],
  };
}

let root: ReturnType<typeof createRoot> | undefined;
let host: HTMLDivElement;
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('interrupts speech before opening the microphone and routes the resulting transcript as a command', async () => {
  await mount();
  native.transcribe.mockResolvedValueOnce({ ok: true, transcript: 'My BP is 120 over 80' });
  native.interrupt.mockClear();
  await click('#btn-dock-mic');
  expect(native.interrupt.mock.invocationCallOrder[0]).toBeLessThan(native.startRecording.mock.invocationCallOrder[0]);
  await click('#btn-dock-mic');
  expect(native.transcribe).toHaveBeenCalledWith('en-IN');
  expect(host.querySelector('#draft-value-summary')?.textContent).toBe('120/80');
  expect(host.querySelector<HTMLInputElement>('#input-unified-utterance')?.value).toBe('My BP is 120 over 80');
});

it('keeps the spoken transcript and selects a visible action in the current language', async () => {
  await mount();
  await typeReading('Telugu');
  const label = host.querySelector('#btn-home-scan-medical-bill')!.textContent!.trim();
  native.transcribe.mockResolvedValueOnce({ ok: true, transcript: label });
  await click('#btn-dock-mic');
  await click('#btn-dock-mic');
  await act(async () => { await new Promise((resolve) => requestAnimationFrame(resolve)); });
  expect(native.transcribe).toHaveBeenCalledWith('te-IN');
  expect(host.querySelector('.journey-title')?.textContent).toBe('మందుల బిల్లు');
  expect(host.querySelector<HTMLInputElement>('#input-unified-utterance')?.value).toBe(label);
});

async function mount() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  });
  await setSavedLanguage('en-IN');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(React.createElement(App)));
  await act(async () => {
    await vi.waitFor(() => expect(native.speak).toHaveBeenCalledWith('What would you like to do?', 'en-IN'));
  });
  expect(host.querySelector('#btn-home-scan-lab')).toBeTruthy();
}

async function click(selector: string) {
  const button = host.querySelector<HTMLElement>(selector);
  expect(button, selector).toBeTruthy();
  await act(async () => button!.click());
}

async function enterScan(selector: string) {
  await click(selector);
  await act(async () => { await new Promise((resolve) => requestAnimationFrame(resolve)); });
  expect(native.preview).toHaveBeenCalled();
}

it('from Home opens native lab preview and automatically speaks the exact result and explanation', async () => {
  await mount();
  const page = capture('Hemoglobin 12.4 g/dL 12.0 - 16.0');
  page.lines.push({ ...page.lines[0], text: 'Glucose 95 mg/dL 70 - 100',
    box: { left: 80, top: 800, right: 850, bottom: 840 } });
  native.capture.mockResolvedValueOnce(page);
  await enterScan('#btn-home-scan-lab');
  await click('#btn-capture-line');
  expect(host.querySelector('#highlight-selected-row')).toBeTruthy();
  expect(host.querySelectorAll('.gallery-row')).toHaveLength(2);
  expect(host.querySelector('.guide-band')).toBeNull();
  expect(native.speak.mock.calls.flat().join(' ')).toContain('12.4');
  expect(native.explain).toHaveBeenCalledWith(expect.objectContaining({ contextKind: 'lab_test' }));
  expect(native.speak).toHaveBeenCalledWith('This test measures hemoglobin.', 'en-IN');
});

it('reads a bill medicine and its printed strength, and skips a row with only price and quantity', async () => {
  await mount();
  const printed = '1. Tab. Metformin 500 mg 10 tablets 45.00';
  native.capture.mockResolvedValueOnce(capture(printed));
  await enterScan('#btn-home-scan-medical-bill');
  await click('#btn-capture-line');
  expect(native.speak).toHaveBeenCalledWith('Metformin 500 mg', 'en-IN');
  expect(native.explain).toHaveBeenCalledWith(expect.objectContaining({ term: 'Metformin', contextKind: 'medicine' }));
  native.capture.mockResolvedValueOnce(capture('Tab. Metformin 10 tablets 45.00'));
  await enterScan('#btn-rescan');
  await click('#btn-capture-line');
  expect(host.querySelector('#matched-source-row')).toBeNull();
  expect(host.textContent).toContain('No clear medicine and strength found');
});

it('offers system settings and separately labelled samples after denied permission', async () => {
  await mount();
  native.permission.mockResolvedValueOnce({ camera: 'denied' });
  await click('#btn-home-scan-lab');
  expect(native.preview).not.toHaveBeenCalled();
  const settings = [...host.querySelectorAll('button')].find((button) => button.textContent === 'Open settings');
  await act(async () => settings?.click());
  expect(native.settings).toHaveBeenCalledOnce();
  await click('#btn-toggle-samples');
  native.sample.mockResolvedValueOnce(capture('Hemoglobin 12.4 g/dL 12.0 - 16.0'));
  await click('#btn-sample-two_row_lab');
  expect(host.querySelector('.sample-label')?.textContent).toBe('Fictional sample');
  expect(native.sample).toHaveBeenCalledOnce();
  expect(native.capture).not.toHaveBeenCalled();
});

it('offers a fictional medical bill sample without the handwriting option', async () => {
  await mount();
  await enterScan('#btn-home-scan-medical-bill');
  expect(host.textContent).not.toContain('Try handwriting');
  await click('#btn-toggle-samples');
  native.sample.mockResolvedValueOnce(capture('Metformin 500 mg 10 tablets 45.00'));
  await click('#btn-sample-fictional_medical_bill');
  expect(host.querySelector('.sample-label')?.textContent).toBe('Fictional sample');
  expect(native.speak).toHaveBeenCalledWith('Metformin 500 mg', 'en-IN');
});

async function typeReading(text: string) {
  const input = host.querySelector<HTMLInputElement>('#input-unified-utterance')!;
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setValue.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => {
    input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

it('reads the first gallery result, uses the whole page for typed questions, and keeps the photo local', async () => {
  await mount();
  const byText = (caption: string) => [...host.querySelectorAll('button')].find((button) => button.textContent?.trim() === caption);
  await act(async () => byText('Choose a photo from gallery')!.click());
  await act(async () => byText('Lab Report')!.click());
  expect(native.permission).not.toHaveBeenCalled();
  expect(native.preview).not.toHaveBeenCalled();
  const result = capture('Hemoglobin 12.4 g/dL 12.0 - 16.0');
  result.lines.push({
    ...result.lines[0],
    text: 'Glucose 95 mg/dL 70 - 100',
    box: { left: 80, top: 660, right: 850, bottom: 700 },
  });
  native.sample.mockResolvedValueOnce(result);
  const picker = host.querySelector<HTMLInputElement>('input[type=file]')!;
  expect(picker.getAttribute('accept')).toBe('image/*');
  Object.defineProperty(picker, 'files', { value: [new File(['fictional'], 'report.png', { type: 'image/png' })] });
  await act(async () => picker.dispatchEvent(new Event('change', { bubbles: true })));
  expect(native.sample).toHaveBeenCalledWith({ base64Png: 'gallery-photo', guideNormalizedY: 0.5 });
  expect(native.capture).not.toHaveBeenCalled();
  expect(host.textContent).toContain('Gallery photo');
  expect(host.querySelectorAll('.gallery-row')).toHaveLength(2);
  expect(native.speak.mock.calls.flat().join(' ')).toContain('12.4');

  native.explain.mockClear();
  await typeReading('Repeat my glucose value');
  expect(native.explain).not.toHaveBeenCalled();
  expect(native.speak.mock.calls.at(-1)?.[0]).toContain('95');
  await typeReading('What does blood sugar mean?');
  expect(native.explain).toHaveBeenCalledWith({
    term: 'Glucose', contextKind: 'lab_test', targetLanguageCode: 'en-IN', signal: expect.any(AbortSignal),
  });
  await click('[aria-label="Home"]');
  expect(host.querySelector('.gallery-row')).toBeNull();
});

it('reads an imported bill and sends only the medicine name for explanations', async () => {
  await mount();
  await enterScan('#btn-home-scan-medical-bill');
  const printed = '1. Tab. Metformin 500 mg 10 tablets 45.00';
  native.sample.mockResolvedValueOnce(capture(printed));
  const picker = host.querySelector<HTMLInputElement>('input[type=file]')!;
  Object.defineProperty(picker, 'files', { value: [new File(['fictional'], 'medical-bill.png', { type: 'image/png' })] });
  await act(async () => picker.dispatchEvent(new Event('change', { bubbles: true })));
  expect(native.speak).toHaveBeenCalledWith('Metformin 500 mg', 'en-IN');
  expect(native.explain).toHaveBeenCalledWith(expect.objectContaining({ term: 'Metformin', contextKind: 'medicine' }));
  await typeReading('Can you tell me more about Metformin?');
  expect(native.explain).toHaveBeenCalledWith({
    term: 'Metformin', contextKind: 'medicine', targetLanguageCode: 'en-IN', signal: expect.any(AbortSignal),
  });
});

it('reads back corrected 120/82 and saves one history entry after a duplicate confirmation', async () => {
  await mount();
  await click('#btn-home-record-measurement');
  await typeReading('My BP is 120 over 80');
  expect(host.querySelector('#draft-value-summary')?.textContent).toBe('120/80');
  await typeReading('The lower number was 82');
  expect(host.querySelector('#draft-value-summary')?.textContent).toBe('120/82');
  expect(native.speak.mock.calls.flat().join(' ')).toMatch(/120 over 82/i);
  const confirmation = host.querySelector<HTMLElement>('#btn-confirm-save-measurement')!;
  await act(async () => {
    confirmation.click();
    confirmation.click();
    await vi.waitFor(() => expect(native.speak).toHaveBeenCalledWith(
      expect.stringMatching(/saved/i), 'en-IN'
    ));
  });
  expect(await listSavedMeasurements()).toHaveLength(1);
  expect(host.querySelector('#history-value-0')?.textContent).toMatch(/120\/82/);
});


it('sends the full Hindi-English question from typing and dictation and keeps the definition separate', async () => {
  await mount();
  await typeReading('Hindi');
  native.capture.mockResolvedValueOnce(capture('Hemoglobin 12.4 g/dL 12.0 - 16.0'));
  await enterScan('#btn-home-scan-lab');
  await click('#btn-capture-line');
  const question = 'Hemoglobin \u0915\u0947 \u0932\u093f\u090f food choices \u0915\u094d\u092f\u093e \u0939\u0948\u0902?';
  const answer = '\u0905\u092a\u0928\u0947 \u0921\u0949\u0915\u094d\u091f\u0930 \u0938\u0947 \u092a\u0942\u091b\u0947\u0902\u0964';

  await click('#btn-ask-question');
  native.explain.mockResolvedValueOnce({ ok: true, explanation: answer });
  await typeReading(question);
  expect(native.explain).toHaveBeenLastCalledWith(expect.objectContaining({
    term: 'Hemoglobin', question, contextKind: 'lab_test', targetLanguageCode: 'hi-IN',
  }));
  expect(host.querySelector('#term-explanation-output')?.textContent).toBe(answer);
  expect(native.speak).toHaveBeenLastCalledWith(answer, 'hi-IN');

  await click('#btn-ask-question');
  vi.mocked(NativeMicrophone.recognitionAvailable).mockResolvedValueOnce({ available: true });
  vi.mocked(NativeMicrophone.recognize).mockResolvedValueOnce({ transcript: question });
  await click('#btn-dock-mic');
  expect(native.explain).toHaveBeenLastCalledWith(expect.objectContaining({ question, targetLanguageCode: 'hi-IN' }));

  await click('#btn-explain-term');
  expect(native.explain).toHaveBeenLastCalledWith({
    term: 'Hemoglobin', contextKind: 'lab_test', targetLanguageCode: 'hi-IN', signal: expect.any(AbortSignal),
  });
});
