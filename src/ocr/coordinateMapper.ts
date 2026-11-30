import type { NativeBox } from '../plugins/swasthyaOcr';

export interface NormalizedRect {
  /** Normalized 0..1 coordinates within the visible cropped viewport / frozen frame */
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  centerY: number;
}

export interface CameraTransformParams {
  /** Raw sensor buffer width before rotation (or upright bitmap width if already rotated) */
  rawWidth: number;
  /** Raw sensor buffer height before rotation (or upright bitmap height if already rotated) */
  rawHeight: number;
  /** Camera sensor rotation degrees (0, 90, 180, 270). Set to 0 if ML Kit ran on already-upright bitmap. */
  rotationDegrees: number;
  /** Visible preview viewport width in px */
  viewportWidth: number;
  /** Visible preview viewport height in px */
  viewportHeight: number;
  /** Whether ML Kit coordinates are already in rotated upright space (InputImage.fromMediaImage returns upright coords) */
  coordsAlreadyRotated?: boolean;
}

/**
 * Maps an OCR bounding box through camera rotation, uniform center-crop scaling (PreviewView FILL_CENTER),
 * and viewport clipping into normalized [0..1] viewport coordinates.
 */
export function mapOcrBoxThroughCameraTransform(
  box: NativeBox,
  params: CameraTransformParams
): NormalizedRect {
  const rot = ((params.rotationDegrees % 360) + 360) % 360;
  const isQuarterTurn = rot === 90 || rot === 270;

  const uprightWidth = isQuarterTurn ? params.rawHeight : params.rawWidth;
  const uprightHeight = isQuarterTurn ? params.rawWidth : params.rawHeight;

  let uLeft = box.left;
  let uTop = box.top;
  let uRight = box.right;
  let uBottom = box.bottom;

  if (!params.coordsAlreadyRotated && rot !== 0) {
    const corners = [
      { x: box.left, y: box.top },
      { x: box.right, y: box.top },
      { x: box.right, y: box.bottom },
      { x: box.left, y: box.bottom },
    ].map((pt) => {
      if (rot === 90) {
        return { x: params.rawHeight - pt.y, y: pt.x };
      }
      if (rot === 180) {
        return { x: params.rawWidth - pt.x, y: params.rawHeight - pt.y };
      }
      // 270
      return { x: pt.y, y: params.rawWidth - pt.x };
    });

    uLeft = Math.min(...corners.map((c) => c.x));
    uRight = Math.max(...corners.map((c) => c.x));
    uTop = Math.min(...corners.map((c) => c.y));
    uBottom = Math.max(...corners.map((c) => c.y));
  }

  const vw = Math.max(1, params.viewportWidth);
  const vh = Math.max(1, params.viewportHeight);
  const uw = Math.max(1, uprightWidth);
  const uh = Math.max(1, uprightHeight);

  // FILL_CENTER (center-crop) scale factor:
  const scale = Math.max(vw / uw, vh / uh);
  const scaledW = uw * scale;
  const scaledH = uh * scale;
  const cropOffsetX = (scaledW - vw) / 2;
  const cropOffsetY = (scaledH - vh) / 2;

  const vLeft = (uLeft * scale - cropOffsetX) / vw;
  const vRight = (uRight * scale - cropOffsetX) / vw;
  const vTop = (uTop * scale - cropOffsetY) / vh;
  const vBottom = (uBottom * scale - cropOffsetY) / vh;

  const left = clamp01(vLeft);
  const right = clamp01(Math.max(vLeft, vRight));
  const top = clamp01(vTop);
  const bottom = clamp01(Math.max(vTop, vBottom));

  return {
    left,
    top,
    right,
    bottom,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
    centerY: (top + bottom) / 2,
  };
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}
