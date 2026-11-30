import { registerPlugin } from '@capacitor/core';

export interface NativeBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface NativeOcrElement {
  text: string;
  confidence: number;
  box: NativeBox;
}

export interface NativeOcrLine {
  text: string;
  confidence: number;
  angle: number;
  box: NativeBox;
  elements: NativeOcrElement[];
}

export interface NativeOcrCaptureResult {
  /** Ephemeral in-memory JPEG data URL for frozen frame display (never persisted) */
  frozenFrameDataUrl: string;
  imageWidth: number;
  imageHeight: number;
  rotationDegrees: number;
  viewportWidth: number;
  viewportHeight: number;
  lines: NativeOcrLine[];
  /** Specular highlight / glare ratio (0..1) detected inside the guide band */
  guideGlareRatio: number;
  /** High-frequency dark ink stroke ratio inside guide band (helps detect unreadable handwriting) */
  guideInkStrokeRatio: number;
}

export interface PermissionStatusResult {
  camera: 'granted' | 'denied' | 'prompt';
  microphone: 'granted' | 'denied' | 'prompt';
}

export interface CameraBounds { left: number; top: number; width: number; height: number }

export interface SwasthyaOcrPluginInterface {
  checkPermissionsStatus(): Promise<PermissionStatusResult>;
  requestCameraAccess(): Promise<{ camera: 'granted' | 'denied' }>;
  requestMicrophoneAccess(): Promise<{ microphone: 'granted' | 'denied' }>;
  startCameraPreview(options: CameraBounds): Promise<{ started: boolean }>;
  updateCameraBounds(options: CameraBounds): Promise<void>;
  openAppSettings(): Promise<void>;
  stopCameraPreview(): Promise<{ stopped: boolean }>;
  captureFrameAndRecognize(options: { guideNormalizedY: number }): Promise<NativeOcrCaptureResult>;
  recognizeBase64Image(options: {
    base64Png: string;
    guideNormalizedY: number;
  }): Promise<NativeOcrCaptureResult>;
  speakOfflineTts(options: { text: string; locale: string }): Promise<{ spoken: boolean }>;
  stopOfflineTts(): Promise<{ stopped: boolean }>;
}

export const SwasthyaOcr = registerPlugin<SwasthyaOcrPluginInterface>('SwasthyaOcr');
