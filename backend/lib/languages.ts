export const SUPPORTED_LANGUAGE_CODES = [
  'bn-IN',
  'gu-IN',
  'hi-IN',
  'kn-IN',
  'ml-IN',
  'mr-IN',
  'od-IN',
  'pa-IN',
  'ta-IN',
  'te-IN',
  'en-IN',
] as const;

export type SupportedLanguageCode = (typeof SUPPORTED_LANGUAGE_CODES)[number];

export const LANGUAGE_NAMES_ENGLISH: Record<SupportedLanguageCode, string> = {
  'bn-IN': 'Bengali',
  'gu-IN': 'Gujarati',
  'hi-IN': 'Hindi',
  'kn-IN': 'Kannada',
  'ml-IN': 'Malayalam',
  'mr-IN': 'Marathi',
  'od-IN': 'Odia',
  'pa-IN': 'Punjabi',
  'ta-IN': 'Tamil',
  'te-IN': 'Telugu',
  'en-IN': 'Indian English',
};

export function isSupportedLanguage(code: unknown): code is SupportedLanguageCode {
  return typeof code === 'string' && (SUPPORTED_LANGUAGE_CODES as readonly string[]).includes(code);
}

const INDIC_DIGIT_BLOCKS = [
  0x0966, // Devanagari (Hindi, Marathi)
  0x09e6, // Bengali
  0x0a66, // Gurmukhi (Punjabi)
  0x0ae6, // Gujarati
  0x0b66, // Odia
  0x0be6, // Tamil
  0x0c66, // Telugu
  0x0ce6, // Kannada
  0x0d66, // Malayalam
];

export function normalizeDigitsToAscii(input: string): string {
  let out = '';
  for (const ch of input) {
    const cp = ch.codePointAt(0) ?? 0;
    let mapped: string | null = null;
    for (const base of INDIC_DIGIT_BLOCKS) {
      if (cp >= base && cp <= base + 9) {
        mapped = String(cp - base);
        break;
      }
    }
    out += mapped ?? ch;
  }
  return out;
}

export function extractNumericTokens(input: string): string[] {
  const ascii = normalizeDigitsToAscii(input);
  const matches = ascii.match(/\d+(?:\.\d+)?/g);
  return matches ? [...matches] : [];
}
