<script setup lang="ts">
import { computed } from 'vue'
import { FILTER_NAMES, type Adjustments, type FilterName } from '../types/operations'
import { useEditorStore } from '../stores/editor'

const store = useEditorStore()

// Adjustments and filters stay live during cropping (the crop view reflects
// them), so they only need a loaded image.
const editingDisabled = computed(() => !store.source)

const sliders = [
  { key: 'brightness', label: 'Brightness', icon: 'mdi-brightness-6' },
  { key: 'contrast', label: 'Contrast', icon: 'mdi-contrast-circle' },
  { key: 'saturation', label: 'Saturation', icon: 'mdi-invert-colors' },
] as const satisfies ReadonlyArray<{ key: keyof Adjustments; label: string; icon: string }>

const filterLabels: Record<FilterName, string> = {
  none: 'None',
  greyscale: 'Greyscale',
  sepia: 'Sepia',
}

// v-btn-toggle can emit undefined; coerce back to 'none'.
const filterModel = computed<FilterName>({
  get: () => store.filter,
  set: (value) => {
    store.filter = value ?? 'none'
  },
})

const cropLabel = computed(() => {
  if (!store.source) return ''
  if (!store.crop) return 'Full image'
  const { x, y, width, height } = store.crop
  return `${width} × ${height} px at (${x}, ${y})`
})
</script>

<template>
  <div class="panel">
    <div v-if="store.source" class="panel__info">
      <div class="text-subtitle-2 text-truncate">{{ store.source.name }}</div>
      <div class="text-caption text-medium-emphasis">
        Original {{ store.source.naturalWidth }} × {{ store.source.naturalHeight }} px
      </div>
    </div>
    <div v-else class="panel__info text-body-2 text-medium-emphasis">
      Upload an image to start editing.
    </div>

    <section>
      <div class="text-overline mb-1">Crop</div>
      <div class="text-caption text-medium-emphasis mb-2">{{ cropLabel || '—' }}</div>
      <div class="d-flex ga-2">
        <v-btn
          prepend-icon="mdi-crop"
          size="small"
          variant="tonal"
          :disabled="!store.source || store.cropMode"
          @click="store.cropMode = true"
        >
          {{ store.crop ? 'Adjust crop' : 'Crop' }}
        </v-btn>
        <v-btn
          v-if="store.crop && !store.cropMode"
          prepend-icon="mdi-crop-free"
          size="small"
          variant="text"
          @click="store.setCrop(null)"
        >
          Remove
        </v-btn>
      </div>
    </section>

    <section>
      <div class="text-overline mb-2">Adjustments</div>
      <div class="d-flex flex-column ga-4">
        <div v-for="s in sliders" :key="s.key">
          <div class="d-flex align-center justify-space-between mb-1">
            <span class="d-flex align-center ga-1 text-body-2">
              <v-icon :icon="s.icon" size="16" class="text-medium-emphasis" />
              {{ s.label }}
            </span>
            <span class="d-flex align-center ga-1">
              <v-btn
                v-if="store.adjust[s.key] !== 100 && !editingDisabled"
                icon="mdi-restore"
                size="x-small"
                variant="text"
                density="compact"
                @click="store.adjust[s.key] = 100"
              />
              <span class="text-caption value-readout">{{ store.adjust[s.key] }}%</span>
            </span>
          </div>
          <v-slider
            v-model="store.adjust[s.key]"
            :min="0"
            :max="200"
            :step="1"
            color="primary"
            density="compact"
            hide-details
            :disabled="editingDisabled"
          />
        </div>
      </div>
    </section>

    <section>
      <div class="text-overline mb-2">Filter</div>
      <v-btn-toggle
        v-model="filterModel"
        mandatory
        divided
        density="comfortable"
        variant="outlined"
        class="d-flex"
        :disabled="editingDisabled"
      >
        <v-btn
          v-for="name in FILTER_NAMES"
          :key="name"
          :value="name"
          size="small"
          class="flex-grow-1"
        >
          {{ filterLabels[name] }}
        </v-btn>
      </v-btn-toggle>
    </section>
  </div>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 16px;
}

/* Portrait tablets show the panel under the stage — use the width. */
@media (min-width: 600px) and (max-width: 959.98px) {
  .panel {
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 32px;
    row-gap: 20px;
    align-items: start;
  }

  .panel__info {
    grid-column: 1 / -1;
  }
}

.value-readout {
  min-width: 40px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
