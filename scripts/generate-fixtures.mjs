import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.join(process.cwd(), 'test-fixtures');
fs.mkdirSync(outDir, { recursive: true });

// 1. Printable SVG + HTML sheets for human / physical phone camera scanning
const twoRowLabSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1440" viewBox="0 0 1080 1440">
  <rect width="1080" height="1440" fill="#FCFCF9"/>
  <rect x="60" y="70" width="960" height="8" fill="#0F4C5C"/>
  <text x="70" y="140" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="bold" fill="#111827">JANANI DIAGNOSTIC LABORATORY (FICTIONAL)</text>
  <text x="70" y="195" font-family="Arial, Helvetica, sans-serif" font-size="24" fill="#374151">Patient: Aarav Sharma (Demo)    Age/Sex: 58/M    Date: 30-Nov-2026</text>
  <line x1="70" y1="240" x2="1010" y2="240" stroke="#9CA3AF" stroke-width="2"/>
  <text x="75" y="300" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="bold" fill="#1F2937">TEST NAME</text>
  <text x="520" y="300" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="bold" fill="#1F2937">RESULT</text>
  <text x="690" y="300" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="bold" fill="#1F2937">UNIT</text>
  <text x="820" y="300" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="bold" fill="#1F2937">REFERENCE RANGE</text>
  <line x1="70" y1="325" x2="1010" y2="325" stroke="#9CA3AF" stroke-width="2"/>

  <!-- Row 1 -->
  <text x="75" y="620" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">Hemoglobin</text>
  <text x="520" y="620" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">10.8</text>
  <text x="690" y="620" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">g/dL</text>
  <text x="820" y="620" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">12.0 - 15.5</text>

  <!-- Row 2 -->
  <text x="75" y="720" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">Fasting Blood Glucose</text>
  <text x="520" y="720" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">126</text>
  <text x="690" y="720" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">mg/dL</text>
  <text x="820" y="720" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">70 - 100</text>
</svg>`;

const prescriptionSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1440" viewBox="0 0 1080 1440">
  <rect width="1080" height="1440" fill="#FCFCF9"/>
  <rect x="60" y="70" width="960" height="8" fill="#0F4C5C"/>
  <text x="70" y="140" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="bold" fill="#111827">SEVA COMMUNITY CLINIC — PRESCRIPTION (FICTIONAL)</text>
  <text x="70" y="195" font-family="Arial, Helvetica, sans-serif" font-size="24" fill="#374151">Dr. Meera Kulkarni, MBBS (Reg. 00000-DEMO)    Date: 30-Nov-2026</text>
  <line x1="70" y1="240" x2="1010" y2="240" stroke="#9CA3AF" stroke-width="2"/>
  <text x="75" y="645" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#000000">Tab. Metformin 500 mg   1 tablet twice daily after food   30 days</text>
  <text x="75" y="760" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#000000">Tab. Amlodipine 5 mg   1 tablet once daily in the morning   30 days</text>
</svg>`;

const obscuredDecimalLabSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1440" viewBox="0 0 1080 1440">
  <rect width="1080" height="1440" fill="#FCFCF9"/>
  <rect x="60" y="70" width="960" height="8" fill="#0F4C5C"/>
  <text x="70" y="140" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="bold" fill="#111827">JANANI DIAGNOSTIC LABORATORY (GLARE TEST)</text>
  <line x1="70" y1="325" x2="1010" y2="325" stroke="#9CA3AF" stroke-width="2"/>
  <text x="75" y="620" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">Hemoglobin</text>
  <text x="520" y="620" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">10.</text>
  <circle cx="595" cy="608" r="38" fill="#FFFFFF"/>
  <text x="690" y="620" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">g/dL</text>
  <text x="820" y="620" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">12.0 - 15.5</text>
