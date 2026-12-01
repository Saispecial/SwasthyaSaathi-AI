import { expect, it } from 'vitest';
import type { NativeOcrCaptureResult, NativeOcrLine } from '../plugins/swasthyaOcr';
import { readGalleryDocument } from '../ocr/galleryDocument';

function line(text: string, left: number, top: number, width = 90, confidence = 0.96): NativeOcrLine {
  return { text, confidence, angle: 0, box: { left, top, right: left + width, bottom: top + 10 }, elements: [] };
}

function rowLine(parts: NativeOcrLine[]): NativeOcrLine {
  return {
    ...parts[0],
    text: parts.map(({ text }) => text).join(' '),
    box: { ...parts[0].box, right: parts.at(-1)!.box.right },
    elements: parts.map(({ text, box, confidence }) => ({ text, box, confidence })),
  };
}

function capture(lines: NativeOcrLine[]): NativeOcrCaptureResult {
  return {
    frozenFrameDataUrl: '', imageWidth: 1000, imageHeight: 1200, rotationDegrees: 0,
    viewportWidth: 1000, viewportHeight: 1200, guideGlareRatio: 0, guideInkStrokeRatio: 0, lines,
  };
}

it('reads wrapped test labels and keeps unlabeled range bounds in the printed column', () => {
  const page = capture([
    rowLine([line('TEST NAME', 90, 110, 100), line('RESULT VALUE', 440, 110, 110), line('DEFAULT VALUE', 700, 110, 130)]),
    line('RANDOM BLOOD', 90, 140, 150),
    rowLine([line('GLUCOSE', 90, 152), line('115', 440, 152, 27), line('60.00', 700, 152, 39), line('170.00', 760, 152, 42)]),
    rowLine([line('ALBUMIN', 90, 175), line('4.70', 440, 175, 32), line('3.50 - 5.00', 700, 175, 91)]),
    rowLine([line('BILIRUBIN', 90, 195), line('04', 440, 195, 22), line('0.20 - 0.80', 700, 195)]),
    rowLine([line('CREATININE', 90, 215), line('0.2 - 0.8', 700, 215)]),
    rowLine([line('PROTEIN', 90, 235), line('7.6', 440, 235, 30), line('6.? - 8.0', 700, 235, 90, 0.40)]),
  ]);

  const { readable, uncertain } = readGalleryDocument(page, 'lab');
  expect(readable).toHaveLength(3);
  expect(readable[0]).toMatchObject({ label: 'RANDOM BLOOD GLUCOSE', value: '115', range: '60.00 170.00' });
  expect(readable[1]).toMatchObject({ label: 'ALBUMIN', value: '4.70', range: '3.50 - 5.00' });
  expect(readable[2]).toMatchObject({ label: 'PROTEIN', value: '7.6', hasUnclearRange: true });
  expect(readable[2].range).toBeUndefined();
  expect(uncertain[0]).toMatchObject({ label: 'BILIRUBIN', hasBrokenDecimal: true });
  expect(uncertain[1]).toMatchObject({ label: 'CREATININE', hasMissingResultWithUnitOrRange: true });
});

it('withholds an ambiguous numeric field when the scan has no readable headings', () => {
  const page = capture([line('GLUCOSE', 90, 152), line('115', 440, 152), line('60.00 170.00', 700, 152)]);
  const { readable, uncertain } = readGalleryDocument(page, 'lab');
  expect(readable).toHaveLength(0);
  expect(uncertain[0].label).toBe('GLUCOSE');
});

it('still reads medicine strengths when word positions split invoice cells', () => {
  const page = capture([rowLine([
    line('Metformin', 90, 152), line('500 mg', 350, 152), line('10 tablets', 550, 152), line('45.00', 740, 152),
  ])]);
  const { readable } = readGalleryDocument(page, 'medical_bill');
  expect(readable[0]).toMatchObject({ label: 'Metformin', value: '500', unit: 'mg' });
});



it('extracts hospital issue rows by item column without treating other columns as strength', () => {
  const issueRow = (item: string, top: number) => rowLine([
    line(item, 75, top, 190),
    line('AB230', 300, top, 55),
    line('31/08/2028', 430, top, 86),
    line('10.000', 595, top, 72, 0.25),
    line('139.90', 740, top, 65),
  ]);
  const page = capture([
    line('PATIENT INFORMATION', 75, 72, 220),
    rowLine([line('Item Name', 75, 110, 88), line('Batch No', 300, 110, 80), line('Exp Date', 430, 110, 82)]),
    issueRow('FICTICARE Q10', 132),
    issueRow('NOVA-24 TAB', 146),
    issueRow('CLEARDOSE 1.5 GM INJ', 160),
    issueRow('TAB FICTIVEX -500 MG', 174),
    issueRow('SALINE 100 ML', 188),
    issueRow('FICTIBLEND 20 MG + 5 MG', 202),
    issueRow('FICTIONAL 1. 5 MG', 216),
    line('Net Amount', 75, 240, 100),
    issueRow('SHOULD NOT APPEAR', 256),
  ]);
  const { readable } = readGalleryDocument(page, 'medical_bill');
  expect(readable.map(({ medicalTerm, value, unit }) => [medicalTerm, value, unit])).toEqual([
    ['FICTICARE Q10', undefined, undefined],
    ['NOVA-24', undefined, undefined],
    ['CLEARDOSE', '1.5', 'GM'],
    ['FICTIVEX', '500', 'MG'],
    ['SALINE', '100', 'ML'],
    ['FICTIBLEND', undefined, undefined],
    ['FICTIONAL', undefined, undefined],
  ]);
  expect(readable[0].rawText).toBe('FICTICARE Q10');
});
