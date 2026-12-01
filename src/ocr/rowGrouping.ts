import type { NativeOcrCaptureResult, NativeOcrElement } from '../plugins/swasthyaOcr';
import {
  mapOcrBoxThroughCameraTransform,
  type CameraTransformParams,
  type NormalizedRect,
} from './coordinateMapper';

export interface ReconstructedRow {
  id: string;
  index: number;
  rect: NormalizedRect;
  rawText: string;
  columns: string[];
  kind: 'lab' | 'prescription' | 'medical_bill' | 'header' | 'generic';
  label: string;
  value?: string;
  unit?: string;
  range?: string;
  hasUnclearRange?: boolean;
  medicalTerm?: string;
  minConfidence: number;
  hasBrokenDecimal: boolean;
  hasMissingLabel: boolean;
  hasMissingResultWithUnitOrRange: boolean;
}

export type ScanResolution =
  | {
      status: 'matched_single';
      row: ReconstructedRow;
      allRows: ReconstructedRow[];
    }
  | {
      status: 'ambiguous_two_rows';
      upperRow: ReconstructedRow;
      lowerRow: ReconstructedRow;
      allRows: ReconstructedRow[];
    }
  | {
      status: 'unclear_glare_or_decimal';
      reason: 'glare_decimal' | 'missing_value';
      affectedLabel: string;
      suspectRow?: ReconstructedRow;
      allRows: ReconstructedRow[];
    }
  | {
      status: 'unmatched_value';
      orphanValue: string;
      suspectRow: ReconstructedRow;
      allRows: ReconstructedRow[];
    }
  | {
      status: 'unreadable_handwriting';
      allRows: ReconstructedRow[];
    }
  | {
      status: 'no_clear_line';
      allRows: ReconstructedRow[];
    };

const HEADER_LINE_REGEX =
  /^(test\s*name|investigation|parameter|result|observed\s*value|units?|reference\s*range|biological\s*ref|patient\s*name|age\s*\/\s*sex|dr\.|clinic|hospital|pathology|prescription|date\b)/i;

const KNOWN_UNITS_REGEX =
  /^(g\/dL|mg\/dL|mmol\/L|mEq\/L|IU\/L|U\/L|ng\/mL|pg\/mL|mcg\/dL|µIU\/mL|uIU\/mL|%|mmHg|bpm|cells\/µL|million\/µL|x10\^3\/µL|mg|mcg|mL|g)$/i;

const RANGE_TOKEN_REGEX =
  /^(\d+(?:\.\d+)?\s*(?:-|–|to)\s*\d+(?:\.\d+)?|[<>]=?\s*\d+(?:\.\d+)?)$/i;

const PRESCRIPTION_CUE_REGEX =
  /\b(tab\.?|tablet|cap\.?|capsule|syp\.?|syrup|inj\.?|drops?|ointment|mg|mcg|ml|twice\s+daily|once\s+daily|thrice\s+daily|after\s+food|before\s+food|1-0-1|1-0-0|0-0-1|1-1-1|bd|od|tds)\b/i;

const BROKEN_DECIMAL_REGEX = /(?:^\d+\.$|^\.\d+$|\d+\.\?|\?\.\d+|\d+[?*_]\d+)/;

interface MappedFragment {
  text: string;
  confidence: number;
  rect: NormalizedRect;
  deskewedCenterY: number;
}

/**
 * Reconstructs horizontal document rows by grouping column entries sharing vertical position,
 * preserving left-to-right column order (test name, result, unit, printed range).
 */
