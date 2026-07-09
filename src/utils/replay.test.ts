import { describe, it, expect } from 'vitest'
import { opsFromRecipe } from './replay'
import { NEUTRAL_ADJUSTMENTS, type CropRect, type EditRecipe, type RecipeStep } from '../types/operations'

function recipe(pipeline: RecipeStep[]): EditRecipe {
  return {
    version: 1,
    source: { name: 'photo.png', naturalWidth: 800, naturalHeight: 600 },
    pipeline,
  }
}

describe('opsFromRecipe', () => {
  it('returns identity operations for an empty pipeline', () => {
    const ops = opsFromRecipe(recipe([]))
    expect(ops.crop).toBeNull()
    expect(ops.adjust).toEqual({ ...NEUTRAL_ADJUSTMENTS })
    expect(ops.filter).toBe('none')
  })

  it('maps a crop step to ops.crop equal to the rect', () => {
    const rect: CropRect = { x: 10, y: 20, width: 100, height: 200 }
    const ops = opsFromRecipe(recipe([{ op: 'crop', unit: 'px', rect }]))
    expect(ops.crop).toEqual(rect)
  })

  it('copies the crop rect rather than aliasing the recipe object', () => {
    const rect: CropRect = { x: 10, y: 20, width: 100, height: 200 }
    const ops = opsFromRecipe(recipe([{ op: 'crop', unit: 'px', rect }]))
    expect(ops.crop).not.toBe(rect)
  })

  it('converts adjust multipliers to percent without float artifacts', () => {
    const ops = opsFromRecipe(
      recipe([{ op: 'adjust', brightness: 1.1, contrast: 0.9, saturation: 1.3 }]),
    )
    expect(ops.adjust.brightness).toBe(110)
    expect(ops.adjust.contrast).toBe(90)
    expect(ops.adjust.saturation).toBe(130)
  })

  it('maps a filter step to ops.filter', () => {
    const ops = opsFromRecipe(recipe([{ op: 'filter', name: 'sepia', amount: 1 }]))
    expect(ops.filter).toBe('sepia')
  })

  it('applies all three steps of a full pipeline', () => {
    const rect: CropRect = { x: 5, y: 5, width: 50, height: 60 }
    const ops = opsFromRecipe(
      recipe([
        { op: 'crop', unit: 'px', rect },
        { op: 'adjust', brightness: 1.2, contrast: 1, saturation: 0.5 },
        { op: 'filter', name: 'greyscale', amount: 1 },
      ]),
    )
    expect(ops.crop).toEqual(rect)
    expect(ops.adjust).toEqual({ brightness: 120, contrast: 100, saturation: 50 })
    expect(ops.filter).toBe('greyscale')
  })
})
