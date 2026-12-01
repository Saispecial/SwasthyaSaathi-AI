import type { NativeOcrCaptureResult } from '../plugins/swasthyaOcr';
import { reconstructRowsFromCapture, validateSingleSelectedRow, type ReconstructedRow } from './rowGrouping';

export async function prepareGalleryPhoto(file: File): Promise<string> {
  if ((file.type && !file.type.startsWith('image/')) || file.size > 25 * 1024 * 1024) {
    throw new Error('Unsupported photo');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty photo');
    const scale = Math.min(1, 3000 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Photo processing unavailable');
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function readGalleryDocument(capture: NativeOcrCaptureResult, kind: 'lab' | 'medical_bill') {
  const allRows = reconstructRowsFromCapture(capture, kind);
  const candidates = allRows.filter((row) => row.kind === kind);
  const readable = candidates.filter((row) =>
    row.minConfidence >= 0.65 &&
    row.rect.left > 0.005 && row.rect.right < 0.995 &&
    Boolean(row.label && (kind === 'medical_bill' || row.value)) &&
    validateSingleSelectedRow(row, capture.guideGlareRatio, allRows).status === 'matched_single'
  );
  const uncertain = candidates.filter((row) => !readable.includes(row));
  return { readable, uncertain };
}

function normalized(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
}

const aliases = [
  ['hemoglobin', 'haemoglobin', 'hb', 'हीमोग्लोबिन', 'హీమోగ్లోబిన్'],
  ['wbc', 'white blood cell count', 'white blood cells', 'total leukocyte count', 'tlc', 'श्वेत रक्त कोशिकाएं', 'తెల్ల రక్త కణాలు'],
  ['platelets', 'platelet count', 'plt', 'प्लेटलेट', 'ప్లేట్‌లెట్'],
  ['glucose', 'blood sugar', 'blood glucose', 'ब्लड शुगर', 'రక్తంలో చక్కెర'],
  ['hba1c', 'a1c', 'glycated hemoglobin'],
  ['creatinine', 'क्रिएटिनिन', 'క్రియాటినిన్'],
].map((group) => group.map(normalized));

function containsPhrase(text: string, phrase: string): boolean {
  return Boolean(phrase && ` ${text} `.includes(` ${phrase} `));
}

/** Search locally. A question can name a row without exposing the question to the provider. */
export function findQuestionRow(question: string, rows: ReconstructedRow[]): ReconstructedRow | undefined {
  const query = normalized(question);
  const mentioned = rows.flatMap((row) => {
    const name = normalized(row.medicalTerm || row.label);
    const terms = [name, ...aliases.filter((group) => group.some((term) => containsPhrase(name, term))).flat()];
    const score = Math.max(0, ...terms.filter((term) => containsPhrase(query, term)).map((term) => term.length));
    return score ? [{ row, score }] : [];
  }).sort((a, b) => b.score - a.score);
  return mentioned[0]?.row;
}
