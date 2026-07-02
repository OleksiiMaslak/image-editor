import { computed, reactive, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import {
  NEUTRAL_ADJUSTMENTS,
  type Adjustments,
  type CropRect,
  type EditOperations,
  type EditRecipe,
  type FilterName,
  type RecipeStep,
} from '../types/operations'
import { buildFilterString, isNeutralAdjustments } from '../utils/filters'
import { canvasToPngBlob, downloadBlob, downloadJson, renderToCanvas } from '../utils/render'

export interface SourceImage {
  /** Original file name; export names derive from it. */
  name: string
  /** Object URL of the untouched original. */
  url: string
  naturalWidth: number
  naturalHeight: number
  /** Decoded original bitmap, reused by both preview and export rendering. */
  element: HTMLImageElement
}

/**
 * Single source of truth for the editor.
 *
 * `source` is immutable after load; every edit lives in the declarative
 * operation state (`crop`, `adjust`, `filter`). Preview and export are
 * derived from source + operations, which makes editing non-destructive
 * by construction — "reset" just returns the operations to identity.
 */
export const useEditorStore = defineStore('editor', () => {
  // --- source (never mutated after load) ---
  const source = shallowRef<SourceImage | null>(null)

  // --- declarative edit operations ---
  const crop = ref<CropRect | null>(null)
  const adjust = reactive<Adjustments>({ ...NEUTRAL_ADJUSTMENTS })
  const filter = ref<FilterName>('none')

  // --- transient UI state ---
  const cropMode = ref(false)
  /** True while the user holds "view original". */
  const comparing = ref(false)
  const exporting = ref(false)
  const errorMessage = ref<string | null>(null)

  const ops = computed<EditOperations>(() => ({
    crop: crop.value ? { ...crop.value } : null,
    adjust: { ...adjust },
    filter: filter.value,
  }))

  /** CSS filter string that drives the live preview. */
  const cssFilter = computed(() => buildFilterString(adjust, filter.value))

  const hasEdits = computed(
    () => crop.value !== null || filter.value !== 'none' || !isNeutralAdjustments(adjust),
  )

  /** Replayable, versioned description of the current edit (bonus). */
  const recipe = computed<EditRecipe | null>(() => {
    if (!source.value) return null
    const pipeline: RecipeStep[] = []
    if (crop.value) {
      pipeline.push({ op: 'crop', unit: 'px', rect: { ...crop.value } })
    }
    if (!isNeutralAdjustments(adjust)) {
      pipeline.push({
        op: 'adjust',
        brightness: adjust.brightness / 100,
        contrast: adjust.contrast / 100,
        saturation: adjust.saturation / 100,
      })
    }
    if (filter.value !== 'none') {
      pipeline.push({ op: 'filter', name: filter.value, amount: 1 })
    }
    return {
      version: 1,
      source: {
        name: source.value.name,
        naturalWidth: source.value.naturalWidth,
        naturalHeight: source.value.naturalHeight,
      },
      pipeline,
    }
  })

  async function loadImage(file: File): Promise<void> {
    if (!file.type.startsWith('image/')) {
      errorMessage.value = `"${file.name}" is not an image file.`
      return
    }
    const url = URL.createObjectURL(file)
    const element = new Image()
    element.src = url
    try {
      await element.decode()
    } catch {
      URL.revokeObjectURL(url)
      errorMessage.value = `Could not decode "${file.name}" as an image.`
      return
    }
    if (!element.naturalWidth || !element.naturalHeight) {
      URL.revokeObjectURL(url)
      errorMessage.value = `"${file.name}" has no pixel dimensions to edit.`
      return
    }
    if (source.value) URL.revokeObjectURL(source.value.url)
    source.value = {
      name: file.name,
      url,
      naturalWidth: element.naturalWidth,
      naturalHeight: element.naturalHeight,
      element,
    }
    reset()
  }

  function setCrop(rect: CropRect | null): void {
    crop.value = rect ? { ...rect } : null
  }

  /** Back to the unedited image: operations return to identity, source stays. */
  function reset(): void {
    crop.value = null
    Object.assign(adjust, NEUTRAL_ADJUSTMENTS)
    filter.value = 'none'
    cropMode.value = false
    comparing.value = false
  }

  async function exportResult(options: { includeRecipe?: boolean } = {}): Promise<void> {
    const src = source.value
    if (!src || exporting.value) return
    exporting.value = true
    try {
      const canvas = renderToCanvas(src.element, ops.value)
      const blob = await canvasToPngBlob(canvas)
      const base = src.name.replace(/\.[^.]+$/, '') || 'image'
      downloadBlob(blob, `${base}-edited.png`)
      if (options.includeRecipe && recipe.value) {
        downloadJson(recipe.value, `${base}-edited.json`)
      }
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : 'Export failed.'
    } finally {
      exporting.value = false
    }
  }

  return {
    source,
    crop,
    adjust,
    filter,
    cropMode,
    comparing,
    exporting,
    errorMessage,
    ops,
    cssFilter,
    hasEdits,
    recipe,
    loadImage,
    setCrop,
    reset,
    exportResult,
  }
})
