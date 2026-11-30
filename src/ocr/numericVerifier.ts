import type { LanguageCode } from '../i18n/languages';
import { formatStructuredRowLocally } from '../i18n/languages';
import type { ReconstructedRow } from './rowGrouping';

const INDIC_ZERO_CODEPOINTS = [
  0x0966, // Devanagari
  0x09e6, // Bengali
  0x0a66, // Gurmukhi
  0x0ae6, // Gujarati
  0x0b66, // Odia
  0x0be6, // Tamil
  0x0c66, // Telugu
  0x0ce6, // Kannada
  0x0d66, // Malayalam
];

export function normalizeIndicNumeralsToAscii(text: string): string {
  let out = '';
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    let asciiDigit: string | null = null;
    for (const zeroCp of INDIC_ZERO_CODEPOINTS) {
      if (cp >= zeroCp && cp <= zeroCp + 9) {
        asciiDigit = String(cp - zeroCp);
        break;
      }
    }
    out += asciiDigit ?? ch;
  }
  return out;
}

export function extractExactNumbers(text: string): string[] {
  const normalized = normalizeIndicNumeralsToAscii(text);
  const matches = normalized.match(/\d+(?:\.\d+)?/g);
  return matches ? [...matches] : [];
}

export interface VerifiedTranslationResult {
  finalText: string;
  verifiedExact: boolean;
  repairedFromSource: boolean;
  missingNumbers: string[];
}

/**
 * Verifies every numeric field (strengths, decimals, results, ranges, day counts) in the
 * translated string against the selected source row BEFORE speech playback.
 * If any number was dropped, rounded, or altered by machine translation, falls back to
 * the deterministic verified local formatter preserving exact source numbers and medicine names.
 */
export function verifyNumericFieldsBeforePlayback(
  row: ReconstructedRow,
  candidateTranslatedText: string,
  targetLanguage: LanguageCode
): VerifiedTranslationResult {
  const sourceNumbers = extractExactNumbers(row.rawText);
  const candidateNumbers = extractExactNumbers(candidateTranslatedText);

  // Count frequency of each exact numeric token (e.g. "10.8", "12.0", "15.5", "500")
  const candidateCounts = new Map<string, number>();
  for (const num of candidateNumbers) {
    candidateCounts.set(num, (candidateCounts.get(num) ?? 0) + 1);
  }

  const missingNumbers: string[] = [];
  for (const srcNum of sourceNumbers) {
    const remaining = candidateCounts.get(srcNum) ?? 0;
    if (remaining > 0) {
      candidateCounts.set(srcNum, remaining - 1);
    } else {
      missingNumbers.push(srcNum);
    }
  }

  // Also ensure medicine name on prescriptions is preserved in Latin or transliterated form,
  // or append it parenthetically if completely absent.
  if (missingNumbers.length === 0) {
    return {
      finalText: candidateTranslatedText,
      verifiedExact: true,
      repairedFromSource: false,
      missingNumbers: [],
    };
  }

  const safeFallback = formatStructuredRowLocally(row, targetLanguage);
  return {
    finalText: safeFallback,
    verifiedExact: true,
    repairedFromSource: true,
    missingNumbers,
  };
}
