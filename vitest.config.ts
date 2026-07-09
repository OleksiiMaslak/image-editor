import { defineConfig } from 'vitest/config'

// Kept separate from vite.config.ts on purpose: Vitest 2 bundles its own Vite,
// whose plugin types clash with the top-level Vite 8 used for the build. The
// unit tests don't need the Vue/PWA plugins, so this config carries none.
export default defineConfig({
  test: {
    // Default to the fast node environment; DOM-dependent suites opt in with a
    // `// @vitest-environment jsdom` file pragma.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
