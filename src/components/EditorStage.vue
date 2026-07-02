<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import Cropper from 'cropperjs'
import 'cropperjs/dist/cropper.css'
import type { CropRect } from '../types/operations'
import { fullImageRect } from '../utils/render'
import { useEditorStore } from '../stores/editor'
import UploadButton from './UploadButton.vue'

const store = useEditorStore()
const { source, cropMode, comparing, cssFilter } = storeToRefs(store)

const previewCanvas = ref<HTMLCanvasElement | null>(null)
const cropImageEl = ref<HTMLImageElement | null>(null)
let cropper: Cropper | null = null

/**
 * Draws the derived preview: original → crop, at natural resolution.
 * Adjustments and the filter are applied as a CSS `filter` on the canvas
 * element (GPU-composited), so slider moves never re-touch pixels; pixels
 * are only recomputed once, on export.
 */
function drawPreview(): void {
  const canvas = previewCanvas.value
  const src = source.value
  if (!canvas || !src) return
  const rect: CropRect = comparing.value || !store.crop ? fullImageRect(src.element) : store.crop
  canvas.width = Math.max(1, Math.round(rect.width))
  canvas.height = Math.max(1, Math.round(rect.height))
  const ctx = canvas.getContext('2d')
  ctx?.drawImage(src.element, rect.x, rect.y, rect.width, rect.height, 0, 0, canvas.width, canvas.height)
}

watch([source, () => store.crop, comparing], drawPreview, { flush: 'post' })
onMounted(drawPreview)

// --- crop mode (cropperjs works on the untouched original) ---

watch(cropMode, async (active) => {
  if (!active) {
    destroyCropper()
    return
  }
  await nextTick()
  // Guard against the mode being toggled back off within the same tick.
  if (cropMode.value) initCropper()
})

function initCropper(): void {
  const img = cropImageEl.value
  if (!img || !source.value) return
  destroyCropper()
  cropper = new Cropper(img, {
    viewMode: 1,
    autoCropArea: 1,
    checkOrientation: false,
    responsive: true,
    ready: () => {
      // Re-open with the currently applied crop, in natural pixel coords.
      if (store.crop) cropper?.setData({ ...store.crop })
    },
  })
}

function destroyCropper(): void {
  cropper?.destroy()
  cropper = null
}

onBeforeUnmount(destroyCropper)

function applyCrop(): void {
  const src = source.value
  if (!cropper || !src) return
  const data = cropper.getData(true)
  const x = Math.min(Math.max(0, data.x), src.naturalWidth - 1)
  const y = Math.min(Math.max(0, data.y), src.naturalHeight - 1)
  const width = Math.max(1, Math.min(data.width, src.naturalWidth - x))
  const height = Math.max(1, Math.min(data.height, src.naturalHeight - y))
  // A box that covers (within rounding) the whole image means "no crop".
  const coversEverything =
    x === 0 &&
    y === 0 &&
    Math.abs(width - src.naturalWidth) <= 1 &&
    Math.abs(height - src.naturalHeight) <= 1
  store.setCrop(coversEverything ? null : { x, y, width, height })
  store.cropMode = false
}

function cancelCrop(): void {
  store.cropMode = false
}

// --- drag & drop upload ---

const dragging = ref(false)
// dragenter/dragleave also fire when crossing child elements; count the depth
// so the drop highlight does not flicker.
let dragDepth = 0

function onDragEnter(): void {
  dragDepth += 1
  dragging.value = true
}

function onDragLeave(): void {
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) dragging.value = false
}

function onDrop(event: DragEvent): void {
  dragDepth = 0
  dragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) void store.loadImage(file)
}
</script>

<template>
  <div
    class="stage"
    :class="{ 'stage--dragging': dragging }"
    @dragenter.prevent="onDragEnter"
    @dragover.prevent
    @dragleave="onDragLeave"
    @drop.prevent="onDrop"
  >
    <div v-if="!source" class="stage__empty text-center">
      <v-icon icon="mdi-image-plus-outline" size="72" class="text-medium-emphasis mb-4" />
      <div class="text-h6 mb-1">No image yet</div>
      <div class="text-body-2 text-medium-emphasis mb-6">
        Upload a file or drop it anywhere here.
      </div>
      <UploadButton
        label="Upload image"
        color="primary"
        variant="flat"
        prepend-icon="mdi-upload"
      />
    </div>

    <template v-else>
      <div v-show="!cropMode" class="stage__preview">
        <canvas
          ref="previewCanvas"
          class="stage__canvas"
          :style="{ filter: comparing ? 'none' : cssFilter }"
        />
        <v-chip v-if="comparing" class="stage__badge" size="small" color="primary" variant="flat">
          Original
        </v-chip>
      </div>

      <div v-if="cropMode" class="stage__crop">
        <div class="stage__crop-area">
          <img ref="cropImageEl" :src="source.url" alt="" class="stage__crop-img" />
        </div>
        <div class="stage__crop-actions">
          <v-btn variant="text" @click="cancelCrop">Cancel</v-btn>
          <v-btn color="primary" variant="flat" prepend-icon="mdi-check" @click="applyCrop">
            Apply crop
          </v-btn>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.stage {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.stage--dragging {
  outline: 2px dashed rgb(var(--v-theme-primary));
  outline-offset: -8px;
}

.stage__empty {
  max-width: 360px;
  /* Let drops land on the stage, not the hint content. */
  pointer-events: none;
}

.stage__empty :deep(button) {
  pointer-events: auto;
}

.stage__preview {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.stage__canvas {
  display: block;
  max-width: 100%;
  max-height: 100%;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.4);
}

.stage__badge {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
}

.stage__crop {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}

.stage__crop-area {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stage__crop-img {
  display: block;
  max-width: 100%;
  max-height: 100%;
}

/* WYSIWYG crop: apply the current adjustments/filter to cropper's image
   clones (the below image and the crop-box preview), so the user crops the
   image they are going to export. Cropper's UI chrome (lines, handles, modal
   shade) consists of spans/divs and stays unfiltered.
   The source img must carry the same filter: it stays visible for the few
   frames before cropperjs finishes building its DOM and hides it
   (.cropper-hidden), and an unfiltered source would flash the original. */
.stage__crop-img,
.stage__crop-area :deep(.cropper-container img) {
  filter: v-bind(cssFilter);
}

.stage__crop-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}

/* Tighter spacing on phones — every pixel of preview counts. */
@media (max-width: 599.98px) {
  .stage__preview {
    padding: 12px;
  }

  .stage__crop {
    padding: 12px;
    gap: 8px;
  }
}
</style>
