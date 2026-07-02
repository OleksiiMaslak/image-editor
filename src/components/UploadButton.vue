<script setup lang="ts">
import { ref } from 'vue'
import { useEditorStore } from '../stores/editor'

defineOptions({ inheritAttrs: false })
// Without a label the button is icon-only (pass `icon` through attrs).
defineProps<{ label?: string }>()

const store = useEditorStore()
const input = ref<HTMLInputElement | null>(null)

function onPicked(event: Event): void {
  const el = event.target as HTMLInputElement
  const file = el.files?.[0]
  if (file) void store.loadImage(file)
  // Allow re-picking the same file.
  el.value = ''
}
</script>

<template>
  <v-btn v-bind="$attrs" @click="input?.click()">
    <template v-if="label">{{ label }}</template>
  </v-btn>
  <input ref="input" type="file" accept="image/*" class="d-none" @change="onPicked" />
</template>
