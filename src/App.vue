<script setup lang="ts">
import { computed } from 'vue'
import { useDisplay } from 'vuetify'
import { useEditorStore } from './stores/editor'
import EditorToolbar from './components/EditorToolbar.vue'
import AdjustmentsPanel from './components/AdjustmentsPanel.vue'
import EditorStage from './components/EditorStage.vue'

const store = useEditorStore()

// Phones and portrait tablets (< 960 px) get the controls in a bottom panel
// instead of the permanent side drawer, so the preview keeps usable width.
const { smAndDown } = useDisplay()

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

    <v-navigation-drawer v-if="!smAndDown" location="right" permanent :width="300">
      <AdjustmentsPanel />
    </v-navigation-drawer>

    <v-main class="app-main">
      <div class="app-content">
        <EditorStage class="app-content__stage" />
        <div v-if="smAndDown" class="app-content__panel">
          <v-divider />
          <AdjustmentsPanel />
        </div>
      </div>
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

.app-content {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.app-content__stage {
  flex: 1 1 0;
  min-height: 0;
}

/* Keep the preview at least ~55% of the screen; the panel scrolls if taller. */
.app-content__panel {
  flex: 0 0 auto;
  max-height: 45%;
  overflow-y: auto;
}
</style>