</svg>`;

fs.writeFileSync(path.join(outDir, 'two-row-lab-report.svg'), twoRowLabSvg, 'utf8');
fs.writeFileSync(path.join(outDir, 'fictional-prescription.svg'), prescriptionSvg, 'utf8');
fs.writeFileSync(path.join(outDir, 'obscured-decimal-lab-report.svg'), obscuredDecimalLabSvg, 'utf8');

// 2. Also render clean 8x12 bitmap-font PNG posters so Android Emulator virtual camera scene can mount PNG directly!
const FONT_5X7 = {
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  B: ['11110','10001','10001','11110','10001','10001','11110'],
  C: ['01110','10001','10000','10000','10000','10001','01110'],
  D: ['11100','10010','10001','10001','10001','10010','11100'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  F: ['11111','10000','10000','11110','10000','10000','10000'],
  G: ['01110','10001','10000','10111','10001','10001','01111'],
  H: ['10001','10001','10001','11111','10001','10001','10001'],
  I: ['01110','00100','00100','00100','00100','00100','01110'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  M: ['10001','11011','10101','10101','10001','10001','10001'],
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  S: ['01111','10000','10000','01110','00001','00001','11110'],
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  U: ['10001','10001','10001','10001','10001','10001','01110'],
  W: ['10001','10001','10001','10101','10101','11011','10001'],
  Y: ['10001','10001','01010','00100','00100','00100','00100'],
  a: ['00000','00000','01110','00001','01111','10001','01111'],
  b: ['10000','10000','11110','10001','10001','10001','11110'],
  c: ['00000','00000','01110','10000','10000','10001','01110'],
  d: ['00001','00001','01111','10001','10001','10001','01111'],
  e: ['00000','00000','01110','10001','11111','10000','01110'],
  f: ['00110','01001','01000','11100','01000','01000','01000'],
  g: ['00000','01111','10001','10001','01111','00001','01110'],
  i: ['00100','00000','01100','00100','00100','00100','01110'],
  l: ['01100','00100','00100','00100','00100','00100','01110'],
  m: ['00000','00000','11010','10101','10101','10001','10001'],
  n: ['00000','00000','11110','10001','10001','10001','10001'],
  o: ['00000','00000','01110','10001','10001','10001','01110'],
  p: ['00000','00000','11110','10001','11110','10000','10000'],
  r: ['00000','00000','10110','11001','10000','10000','10000'],
  s: ['00000','00000','01111','10000','01110','00001','11110'],
  t: ['01000','01000','11100','01000','01000','01001','00110'],
  u: ['00000','00000','10001','10001','10001','10011','01101'],
  w: ['00000','00000','10001','10101','10101','10101','01010'],
  y: ['00000','00000','10001','10001','01111','00001','01110'],
  '0': ['01110','10011','10101','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00110','01000','10000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['00110','01000','10000','11110','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '.': ['00000','00000','00000','00000','00000','01100','01100'],
  '-': ['00000','00000','00000','11111','00000','00000','00000'],
  '/': ['00001','00010','00100','00100','01000','10000','00000'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000'],
};

function createPngBuffer(width, height, linesSpec) {
  const rgba = Buffer.alloc(width * height * 4, 252);
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;

  function drawText(str, startX, startY, scale) {
    let cx = startX;
    for (const ch of str) {
      const glyph = FONT_5X7[ch] || FONT_5X7[ch.toUpperCase()] || FONT_5X7[' '];
      for (let gy = 0; gy < 7; gy++) {
        for (let gx = 0; gx < 5; gx++) {
          if (glyph[gy][gx] === '1') {
            for (let sy = 0; sy < scale; sy++) {
              for (let sx = 0; sx < scale; sx++) {
                const px = cx + gx * scale + sx;
                const py = startY + gy * scale + sy;
                if (px >= 0 && px < width && py >= 0 && py < height) {
                  const off = (py * width + px) * 4;
                  rgba[off] = 15;
                  rgba[off + 1] = 23;
                  rgba[off + 2] = 42;
                  rgba[off + 3] = 255;
                }
              }
            }
          }
        }
      }
      cx += 6 * scale;
    }
  }

  for (const item of linesSpec) {
    drawText(item.text, item.x, item.y, item.scale || 4);
  }

  // Encode raw PNG (IHDR + IDAT + IEND)
  const rawScanlines = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    rawScanlines[y * (width * 4 + 1)] = 0;
    rgba.copy(rawScanlines, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = zlib.deflateSync(rawScanlines);

  function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function chunk(typeStr, data) {
    const typeBuf = Buffer.from(typeStr, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.writeFileSync(
  path.join(outDir, 'two-row-lab-report.png'),
  createPngBuffer(1080, 900, [
    { text: 'TEST NAME          RESULT   UNIT    RANGE', x: 50, y: 180, scale: 3 },
    { text: 'Hemoglobin         10.8     g/dL    12.0 - 15.5', x: 50, y: 380, scale: 3 },
    { text: 'Fasting Glucose    126      mg/dL   70 - 100', x: 50, y: 460, scale: 3 },
  ])
);

fs.writeFileSync(
  path.join(outDir, 'fictional-prescription.png'),
  createPngBuffer(1080, 900, [
    { text: 'SEVA CLINIC PRESCRIPTION DEMO', x: 50, y: 180, scale: 3 },
    { text: 'Tab. Metformin 500 mg twice daily after food', x: 50, y: 380, scale: 3 },
    { text: 'Tab. Amlodipine 5 mg once daily morning', x: 50, y: 460, scale: 3 },
  ])
);

const printSheetHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>SwasthyaSaathi AI — Printable Verification Fixtures</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 24px; color: #111827; }
    .sheet { page-break-after: always; border: 2px solid #0f4c5c; padding: 28px; margin-bottom: 32px; max-width: 820px; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 22px; }
    th, td { text-align: left; padding: 14px 10px; border-bottom: 1px solid #cbd5e1; }
    .rx-line { font-size: 22px; margin: 22px 0; }
  </style>
</head>
<body>
  <div class="sheet">
    <h2>JANANI DIAGNOSTIC LABORATORY (FICTIONAL TWO-ROW LAB REPORT)</h2>
    <p>Patient: Aarav Sharma (Demo) | Age/Sex: 58/M | Date: 30-Nov-2026</p>
    <table>
      <thead>
        <tr><th>TEST NAME</th><th>RESULT</th><th>UNIT</th><th>REFERENCE RANGE</th></tr>
      </thead>
      <tbody>
        <tr><td>Hemoglobin</td><td>10.8</td><td>g/dL</td><td>12.0 - 15.5</td></tr>
        <tr><td>Fasting Blood Glucose</td><td>126</td><td>mg/dL</td><td>70 - 100</td></tr>
      </tbody>
    </table>
  </div>
  <div class="sheet">
    <h2>SEVA COMMUNITY CLINIC — FICTIONAL PRESCRIPTION</h2>
    <p>Dr. Meera Kulkarni, MBBS (Reg. 00000-DEMO) | Date: 30-Nov-2026</p>
    <p class="rx-line">1. Tab. Metformin 500 mg &mdash; 1 tablet twice daily after food &mdash; 30 days</p>
    <p class="rx-line">2. Tab. Amlodipine 5 mg &mdash; 1 tablet once daily in the morning &mdash; 30 days</p>
  </div>
</body>
</html>`;

fs.writeFileSync(path.join(outDir, 'printable-test-sheets.html'), printSheetHtml, 'utf8');
console.log('Generated printable clinical test fixtures in test-fixtures/');
