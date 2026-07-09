import { describe, it, expect } from 'vitest'
import { isNeutralAdjustments, buildFilterString, applyAdjustmentsToPixels } from './filters'
import { NEUTRAL_ADJUSTMENTS, type Adjustments } from '../types/operations'

function adj(partial: Partial<Adjustments> = {}): Adjustments {
  return { brightness: 100, contrast: 100, saturation: 100, ...partial }
}

describe('isNeutralAdjustments', () => {
  it('is true for NEUTRAL_ADJUSTMENTS', () => {
    expect(isNeutralAdjustments({ ...NEUTRAL_ADJUSTMENTS })).toBe(true)
  })

  it('is true for an equivalent 100/100/100 object', () => {
    expect(isNeutralAdjustments(adj())).toBe(true)
  })

  it('is false when brightness differs', () => {
    expect(isNeutralAdjustments(adj({ brightness: 110 }))).toBe(false)
  })

  it('is false when contrast differs', () => {
    expect(isNeutralAdjustments(adj({ contrast: 90 }))).toBe(false)
  })

  it('is false when saturation differs', () => {
    expect(isNeutralAdjustments(adj({ saturation: 50 }))).toBe(false)
  })
})

describe('buildFilterString', () => {
  it("returns 'none' when adjustments neutral and filter none", () => {
    expect(buildFilterString(adj(), 'none')).toBe('none')
  })

  it('emits a single brightness function', () => {
    expect(buildFilterString(adj({ brightness: 120 }), 'none')).toBe('brightness(120%)')
  })

  it('emits a single contrast function', () => {
    expect(buildFilterString(adj({ contrast: 80 }), 'none')).toBe('contrast(80%)')
  })

  it('emits a single saturate function (spelled saturate, not saturation)', () => {
    expect(buildFilterString(adj({ saturation: 150 }), 'none')).toBe('saturate(150%)')
  })

  it('emits combined adjustments in brightness, contrast, saturate order', () => {
    expect(buildFilterString(adj({ brightness: 110, contrast: 90, saturation: 130 }), 'none')).toBe(
      'brightness(110%) contrast(90%) saturate(130%)',
    )
  })

  it("returns 'grayscale(1)' for greyscale with neutral adjustments", () => {
    expect(buildFilterString(adj(), 'greyscale')).toBe('grayscale(1)')
  })

  it("returns 'sepia(1)' for sepia with neutral adjustments", () => {
    expect(buildFilterString(adj(), 'sepia')).toBe('sepia(1)')
  })

  it('appends the named filter after adjustments', () => {
    expect(buildFilterString(adj({ brightness: 110 }), 'sepia')).toBe('brightness(110%) sepia(1)')
  })

  it('combines all adjustments with a named filter', () => {
    expect(
      buildFilterString(adj({ brightness: 110, contrast: 90, saturation: 130 }), 'greyscale'),
    ).toBe('brightness(110%) contrast(90%) saturate(130%) grayscale(1)')
  })
})

describe('applyAdjustmentsToPixels', () => {
  it('is a no-op when neutral and filter none', () => {
    const pixels = new Uint8ClampedArray([10, 20, 30, 40, 200, 100, 50, 255])
    const copy = Uint8ClampedArray.from(pixels)
    applyAdjustmentsToPixels(pixels, adj(), 'none')
    expect(Array.from(pixels)).toEqual(Array.from(copy))
  })

  it('greyscale makes r == g == b for each pixel', () => {
    const pixels = new Uint8ClampedArray([200, 100, 50, 255, 10, 220, 130, 128])
    applyAdjustmentsToPixels(pixels, adj(), 'greyscale')
    expect(pixels[0]).toBe(pixels[1])
    expect(pixels[1]).toBe(pixels[2])
    expect(pixels[4]).toBe(pixels[5])
    expect(pixels[5]).toBe(pixels[6])
  })

  it('brightness > 100 brightens a mid-gray', () => {
    const pixels = new Uint8ClampedArray([128, 128, 128, 255])
    applyAdjustmentsToPixels(pixels, adj({ brightness: 150 }), 'none')
    expect(pixels[0]).toBeGreaterThan(128)
    expect(pixels[1]).toBeGreaterThan(128)
    expect(pixels[2]).toBeGreaterThan(128)
  })

  it('brightness < 100 darkens a mid-gray', () => {
    const pixels = new Uint8ClampedArray([128, 128, 128, 255])
    applyAdjustmentsToPixels(pixels, adj({ brightness: 50 }), 'none')
    expect(pixels[0]).toBeLessThan(128)
  })

  it('clamps results to the 0..255 range', () => {
    const pixels = new Uint8ClampedArray([250, 250, 250, 255, 5, 5, 5, 255])
    applyAdjustmentsToPixels(pixels, adj({ brightness: 400, contrast: 400 }), 'none')
    for (const v of pixels) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(255)
    }
    // The bright pixel saturates to white.
    expect(pixels[0]).toBe(255)
  })

  it('leaves the alpha channel untouched', () => {
    const pixels = new Uint8ClampedArray([200, 100, 50, 42, 10, 20, 30, 128])
    applyAdjustmentsToPixels(pixels, adj({ brightness: 150, saturation: 200 }), 'sepia')
    expect(pixels[3]).toBe(42)
    expect(pixels[7]).toBe(128)
  })

  it('sepia shifts a neutral gray toward a warm tone (r >= g >= b)', () => {
    const pixels = new Uint8ClampedArray([128, 128, 128, 255])
    applyAdjustmentsToPixels(pixels, adj(), 'sepia')
    expect(pixels[0]).toBeGreaterThanOrEqual(pixels[1])
    expect(pixels[1]).toBeGreaterThanOrEqual(pixels[2])
  })
})
