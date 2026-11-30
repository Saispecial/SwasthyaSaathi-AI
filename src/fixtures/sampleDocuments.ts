export type SampleFixtureId =
  | 'two_row_lab'
  | 'fictional_prescription'
  | 'obscured_decimal_lab'
  | 'unreadable_handwriting';

export interface SampleFixtureMeta {
  id: SampleFixtureId;
  title: string;
  subtitle: string;
  defaultGuideY: number;
}

export const SAMPLE_FIXTURES: SampleFixtureMeta[] = [
  {
    id: 'two_row_lab',
    title: 'Two-Row Lab Report (Printed)',
    subtitle: 'Hemoglobin 10.8 g/dL & Fasting Blood Glucose 126 mg/dL',
    defaultGuideY: 0.40,
  },
  {
    id: 'fictional_prescription',
    title: 'Fictional Prescription (Printed)',
    subtitle: 'Tab. Metformin 500 mg & Tab. Amlodipine 5 mg',
    defaultGuideY: 0.41,
  },
  {
    id: 'obscured_decimal_lab',
    title: 'Lab Report with Glare on Decimal',
    subtitle: 'Specular glare hides the decimal digit in Hemoglobin 10.8',
    defaultGuideY: 0.43,
  },
  {
    id: 'unreadable_handwriting',
    title: 'Unreadable Handwritten Slip',
    subtitle: 'Triggers printed-copy safety prompt',
    defaultGuideY: 0.48,
  },
];

/**
 * Renders a crisp synthetic clinical document onto an ephemeral in-memory HTMLCanvasElement
 * and returns base64 PNG data (never written to storage) so it can be scanned by the real
 * bundled on-device Google ML Kit Text Recognition v2 plugin on Android.
 */
export function renderSampleFixtureToPngDataUrl(fixtureId: SampleFixtureId): {
  dataUrl: string;
  base64Png: string;
  width: number;
  height: number;
} {
  const width = 1080;
  const height = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas unavailable');
  }

  // Crisp paper background
  ctx.fillStyle = '#fcfcf9';
  ctx.fillRect(0, 0, width, height);

  // Subtle top clinic banner
  ctx.fillStyle = '#0f4c5c';
  ctx.fillRect(60, 70, width - 120, 8);

  if (fixtureId === 'two_row_lab' || fixtureId === 'obscured_decimal_lab') {
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText('JANANI DIAGNOSTIC LABORATORY (FICTIONAL)', 70, 140);
    ctx.font = '24px Arial, sans-serif';
    ctx.fillStyle = '#374151';
    ctx.fillText('Patient: Aarav Sharma (Demo)    Age/Sex: 58/M    Date: 30-Nov-2026', 70, 195);

    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(70, 240);
    ctx.lineTo(width - 70, 240);
    ctx.stroke();

    // Table headers
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('TEST NAME', 75, 300);
    ctx.fillText('RESULT', 520, 300);
    ctx.fillText('UNIT', 690, 300);
    ctx.fillText('REFERENCE RANGE', 820, 300);

    ctx.beginPath();
    ctx.moveTo(70, 325);
    ctx.lineTo(width - 70, 325);
    ctx.stroke();

    // Row 1 (around Y = 615 -> normalized ~0.427)
    ctx.fillStyle = '#000000';
    ctx.font = '32px Arial, sans-serif';
    ctx.fillText('Hemoglobin', 75, 620);
    if (fixtureId === 'obscured_decimal_lab') {
      // Draw "10." clearly and cover the decimal digit ".8" with bright specular flash glare
      ctx.fillText('10.', 520, 620);
      const grad = ctx.createRadialGradient(598, 610, 8, 598, 610, 56);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.75, 'rgba(255,255,255,0.98)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(558, 565, 95, 85);
      ctx.fillStyle = '#000000';
    } else {
      ctx.fillText('10.8', 520, 620);
    }
    ctx.fillText('g/dL', 690, 620);
    ctx.fillText('12.0 - 15.5', 820, 620);

    // Row 2 (around Y = 720 -> normalized ~0.500; close enough that guide at 0.465 matches BOTH rows!)
    ctx.fillText('Fasting Blood Glucose', 75, 720);
    ctx.fillText('126', 520, 720);
    ctx.fillText('mg/dL', 690, 720);
    ctx.fillText('70 - 100', 820, 720);
  } else if (fixtureId === 'fictional_prescription') {
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText('SEVA COMMUNITY CLINIC — PRESCRIPTION (FICTIONAL)', 70, 140);
    ctx.font = '24px Arial, sans-serif';
    ctx.fillStyle = '#374151';
    ctx.fillText('Dr. Meera Kulkarni, MBBS (Reg. 00000-DEMO)    Date: 30-Nov-2026', 70, 195);

    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(70, 240);
    ctx.lineTo(width - 70, 240);
    ctx.stroke();

    ctx.fillStyle = '#000000';
    ctx.font = '30px Arial, sans-serif';
    // Line 1 (Y = 645 -> normalized ~0.448)
    ctx.fillText('Tab. Metformin 500 mg   1 tablet twice daily after food   30 days', 75, 645);
    // Line 2 (Y = 760 -> normalized ~0.528)
    ctx.fillText('Tab. Amlodipine 5 mg   1 tablet once daily in the morning   30 days', 75, 760);
  } else {
    // Unreadable cursive handwriting strokes in the guide band (Y ~ 640..730)
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let rowOffset = 0; rowOffset < 2; rowOffset++) {
      const baseY = 665 + rowOffset * 65;
      ctx.beginPath();
      let x = 110;
      ctx.moveTo(x, baseY);
      for (let step = 0; step < 34; step++) {
        const nx = x + 22;
        const amp = (step % 3 === 0 ? -26 : 18) + ((step * 7) % 11) - 5;
        ctx.quadraticCurveTo(x + 11, baseY + amp, nx, baseY + ((step % 2) * 8 - 4));
        x = nx;
      }
      ctx.stroke();
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  const base64Png = dataUrl.replace(/^data:image\/png;base64,/, '');
  return { dataUrl, base64Png, width, height };
}
