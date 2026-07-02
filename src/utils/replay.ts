import {
  NEUTRAL_ADJUSTMENTS,
  type EditOperations,
  type EditRecipe,
} from '../types/operations'
import { renderToCanvas } from './render'

/** Multiplier → percent without float artifacts (1.1 → 110, not 110.00000000000001). */
function toPercent(multiplier: number): number {
  return Math.round(multiplier * 100 * 1e6) / 1e6
}

/**
 * Reference implementation of the recipe semantics: rebuilds the in-memory
 * operations from a serialized recipe. Together with {@link renderRecipe}
 * this proves the exported JSON alone reproduces the exported image.
 * Not wired into the UI — kept as the executable spec of the format.
 */
export function opsFromRecipe(recipe: EditRecipe): EditOperations {
  const ops: EditOperations = {
    crop: null,
    adjust: { ...NEUTRAL_ADJUSTMENTS },
    filter: 'none',
  }
  for (const step of recipe.pipeline) {
    switch (step.op) {
      case 'crop':
        ops.crop = { ...step.rect }
        break
      case 'adjust':
        ops.adjust = {
          brightness: toPercent(step.brightness),
          contrast: toPercent(step.contrast),
          saturation: toPercent(step.saturation),
        }
        break
      case 'filter':
        ops.filter = step.name
        break
    }
  }
  return ops
}

/** Replays a recipe against the original image and returns the rendered result. */
export function renderRecipe(image: HTMLImageElement, recipe: EditRecipe): HTMLCanvasElement {
  return renderToCanvas(image, opsFromRecipe(recipe))
}