export function reconstructRowsFromCapture(capture: NativeOcrCaptureResult, documentKind?: 'lab' | 'prescription' | 'medical_bill'): ReconstructedRow[] {
  const transformParams: CameraTransformParams = {
    rawWidth: capture.imageWidth,
    rawHeight: capture.imageHeight,
    rotationDegrees: capture.rotationDegrees,
    viewportWidth: capture.viewportWidth || capture.imageWidth,
    viewportHeight: capture.viewportHeight || capture.imageHeight,
    coordsAlreadyRotated: true,
  };

  // Estimate gentle page skew angle (in radians) from line angles reported by ML Kit
  const angles = capture.lines
    .map((l) => l.angle || 0)
    .filter((a) => Number.isFinite(a) && Math.abs(a) <= 15);
  const medianAngleDeg = angles.length > 0 ? median(angles) : 0;
  const skewSlope = Math.tan((medianAngleDeg * Math.PI) / 180) *
    Math.max(1, transformParams.viewportWidth) / Math.max(1, transformParams.viewportHeight);

  const fragments: MappedFragment[] = [];

  for (const line of capture.lines) {
    const lineRect = mapOcrBoxThroughCameraTransform(line.box, transformParams);
    if (!line.text.trim() || lineRect.height <= 0 || lineRect.width <= 0) continue;
    const elements = (line.elements || []).filter((element) => element.text.trim())
      .sort((a, b) => a.box.left - b.box.left);
    // Use word geometry when the recognizer returns an entire table row as one line.
    const cells: NativeOcrElement[][] = [];
    const minGap = Math.max(capture.imageWidth * 0.009, (line.box.bottom - line.box.top) * 0.75);
    for (const element of elements) {
      const cell = cells.at(-1);
      if (!cell || element.box.left - cell[cell.length - 1].box.right > minGap) {
        cells.push([element]);
      } else {
        cell.push(element);
      }
    }
    const pieces = cells.length > 1 ? cells.map((cell) => ({
      text: cell.map((element) => element.text).join(' '),
      conf: Math.min(...cell.map((element) => element.confidence)),
      rect: mapOcrBoxThroughCameraTransform({
        left: cell[0].box.left, right: Math.max(...cell.map(({ box }) => box.right)),
        top: Math.min(...cell.map(({ box }) => box.top)), bottom: Math.max(...cell.map(({ box }) => box.bottom)),
      }, transformParams),
    })) : [{
      text: line.text.trim(), rect: lineRect,
      conf: Math.min(line.confidence ?? 0.9, ...elements.map((element) => element.confidence)),
    }];

    for (const { text, conf, rect } of pieces) {
      if (rect.width <= 0 || rect.height <= 0) continue;
      const centerX = (rect.left + rect.right) / 2;
      fragments.push({ text, confidence: conf, rect, deskewedCenterY: rect.centerY - (centerX - 0.5) * skewSlope });
    }
  }

  if (fragments.length === 0) return [];

  fragments.sort((a, b) => a.deskewedCenterY - b.deskewedCenterY);

  const medianHeight = median(fragments.map((f) => f.rect.height)) || 0.03;
  // Vertical tolerance groups separate horizontal columns on the same printed line
  const rowMergeThreshold = Math.max(2 / Math.max(1, transformParams.viewportHeight), medianHeight * 0.55);

  const clusters: MappedFragment[][] = [];
  for (const frag of fragments) {
    const lastCluster = clusters[clusters.length - 1];
    if (!lastCluster) {
      clusters.push([frag]);
      continue;
    }
    const clusterMeanY =
      lastCluster.reduce((acc, item) => acc + item.deskewedCenterY, 0) / lastCluster.length;
    if (Math.abs(frag.deskewedCenterY - clusterMeanY) <= rowMergeThreshold) {
      lastCluster.push(frag);
    } else {
      clusters.push([frag]);
    }
  }

  if (documentKind === 'lab') {
    const table = reconstructLabTable(clusters, medianHeight);
    if (table) return table;
  }
  if (documentKind === 'medical_bill') {
    const table = reconstructMedicalBillTable(clusters);
    if (table) return table;
  }
  return clusters.map((cluster, idx) => buildRow(cluster, idx, documentKind));
}

