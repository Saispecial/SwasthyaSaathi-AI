import { registerPlugin } from '@capacitor/core';

export const NativeMicrophone = registerPlugin<{
  recognitionAvailable(): Promise<{ available: boolean }>;
  recognize(options: { language?: string }): Promise<{ transcript: string }>;
  endRecognition(): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<{ wavBase64: string }>;
}>('NativeMicrophone');
