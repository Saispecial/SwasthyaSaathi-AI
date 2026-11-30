import { registerPlugin } from '@capacitor/core';

export const NativeMicrophone = registerPlugin<{
  start(): Promise<void>;
  stop(): Promise<{ wavBase64: string }>;
}>('NativeMicrophone');