function buildRow(
  cluster: MappedFragment[],
  idx: number,
  documentKind?: ReconstructedRow['kind'],
  fields?: ReturnType<typeof parseRowSemantics>,
  required?: MappedFragment[],
): ReconstructedRow {
  // Sort column fragments strictly left-to-right
  cluster.sort((a, b) => a.rect.left - b.rect.left);

  const left = Math.min(...cluster.map((c) => c.rect.left));
  const right = Math.max(...cluster.map((c) => c.rect.right));
  const top = Math.min(...cluster.map((c) => c.rect.top));
  const bottom = Math.max(...cluster.map((c) => c.rect.bottom));

  const columns = splitIntoFineColumns(cluster);
  const rawText = columns.join('  ');
  const minConfidence = Math.min(...(required ?? cluster).map((c) => c.confidence));

  const parsed = fields ?? (documentKind === 'medical_bill' ? parseMedicalBillRow(rawText) : parseRowSemantics(columns, rawText));

  return {
    id: `row-${idx}`,
    index: idx,
    rect: {
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
      centerY: (top + bottom) / 2,
    },
    rawText,
    columns,
    kind: parsed.kind,
    label: parsed.label,
    value: parsed.value,
    unit: parsed.unit,
    range: parsed.range,
    hasUnclearRange: parsed.hasUnclearRange,
    medicalTerm: parsed.medicalTerm,
    minConfidence,
    hasBrokenDecimal: parsed.hasBrokenDecimal,
    hasMissingLabel: parsed.hasMissingLabel,
    hasMissingResultWithUnitOrRange: parsed.hasMissingResultWithUnitOrRange,
  };
}

const EXACT_VALUE = /^(\d+(?:\.\d+)?|[<>]=?\s*\d+(?:\.\d+)?)(?:\s*([A-Za-z%µμ/^0-9]+))?$/i;
const SUSPECT_LEADING_ZERO = /^0\d/;
const PRINTED_RANGE = /^(?:\d+(?:\.\d+)?\s*(?:-|–|to|\s)\s*\d+(?:\.\d+)?|(?:[<>]=?|up\s*to)\s*\d+(?:\.\d+)?)$/i;

function reconstructLabTable(clusters: MappedFragment[][], lineHeight: number): ReconstructedRow[] | undefined {
  for (const [index, row] of clusters.entries()) {
    const name = row.find(({ text }) => /\b(?:investigation(?:\s+name)?|test(?:\s+name)?|parameter|analyte)\b/i.test(text));
    const result = row.find(({ text }) => /^(?:result(?:\s+value)?|observed\s+value)$/i.test(text));
    const reference = row.find(({ text }) => /^(?:default\s+value|reference(?:\s+(?:range|value))?|normal\s+range|biological\s+reference(?:\s+range)?)$/i.test(text));
    if (name && result && reference && name.rect.left < result.rect.left && result.rect.left < reference.rect.left) {
      return readLabTableRows(clusters.slice(index + 1), name.rect.left, result.rect.left, reference.rect.left, lineHeight);
    }
  }
  return undefined;
}

function readLabTableRows(
  clusters: MappedFragment[][], nameLeft: number, resultLeft: number, referenceLeft: number, lineHeight: number
): ReconstructedRow[] {
  const rows = clusters.map((parts) => {
    const names = parts.filter(({ rect }) => rect.left >= nameLeft - 0.025 && rect.left < resultLeft - 0.025);
    const results = parts.filter(({ rect }) => rect.left >= resultLeft - 0.025 && rect.left < referenceLeft - 0.025);
    const references = parts.filter(({ rect }) => rect.left >= referenceLeft - 0.025);
    return { names, results, references, y: parts[0].deskewedCenterY, continuation: [] as MappedFragment[] };
  });

  for (const [index, row] of rows.entries()) {
    if (row.results.length || row.references.length || !row.names.length) continue;
    const neighbors = [rows[index - 1], rows[index + 1]].filter((neighbor) =>
      neighbor?.results.length && Math.abs(neighbor.y - row.y) <= lineHeight * 1.55
    );
    if (neighbors.length === 1) neighbors[0].continuation.push(...row.names);
  }

  return rows.flatMap((row, index) => {
    if (!row.results.length && (!row.names.length || !row.references.length)) return [];
    const names = [...row.names, ...row.continuation].sort((a, b) => a.deskewedCenterY - b.deskewedCenterY || a.rect.left - b.rect.left);
    const label = names.map(({ text }) => text).join(' ').replace(/^\d{1,4}[/-]\d{1,2}[/-]\d{2,4}\s*/, '');
    const hasLabel = /[A-Za-z]/.test(label) && !/^\([^)]*\)$/.test(label);
    const resultText = row.results.sort((a, b) => a.rect.left - b.rect.left).map(({ text }) => text).join(' ');
    const referenceText = row.references.sort((a, b) => a.rect.left - b.rect.left).map(({ text }) => text).join(' ');
    const valueMatch = resultText.match(EXACT_VALUE);
    const unit = valueMatch?.[2];
    const value = valueMatch && (!unit || KNOWN_UNITS_REGEX.test(unit)) ? valueMatch[1] : undefined;
    const range = PRINTED_RANGE.test(referenceText) && row.references.every(({ confidence }) => confidence >= 0.65)
      ? referenceText : undefined;
    return [buildRow([...names, ...row.results, ...row.references], index, 'lab', {
      kind: 'lab', label: hasLabel ? label : '', medicalTerm: hasLabel ? label : undefined,
      value, unit: value ? unit : undefined, range,
      hasUnclearRange: Boolean(referenceText && !range && !/^[-\u2013\u2014]$/.test(referenceText)),
      hasBrokenDecimal: Boolean(value && SUSPECT_LEADING_ZERO.test(value)),
      hasMissingLabel: !hasLabel,
      hasMissingResultWithUnitOrRange: !value,
    }, [...names, ...row.results])];
  });
}

