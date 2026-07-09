// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useEditorStore } from './editor'

describe('useEditorStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('has the expected initial state', () => {
    const store = useEditorStore()
    expect(store.source).toBeNull()
    expect(store.filter).toBe('none')
    expect(store.crop).toBeNull()
    expect(store.hasEdits).toBe(false)
    expect(store.recipe).toBeNull()
    expect(store.cssFilter).toBe('none')
    expect(store.adjust).toEqual({ brightness: 100, contrast: 100, saturation: 100 })
  })

  it('setCrop sets the crop and flags hasEdits', () => {
    const store = useEditorStore()
    store.setCrop({ x: 1, y: 2, width: 3, height: 4 })
    expect(store.crop).toEqual({ x: 1, y: 2, width: 3, height: 4 })
    expect(store.hasEdits).toBe(true)
  })

  it('setCrop copies the rect rather than aliasing the argument', () => {
    const store = useEditorStore()
    const rect = { x: 1, y: 2, width: 3, height: 4 }
    store.setCrop(rect)
    expect(store.crop).not.toBe(rect)
    expect(store.crop).toEqual(rect)
  })

  it('setCrop(null) clears the crop and hasEdits', () => {
    const store = useEditorStore()
    store.setCrop({ x: 1, y: 2, width: 3, height: 4 })
    expect(store.hasEdits).toBe(true)
    store.setCrop(null)
    expect(store.crop).toBeNull()
    expect(store.hasEdits).toBe(false)
  })

  it('changing adjust.brightness flags hasEdits and updates cssFilter', () => {
    const store = useEditorStore()
    store.adjust.brightness = 130
    expect(store.hasEdits).toBe(true)
    expect(store.cssFilter).toBe('brightness(130%)')
  })

  it('changing filter flags hasEdits and reflects in cssFilter', () => {
    const store = useEditorStore()
    store.filter = 'greyscale'
    expect(store.hasEdits).toBe(true)
    expect(store.cssFilter).toBe('grayscale(1)')
  })

  it('reset() returns operations to identity and clears hasEdits', () => {
    const store = useEditorStore()
    store.setCrop({ x: 1, y: 2, width: 3, height: 4 })
    store.adjust.contrast = 55
    store.filter = 'sepia'
    store.cropMode = true
    store.comparing = true
    expect(store.hasEdits).toBe(true)

    store.reset()
    expect(store.crop).toBeNull()
    expect(store.filter).toBe('none')
    expect(store.adjust).toEqual({ brightness: 100, contrast: 100, saturation: 100 })
    expect(store.cropMode).toBe(false)
    expect(store.comparing).toBe(false)
    expect(store.hasEdits).toBe(false)
    expect(store.cssFilter).toBe('none')
  })

  it('loadImage with a non-image file sets errorMessage and no source', async () => {
    const store = useEditorStore()
    const file = new File([], 'notes.txt', { type: 'text/plain' })
    await store.loadImage(file)
    expect(store.source).toBeNull()
    expect(store.errorMessage).toBe('"notes.txt" is not an image file.')
  })

  it('recipe stays null while there is no source, even with edits', () => {
    const store = useEditorStore()
    store.setCrop({ x: 0, y: 0, width: 10, height: 10 })
    store.filter = 'sepia'
    expect(store.recipe).toBeNull()
  })

  it('ops getter reflects the current declarative state', () => {
    const store = useEditorStore()
    store.setCrop({ x: 2, y: 2, width: 20, height: 20 })
    store.adjust.saturation = 200
    store.filter = 'sepia'
    expect(store.ops).toEqual({
      crop: { x: 2, y: 2, width: 20, height: 20 },
      adjust: { brightness: 100, contrast: 100, saturation: 200 },
      filter: 'sepia',
    })
  })
})
