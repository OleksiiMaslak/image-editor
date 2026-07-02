<script setup lang="ts">
import { computed } from 'vue'
import { useDisplay } from 'vuetify'
import { useEditorStore } from '../stores/editor'
import UploadButton from './UploadButton.vue'

const store = useEditorStore()

// On phones the upload button collapses to an icon and the title is hidden.
const { xs } = useDisplay()

const canCompare = computed(() => !!store.source && store.hasEdits && !store.cropMode)

function stopComparing(): void {
  store.comparing = false
}
</script>

<template>
  <v-app-bar flat border density="comfortable">
    <template #prepend>
      <v-icon icon="mdi-image-edit-outline" />
    </template>
    <v-app-bar-title class="d-none d-sm-block">Image Editor</v-app-bar-title>

    <template #append>
      <UploadButton
        :label="xs ? undefined : store.source ? 'Replace image' : 'Upload image'"
        :icon="xs ? 'mdi-upload' : undefined"
        :prepend-icon="xs ? undefined : 'mdi-upload'"
        variant="text"
        aria-label="Upload image"
      />

      <v-btn
        icon
        variant="text"
        aria-label="Hold to view original"
        :disabled="!canCompare"
        @pointerdown="store.comparing = true"
        @pointerup="stopComparing"
        @pointerleave="stopComparing"
        @pointercancel="stopComparing"
        @contextmenu.prevent
      >
        <v-icon icon="mdi-compare" />
        <v-tooltip activator="parent" location="bottom">Hold to view original</v-tooltip>
      </v-btn>

      <v-btn
        icon
        variant="text"
        aria-label="Reset all edits"
        :disabled="!store.hasEdits || store.cropMode"
        @click="store.reset()"
      >
        <v-icon icon="mdi-restore" />
        <v-tooltip activator="parent" location="bottom">Reset all edits</v-tooltip>
      </v-btn>

      <v-menu>
        <template #activator="{ props }">
          <v-btn
            v-bind="props"
            color="primary"
            variant="flat"
            prepend-icon="mdi-download"
            class="ml-2"
            :loading="store.exporting"
            :disabled="!store.source || store.cropMode"
          >
            Export
          </v-btn>
        </template>
        <v-list density="compact">
          <v-list-item
            prepend-icon="mdi-file-image-outline"
            title="Image (PNG)"
            @click="store.exportResult()"
          />
          <v-list-item
            prepend-icon="mdi-code-json"
            title="Image + recipe (JSON)"
            @click="store.exportResult({ includeRecipe: true })"
          />
        </v-list>
      </v-menu>
    </template>
  </v-app-bar>
</template>
