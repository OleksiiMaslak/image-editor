import { NEUTRAL_ADJUSTMENTS, type Adjustments, type FilterName } from '../types/operations'

export function isNeutralAdjustments(adjust: Adjustments): boolean {
  return (
    adjust.brightness === NEUTRAL_ADJUSTMENTS.brightness &&
    adjust.contrast === NEUTRAL_ADJUSTMENTS.contrast &&
    adjust.saturation === NEUTRAL_ADJUSTMENTS.saturation
  )
}

/**
 * Builds a CSS/canvas filter string for the given operations; 'none' when neutral.
 *
 * The exact same string drives the live preview (CSS `filter` on the preview
 * element, GPU-composited) and the export (`CanvasRenderingContext2D.filter`),
 * so preview and output match by construction.
 */
export function buildFilterString(adjust: Adjustments, filter: FilterName): string {
  const parts: string[] = []
  if (adjust.brightness !== 100) parts.push(`brightness(${adjust.brightness}%)`)
  if (adjust.contrast !== 100) parts.push(`contrast(${adjust.contrast}%)`)
  if (adjust.saturation !== 100) parts.push(`saturate(${adjust.saturation}%)`)
  if (filter === 'greyscale') parts.push('grayscale(1)')
  else if (filter === 'sepia') parts.push('sepia(1)')
  return parts.length > 0 ? parts.join(' ') : 'none'
}

// ---------------------------------------------------------------------------
// Pixel fallback for browsers whose 2D context has no `filter` support
// (Safari before 18). Implements the same math the CSS Filter Effects spec
// defines for the shorthand functions: non-premultiplied sRGB values,
// clamped to range after each stage, alpha untouched.
// ---------------------------------------------------------------------------

/** 3×3 RGB matrix, row-major. */
type ColorMatrix = readonly [
  number, number, number,
  number, number, number,
  number, number, number,
]

/** feColorMatrix type="saturate" (Filter Effects: saturate()). */
function saturateMatrix(s: number): ColorMatrix {
  return [
    0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
  ]
}

/** Filter Effects grayscale(1). */
const GREYSCALE_MATRIX: ColorMatrix = [
  0.2126, 0.7152, 0.0722,
  0.2126, 0.7152, 0.0722,
  0.2126, 0.7152, 0.0722,
]

/** Filter Effects sepia(1). */
const SEPIA_MATRIX: ColorMatrix = [
  0.393, 0.769, 0.189,
  0.349, 0.686, 0.168,
  0.272, 0.534, 0.131,
]

function clamp255(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value
}

/** Brightness → contrast as a single per-channel lookup table. */
function buildBrightnessContrastLut(brightness: number, contrast: number): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256)
  for (let i = 0; i < 256; i++) {
    const afterBrightness = clamp255(i * brightness)
    lut[i] = (afterBrightness - 127.5) * contrast + 127.5 // assignment clamps + rounds
  }
  return lut
}

/**
 * Applies the same operations as {@link buildFilterString} with plain pixel
 * math, in place. Export-only fallback path — the normal path is ctx.filter.
 */
export function applyAdjustmentsToPixels(
  pixels: Uint8ClampedArray,
  adjust: Adjustments,
  filter: FilterName,
): void {
  const stages: ColorMatrix[] = []
  if (adjust.saturation !== 100) stages.push(saturateMatrix(adjust.saturation / 100))
  if (filter === 'greyscale') stages.push(GREYSCALE_MATRIX)
  else if (filter === 'sepia') stages.push(SEPIA_MATRIX)

  const needsLut = adjust.brightness !== 100 || adjust.contrast !== 100
  const lut = needsLut ? buildBrightnessContrastLut(adjust.brightness / 100, adjust.contrast / 100) : null

  if (!lut && stages.length === 0) return

  for (let i = 0; i < pixels.length; i += 4) {
    let r = pixels[i]
    let g = pixels[i + 1]
    let b = pixels[i + 2]
    if (lut) {
      r = lut[r]
      g = lut[g]
      b = lut[b]
    }
    for (const m of stages) {
      const nr = m[0] * r + m[1] * g + m[2] * b
      const ng = m[3] * r + m[4] * g + m[5] * b
      const nb = m[6] * r + m[7] * g + m[8] * b
      r = clamp255(nr)
      g = clamp255(ng)
      b = clamp255(nb)
    }
    pixels[i] = r
    pixels[i + 1] = g
    pixels[i + 2] = b
  }
}