function splitIntoFineColumns(cluster: MappedFragment[]): string[] {
  if (cluster.length > 1) {
    return cluster.map((c) => c.text.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }
  // Even when ML Kit merged columns into a single line with wide spaces or pipes, split cleanly
  const single = cluster[0].text.replace(/\|/g, '   ').trim();
  const multiSpaceParts = single
    .split(/\s{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);
  return multiSpaceParts.length > 1 ? multiSpaceParts : [single];
}

function reconstructMedicalBillTable(clusters: MappedFragment[][]): ReconstructedRow[] | undefined {
  for (const [index, header] of clusters.entries()) {
    const item = header.find(({ text }) => /^(?:item(?:\s+name)?|product(?:\s+name)?|medicine(?:\s+name)?)$/i.test(text));
    const batch = header.find(({ text }) => /^batch(?:\s*(?:no\.?|number))?$/i.test(text));
    const expiry = header.find(({ text }) => /^(?:exp\.?|expiry)(?:\s+date)?$/i.test(text));
    if (!item || !batch || !expiry || item.rect.left >= batch.rect.left || batch.rect.left >= expiry.rect.left) continue;

    const rows: ReconstructedRow[] = [];
    for (const [offset, fragments] of clusters.slice(index + 1).entries()) {
      const batchLeft = batch.rect.left - 0.015;
      const expiryLeft = expiry.rect.left - 0.025;
      const itemParts = fragments.filter(({ rect }) => rect.left < batchLeft && rect.right <= batch.rect.left);
      const batchParts = fragments.filter(({ rect }) => rect.left >= batchLeft && rect.left < expiryLeft);
      const hasBatchCode = batchParts.some(({ text }) => /^[A-Z0-9-]*\d[A-Z0-9-]*$/i.test(text));
      const hasExpiry = fragments.some(({ text, rect }) => rect.left >= expiryLeft &&
        rect.left <= expiry.rect.left + 0.08 && /^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}$/.test(text));
      const itemText = itemParts.sort((a, b) => a.rect.left - b.rect.left).map(({ text }) => text).join(' ');
      if (isBillSummary(itemText)) break;
      if (!itemText || (!hasBatchCode && !hasExpiry)) continue;
      const parsed = parseMedicalBillRow(itemText, true);
      if (parsed.kind === 'medical_bill') rows.push(buildRow(itemParts, index + offset + 1, 'medical_bill', parsed));
    }
    return rows;
  }
  return undefined;
}

function isBillSummary(text: string): boolean {
  return /^(?:total|sub\s*total|net\s+(?:amount|total)|no\.\s*of\s*items|discount|invoice|bill|gst|tax|qty|batch|expiry|mrp|amount|price|pharmacy|shipping|payment)\b/i.test(text);
}

function parseMedicalBillRow(rawText: string, fromItemColumn = false): ReturnType<typeof parseRowSemantics> {
  const text = rawText.replace(/\s+/g, ' ').trim();
  const flags = { hasBrokenDecimal: false, hasMissingLabel: false, hasMissingResultWithUnitOrRange: false };
  const unparsed = { ...flags, kind: 'generic' as const, label: text };
  if (!text || isBillSummary(text) || /[?*\ufffd]/.test(text)) return unparsed;

  const item = text.replace(/^\d+[.)]?\s+/, '').replace(/^(?:tab(?:let)?|cap(?:sule)?|syp|syrup|inj(?:ection)?)\.?\s+/i, '');
  // A number is presented only with its printed unit, never from a batch, quantity, or price column.
  const match = item.match(/^(.+?)\s+-?\s*(\d+(?:\.\d+)?)\s*(mg|mcg|\u00b5g|\u03bcg|gm|g|iu|units?|ml|%)(\s*\/\s*(?:\d+(?:\.\d+)?\s*)?ml)?(?=[\s/+&-]|$)/i);
  const labelWithForm = match?.[1] ?? item;
  const label = labelWithForm.replace(/\s+\d+\.$/, '').replace(/\s+(?:tabs?|tablets?|caps?|capsules?|syp|syrup|inj|injection)\.?$/i, '').trim();
  if (!/^[A-Za-z][A-Za-z0-9&+'(). /-]{1,100}$/.test(label)) return unparsed;

  if (match && !SUSPECT_LEADING_ZERO.test(match[2]) && !/\d\.$|\d+(?:\.\d+)?\s*(?:mg|mcg|gm|ml|iu)\b/i.test(labelWithForm) &&
      !/^\s*[/+&-]/.test(item.slice(match[0].length))) {
    return { ...flags, kind: 'medical_bill', label, medicalTerm: label, value: match[2], unit: match[3] + (match[4] || '') };
  }
  if (fromItemColumn) {
    // Preserve name-only invoice entries, including codes such as Q10 or BRAND-24.
    const printedName = match ? label : item.trim();
    return { ...flags, kind: 'medical_bill', label: printedName, medicalTerm: label };
  }
  return unparsed;
}

function parseRowSemantics(
  columns: string[],
  rawText: string
): {
  kind: 'lab' | 'prescription' | 'medical_bill' | 'header' | 'generic';
  label: string;
  value?: string;
  unit?: string;
  range?: string;
  hasUnclearRange?: boolean;
  medicalTerm?: string;
  hasBrokenDecimal: boolean;
  hasMissingLabel: boolean;
  hasMissingResultWithUnitOrRange: boolean;
} {
  const joined = rawText.replace(/\s+/g, ' ').trim();

  // Check broken decimals anywhere in tokens (e.g. "10." or ".8" or "10.?")
  const words = joined.split(/\s+/);
  const hasBrokenDecimal = words.some((w) => BROKEN_DECIMAL_REGEX.test(w));

  if (
    HEADER_LINE_REGEX.test(joined) &&
    !/\d/.test(joined) &&
    !PRESCRIPTION_CUE_REGEX.test(joined)
  ) {
    return {
      kind: 'header',
      label: joined,
      hasBrokenDecimal: false,
      hasMissingLabel: false,
      hasMissingResultWithUnitOrRange: false,
    };
  }

  if (PRESCRIPTION_CUE_REGEX.test(joined.replace(/\b(?:mg|g|mmol)\s*\/\s*d?l\b/gi, '')) &&
    !RANGE_TOKEN_REGEX.test(columns[columns.length - 1] || '')) {
    const medMatch = joined.match(
      /^(?:Tab\.?|Tablet|Cap\.?|Capsule|Syp\.?|Syrup|Inj\.?)?\s*([A-Za-z][A-Za-z0-9-]{2,})/i
    );
    return {
      kind: 'prescription',
      label: joined,
      medicalTerm: medMatch ? medMatch[1] : joined.split(/\s+/)[0],
      hasBrokenDecimal,
      hasMissingLabel: false,
      hasMissingResultWithUnitOrRange: false,
    };
  }

  // Attempt structured Lab Report extraction: [Test Name] [Result] [Unit] [Reference Range]
  // Works both on multi-column arrays and single-string lines like "Hemoglobin 10.8 g/dL 12.0 - 15.5"
  const fullLabRegex =
    /^([A-Za-z][A-Za-z0-9\s(),/-]*?)\s+(\d+(?:\.\d+)?|\d+\.|\.\d+)\s*([A-Za-z%/µ^0-9]+)?(?:\s+(\d+(?:\.\d+)?\s*(?:-|–|to)\s*\d+(?:\.\d+)?|[<>]=?\s*\d+(?:\.\d+)?))?$/i;

  const normalizedForLab = columns.join(' ');
  const m = normalizedForLab.match(fullLabRegex);
  if (m) {
    const candidateLabel = m[1].trim();
    const candidateValue = m[2].trim();
    const candidateUnit = (m[3] || '').trim();
    const candidateRange = (m[4] || '').trim();

    if ((!candidateUnit || KNOWN_UNITS_REGEX.test(candidateUnit)) && (candidateUnit || candidateRange || columns.length >= 2)) {
      return {
        kind: 'lab',
        label: candidateLabel,
        value: candidateValue,
        unit: candidateUnit || undefined,
        range: candidateRange || undefined,
        medicalTerm: candidateLabel,
        hasBrokenDecimal: hasBrokenDecimal || BROKEN_DECIMAL_REGEX.test(candidateValue) || SUSPECT_LEADING_ZERO.test(candidateValue),
        hasMissingLabel: false,
        hasMissingResultWithUnitOrRange: false,
      };
    }
  }

  // Check if value + unit/range exist WITHOUT a test label (orphan number on left-cropped scan)
  const orphanRegex =
    /^(\d+(?:\.\d+)?)\s*(g\/dL|mg\/dL|mmol\/L|mEq\/L|IU\/L|U\/L|ng\/mL|%|µIU\/mL|uIU\/mL)(?:\s+(\d+(?:\.\d+)?\s*(?:-|–|to)\s*\d+(?:\.\d+)?))?$/i;
  const orphanMatch = normalizedForLab.match(orphanRegex);
  if (orphanMatch) {
    return {
      kind: 'lab',
      label: '',
      value: `${orphanMatch[1]} ${orphanMatch[2]}`.trim(),
      unit: orphanMatch[2],
      range: orphanMatch[3],
      hasBrokenDecimal,
      hasMissingLabel: true,
      hasMissingResultWithUnitOrRange: false,
    };
  }

  // Check if test label + unit/range exist, but glare completely washed out the middle result number!
  // e.g. "Hemoglobin   g/dL   12.0 - 15.5"
  const missingResultRegex =
    /^([A-Za-z][A-Za-z\s(),/-]{2,}?)\s+(g\/dL|mg\/dL|mmol\/L|mEq\/L|IU\/L|U\/L|ng\/mL|%|µIU\/mL|uIU\/mL)\s+(\d+(?:\.\d+)?\s*(?:-|–|to)\s*\d+(?:\.\d+)?)$/i;
  const missingMatch = normalizedForLab.match(missingResultRegex);
  if (missingMatch) {
    return {
      kind: 'lab',
      label: missingMatch[1].trim(),
      unit: missingMatch[2].trim(),
      range: missingMatch[3].trim(),
      medicalTerm: missingMatch[1].trim(),
      hasBrokenDecimal: false,
      hasMissingLabel: false,
      hasMissingResultWithUnitOrRange: true,
    };
  }

  // Multi-column fallback inspection
  let foundUnit: string | undefined;
  let foundRange: string | undefined;
  let foundVal: string | undefined;
  const labelParts: string[] = [];

  for (const col of columns) {
    if (!foundRange && RANGE_TOKEN_REGEX.test(col)) {
      foundRange = col;
    } else if (!foundUnit && KNOWN_UNITS_REGEX.test(col)) {
      foundUnit = col;
    } else if (!foundVal && /^(\d+(?:\.\d+)?|\d+\.|\.\d+)$/.test(col)) {
      foundVal = col;
    } else if (!foundVal && /[A-Za-z]/.test(col) && !/^\([^)]*\)$/.test(col)) {
      labelParts.push(col);
    } else if (col !== '-' && col !== '\u2014') {
      return { kind: 'lab', label: labelParts.join(' '), hasBrokenDecimal, hasMissingLabel: !labelParts.length, hasMissingResultWithUnitOrRange: true };
    }
  }

  if (foundVal && labelParts.length === 0 && (foundUnit || foundRange)) {
    return {
      kind: 'lab',
      label: '',
      value: foundUnit ? `${foundVal} ${foundUnit}` : foundVal,
      unit: foundUnit,
      range: foundRange,
      hasBrokenDecimal,
      hasMissingLabel: true,
      hasMissingResultWithUnitOrRange: false,
    };
  }

  if (!foundVal && labelParts.length > 0 && (foundUnit || foundRange)) {
    return {
      kind: 'lab',
      label: labelParts.join(' '),
      unit: foundUnit,
      range: foundRange,
      medicalTerm: labelParts.join(' '),
      hasBrokenDecimal,
      hasMissingLabel: false,
      hasMissingResultWithUnitOrRange: true,
    };
  }

  if (foundVal && labelParts.length > 0) {
    const lbl = labelParts.join(' ');
    return {
      kind: 'lab',
      label: lbl,
      value: foundVal,
      unit: foundUnit,
      range: foundRange,
      medicalTerm: lbl,
      hasBrokenDecimal: hasBrokenDecimal || BROKEN_DECIMAL_REGEX.test(foundVal) || SUSPECT_LEADING_ZERO.test(foundVal),
      hasMissingLabel: false,
      hasMissingResultWithUnitOrRange: false,
    };
  }

  return {
    kind: 'generic',
    label: joined,
    medicalTerm: joined.split(/\s+/).slice(0, 3).join(' '),
    hasBrokenDecimal,
    hasMissingLabel: false,
    hasMissingResultWithUnitOrRange: false,
  };
}

/**
 * Resolves which row(s) match the user's horizontal guide, or identifies glare,
 * obscured decimals, unmatched labels, or unreadable handwriting.
 */
export function resolveIntendedRow(
  capture: NativeOcrCaptureResult,
  guideNormalizedY: number,
  documentKind?: 'lab' | 'prescription' | 'medical_bill'
): ScanResolution {
  const allRows = reconstructRowsFromCapture(capture, documentKind);
  const contentRows = allRows.filter((r) => r.kind !== 'header');

  // Detect unreadable handwriting: ink strokes are clearly visible inside the guide band,
  // yet printed Latin OCR produced either zero usable lines or very low confidence gibberish.
  const lowConfHandwriting =
    allRows.length > 0 &&
    allRows.every(
      (r) =>
        r.minConfidence < 0.42 ||
        (r.rawText.replace(/[^A-Za-z0-9]/g, '').length <= 3 && capture.guideInkStrokeRatio >= 0.045)
    );

  if ((allRows.length === 0 && capture.guideInkStrokeRatio >= 0.045) || lowConfHandwriting) {
    return { status: 'unreadable_handwriting', allRows };
  }

  const candidatePool = documentKind
    ? contentRows.filter((row) => row.kind === documentKind)
    : contentRows.length > 0 ? contentRows : allRows;
  if (candidatePool.length === 0) {
    return { status: 'no_clear_line', allRows };
  }

  // Band around the horizontal guide (e.g. +/- 0.055 normalized viewport height)
  const guideHalfBand = 0.055;
  const bandMinY = guideNormalizedY - guideHalfBand;
  const bandMaxY = guideNormalizedY + guideHalfBand;

  const overlapping = candidatePool.filter(
    (r) => r.rect.bottom >= bandMinY && r.rect.top <= bandMaxY
  );

  let matched: ReconstructedRow[];
  if (overlapping.length >= 2) {
    overlapping.sort(
      (a, b) => Math.abs(a.rect.centerY - guideNormalizedY) - Math.abs(b.rect.centerY - guideNormalizedY)
    );
    matched = overlapping.slice(0, 2).sort((a, b) => a.rect.centerY - b.rect.centerY);
  } else if (overlapping.length === 1) {
    // Also check if an adjacent row is almost equidistant to the guide line (straddling two rows)
    const primary = overlapping[0];
    const primaryDist = Math.abs(primary.rect.centerY - guideNormalizedY);
    const runnerUp = candidatePool
      .filter((r) => r.id !== primary.id)
      .sort(
        (a, b) =>
          Math.abs(a.rect.centerY - guideNormalizedY) - Math.abs(b.rect.centerY - guideNormalizedY)
      )[0];

    if (
      runnerUp &&
      Math.abs(runnerUp.rect.centerY - guideNormalizedY) <= 0.075 &&
      Math.abs(Math.abs(runnerUp.rect.centerY - guideNormalizedY) - primaryDist) <= 0.025
    ) {
      matched = [primary, runnerUp].sort((a, b) => a.rect.centerY - b.rect.centerY);
    } else {
      matched = [primary];
    }
  } else {
    // Pick nearest row if reasonably close to guide (<= 0.14 viewport height)
    const sortedByDist = [...candidatePool].sort(
      (a, b) => Math.abs(a.rect.centerY - guideNormalizedY) - Math.abs(b.rect.centerY - guideNormalizedY)
    );
    const closest = sortedByDist[0];
    if (Math.abs(closest.rect.centerY - guideNormalizedY) > 0.16) {
      return { status: 'no_clear_line', allRows };
    }
    const second = sortedByDist[1];
    if (
      second &&
      Math.abs(
        Math.abs(second.rect.centerY - guideNormalizedY) -
          Math.abs(closest.rect.centerY - guideNormalizedY)
      ) <= 0.02
    ) {
      matched = [closest, second].sort((a, b) => a.rect.centerY - b.rect.centerY);
    } else {
      matched = [closest];
    }
  }

  // If two rows match, ask "Upper or lower?" BEFORE attempting to read either one!
  if (matched.length === 2) {
    return {
      status: 'ambiguous_two_rows',
      upperRow: matched[0],
      lowerRow: matched[1],
      allRows,
    };
  }

  return validateSingleSelectedRow(matched[0], capture.guideGlareRatio, allRows);
}

export function validateSingleSelectedRow(
  row: ReconstructedRow,
  guideGlareRatio: number,
  allRows: ReconstructedRow[]
): ScanResolution {
  if (row.kind === 'prescription' && !isReadablePrescription(row)) {
    return { status: 'unreadable_handwriting', allRows };
  }
  if (row.hasMissingLabel && row.value) {
    return {
      status: 'unmatched_value',
      orphanValue: row.value,
      suspectRow: row,
      allRows,
    };
  }

  if (row.hasBrokenDecimal) {
    return {
      status: 'unclear_glare_or_decimal',
      reason: 'glare_decimal',
      affectedLabel: row.label,
      suspectRow: row,
      allRows,
    };
  }

  if (row.hasMissingResultWithUnitOrRange) {
    return {
      status: 'unclear_glare_or_decimal',
      reason: 'missing_value',
      affectedLabel: row.label,
      suspectRow: row,
      allRows,
    };
  }

  if (guideGlareRatio >= 0.22 && row.minConfidence < 0.65) {
    return {
      status: 'unclear_glare_or_decimal',
      reason: 'glare_decimal',
      affectedLabel: row.label,
      suspectRow: row,
      allRows,
    };
  }

  return {
    status: 'matched_single',
    row,
    allRows,
  };
}

function isReadablePrescription(row: ReconstructedRow): boolean {
  const text = row.rawText;
  const hasStrength = /\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu)\b/i.test(text);
  const hasDose = /\b\d+(?:\.\d+)?\s*(?:tablets?|capsules?|drops?|ml|units?)\b/i.test(
    text.replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu)\b/i, '')
  );
  const hasTiming = /\b(?:once|twice|thrice)\s+(?:a day|daily)\b|\b(?:every|in the)\s+(?:morning|evening|night)\b/i.test(text);
  return Boolean(row.medicalTerm && hasStrength && hasDose && hasTiming &&
    row.minConfidence >= 0.65 && !/[?*�]/.test(text) && !row.hasBrokenDecimal &&
    row.rect.left > 0.01 && row.rect.right < 0.99);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
