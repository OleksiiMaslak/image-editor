/**
 * The edit model.
 *
 * Every edit is data, not a pixel mutation: the original image is kept
 * untouched and both the live preview and the export are *derived* by
 * replaying these operations over it in a fixed order:
 *
 *   original → crop → adjust (brightness/contrast/saturation) → filter
 *
 * This is what makes editing non-destructive and what the JSON recipe
 * (bonus) serializes.
 */

/** Axis-aligned crop rectangle in natural (original) image pixels. */
export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

/** Pointwise tonal adjustments in percent; 100 = neutral (CSS-filter compatible). */
export interface Adjustments {
  brightness: number
  contrast: number
  saturation: number
}

export const NEUTRAL_ADJUSTMENTS: Readonly<Adjustments> = Object.freeze({
  brightness: 100,
  contrast: 100,
  saturation: 100,
})

export const FILTER_NAMES = ['none', 'greyscale', 'sepia'] as const
export type FilterName = (typeof FILTER_NAMES)[number]

/** The full declarative edit state, held in the store. */
export interface EditOperations {
  crop: CropRect | null
  adjust: Adjustments
  filter: FilterName
}

// ---------------------------------------------------------------------------
// Serialized recipe (bonus): a versioned, ordered pipeline that reproduces
// the exported image when replayed against the original. Omitted steps are
// identity; adjustment values are unit multipliers (1 = neutral).
// ---------------------------------------------------------------------------

export interface RecipeSource {
  name: string
  naturalWidth: number
  naturalHeight: number
}

export type RecipeStep =
  | { op: 'crop'; unit: 'px'; rect: CropRect }
  | { op: 'adjust'; brightness: number; contrast: number; saturation: number }
  | { op: 'filter'; name: Exclude<FilterName, 'none'>; amount: 1 }

export interface EditRecipe {
  version: 1
  source: RecipeSource
  pipeline: RecipeStep[]
}
