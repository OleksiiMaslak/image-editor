import type { CropRect, EditOperations } from '../types/operations'
import { applyAdjustmentsToPixels, buildFilterString } from './filters'

export function fullImageRect(image: HTMLImageElement): CropRect {
  return { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight }
}

/**
 * Renders the original image through the operation pipeline
 * (crop → adjust → filter) at full natural resolution.
 * The source image is never modified — the result is a new canvas.
 */
export function renderToCanvas(image: HTMLImageElement, ops: EditOperations): HTMLCanvasElement {
  const crop = ops.crop ?? fullImageRect(image)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(crop.width))
  canvas.height = Math.max(1, Math.round(crop.height))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not supported in this browser.')

  const filter = buildFilterString(ops.adjust, ops.filter)
  const ctxSupportsFilter = typeof ctx.filter === 'string'
  if (ctxSupportsFilter) ctx.filter = filter
  ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height)

  if (!ctxSupportsFilter && filter !== 'none') {
    // Safari < 18: no ctx.filter — apply the same math per pixel instead.
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    applyAdjustmentsToPixels(imageData.data, ops.adjust, ops.filter)
    ctx.putImageData(imageData, 0, 0)
  }
  return canvas
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode the PNG.'))),
      'image/png',
    )
  })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // Give the browser time to start the download before releasing the URL.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function downloadJson(value: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
  downloadBlob(blob, filename)
}
