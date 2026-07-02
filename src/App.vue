<script setup lang="ts">
import { computed } from 'vue'
import { useEditorStore } from './stores/editor'
import EditorToolbar from './components/EditorToolbar.vue'
import AdjustmentsPanel from './components/AdjustmentsPanel.vue'
import EditorStage from './components/EditorStage.vue'

const store = useEditorStore()

const errorShown = computed({
  get: () => store.errorMessage !== null,
  set: (value) => {
    if (!value) store.errorMessage = null
  },
})
</script>

<template>
  <v-app>
    <EditorToolbar />

    <v-navigation-drawer location="right" permanent :width="300">
      <AdjustmentsPanel />
    </v-navigation-drawer>

    <v-main class="app-main">
      <EditorStage />
    </v-main>

    <v-snackbar v-model="errorShown" color="error" timeout="4000" location="bottom left">
      {{ store.errorMessage }}
    </v-snackbar>
  </v-app>
</template>

<style scoped>
.app-main {
  height: 100vh;
  height: 100dvh;
}
</style>
