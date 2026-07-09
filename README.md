# Image Editor

A small browser-based image editor: upload → crop → adjust (brightness / contrast / saturation) → filter → export. Built with **Vue 3, Vuetify 3, Pinia, TypeScript** and cropperjs.

**▶ Live demo (installable PWA): https://oleksiimaslak.github.io/image-editor-pwa/**

## Quick start

```bash
npm i
npm run dev      # dev server
npm test         # run the unit tests (Vitest)
npm run build    # type-check (vue-tsc) + production build (also generates the service worker)
npm run preview  # serve the production build locally
```

Open the printed URL (default `http://localhost:5173`).

## Features

- Upload via button or drag & drop onto the stage.
- Crop with cropperjs (re-opening crop mode restores the applied crop box; "Remove" clears it). The crop view shows the image with current adjustments/filter applied, and sliders stay live while cropping.
- Live sliders for brightness / contrast / saturation (0–200 %, 100 % = neutral) with real-time preview and per-slider reset.
- **Hold-to-compare**: press the compare button to see the untouched original; release to return.
- Reset returns all operations to identity — the original is always intact.
- Export as PNG, or PNG + a JSON "recipe" of the applied operations (bonus).
- Bonus filter: greyscale / sepia.
- Responsive: side drawer on desktop, bottom control panel on phones and portrait tablets.

## Progressive Web App

The app is an installable, offline-capable PWA (via `vite-plugin-pwa` / Workbox):

- **Installable** — a web manifest ([generated from `vite.config.ts`](vite.config.ts)) with maskable icons; browsers offer "Install app" / "Add to Home Screen".
- **Works offline** — a service worker precaches the app shell and assets (`registerType: 'autoUpdate'`, so a new deploy silently updates on next load).
- Because every edit is pure client-side canvas work, once the shell is cached the whole editor runs with no network at all.

The `base` path in `vite.config.ts` is set to `/image-editor-pwa/` for GitHub Pages; override it with the `BASE_PATH` env var for a different host (e.g. `BASE_PATH=/ npm run build`).

## Tests

Unit tests run on **Vitest** (`npm test`), covering the non-destructive core:

- `src/utils/filters.test.ts` — the filter-string builder and the Safari pixel-math fallback (greyscale collapses channels, brightness/contrast/saturation math, 0–255 clamping, alpha untouched).
- `src/utils/replay.test.ts` — the recipe → ops reconstruction (the executable spec of the JSON format).
- `src/stores/editor.test.ts` — the Pinia store: initial state, `setCrop`/`reset`, `hasEdits`/`cssFilter`/`recipe` derivations, and the non-image load error path (jsdom environment).

Pure logic runs in Node; DOM-dependent suites opt into jsdom with a `// @vitest-environment jsdom` pragma. CI ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) runs the tests and the build before every deploy.

## How the edits are modeled

The core idea: **edits are data, not pixel mutations.**

```
                    ┌────────── EditOperations (Pinia store) ──────────┐
original image ───▶│ crop: {x,y,w,h} | null                           │
 (immutable)       │ adjust: {brightness, contrast, saturation}       │───▶ derived preview
                   │ filter: 'none' | 'greyscale' | 'sepia'           │───▶ derived export
                    └──────────────────────────────────────────────────┘
```

- The store ([src/stores/editor.ts](src/stores/editor.ts)) holds the loaded image as an immutable `source` plus one declarative `EditOperations` object ([src/types/operations.ts](src/types/operations.ts)).
- Preview and export are **derived** from `source + ops` by replaying the pipeline in a fixed order: `crop → adjust → filter`. Nothing is ever written back into the source, so editing is non-destructive by construction; *Reset* simply returns the operations to identity, and *view original* renders the source with no ops.
- The crop rectangle is stored in **natural image pixels** (not screen pixels), which makes it resolution-exact and directly serializable.

### Real-time preview without touching pixels

Slider changes must feel instant, so the preview never re-runs pixel math:

- The preview `<canvas>` shows `original → crop` (redrawn only when the image or crop changes).
- Adjustments + filter are applied as a **CSS `filter`** string on that canvas element — GPU-composited, zero per-frame pixel work while dragging sliders.

### Export parity

On export ([src/utils/render.ts](src/utils/render.ts)) the pipeline runs once at full natural resolution: draw the cropped region into a canvas with `ctx.filter` set to **the exact same filter string** the preview uses — so what you see is what you download, by construction. `canvas.toBlob('image/png')` → download.

For browsers without `ctx.filter` (Safari before 18) there is a pixel-math fallback ([src/utils/filters.ts](src/utils/filters.ts)) implementing the same formulas the CSS Filter Effects spec defines (brightness/contrast as per-channel LUT, saturation/greyscale/sepia as color matrices in sRGB, clamped per stage).

## Bonus: the JSON recipe

"Export → Image + recipe (JSON)" downloads the operations next to the PNG:

```json
{
  "version": 1,
  "source": { "name": "photo.jpg", "naturalWidth": 4000, "naturalHeight": 3000 },
  "pipeline": [
    { "op": "crop", "unit": "px", "rect": { "x": 120, "y": 80, "width": 2000, "height": 1500 } },
    { "op": "adjust", "brightness": 1.1, "contrast": 0.95, "saturation": 1.2 },
    { "op": "filter", "name": "sepia", "amount": 1 }
  ]
}
```

Design of the shape:

- **Ordered pipeline** — replaying the steps top-to-bottom on the original reproduces the export exactly. It happens to match the fixed UI order today, but the format is a general op list, so future ops (rotate, resize, second crop…) slot in without a schema change.
- **Omitted step = identity** — neutral adjustments or "no filter" simply don't appear.
- **Unit-clean values** — crop in original-image pixels (`unit: "px"`), adjustments as multipliers (`1` = neutral) rather than UI percent; `version` allows evolving the schema.
- The recipe is *not* just documentation: [src/utils/replay.ts](src/utils/replay.ts) is the executable spec — `renderRecipe(originalImage, recipe)` rebuilds `EditOperations` from the JSON and runs it through the same renderer the export uses.

## Key decisions & trade-offs

- **One ops object instead of an undo-log of deltas.** A day-sized scope: the task needs "reset + non-destructive", not history. The declarative object is trivially serializable and diffable; an undo stack can be layered on top later by snapshotting ops (they're tiny).
- **CSS filter for preview / `ctx.filter` for export.** Guarantees preview↔export parity with zero duplicated math, and keeps sliders 60 fps on large images. Trade-off: `ctx.filter` is missing in Safari < 18 — covered by the pixel fallback, at the cost of one extra code path (kept small and spec-shaped).
- **cropperjs v1 (1.6.x)** — battle-tested API, ships its own TS types, works on a plain `<img>` of the original. Its `getData()` conveniently returns the crop box in natural coordinates — exactly the model's unit. v2 is a different web-components architecture with less ecosystem mileage.
- **WYSIWYG crop view**: while cropping, the current adjustments/filter are applied — as the same CSS filter string — to cropperjs's image clones (`.cropper-container img`), so you crop the image you are about to export, and the sliders stay live mid-crop. The crop rectangle itself is still stored in original-image pixels (adjustments are pointwise, so they commute with crop and the pipeline order is unaffected). Export stays disabled until the box is applied — an in-progress box isn't an operation yet.
- **Preview canvas at natural resolution**, downscaled by CSS. Simple and artifact-free; trade-off is memory on very large images (a 50 MP photo allocates a 50 MP canvas). Good enough here; a capped-size preview raster would be the next step.
- **PNG export only** — lossless, matches the print-prep spirit; JPEG quality options would be UI noise for this scope.
- **Full Vuetify bundle** (no treeshaking plugin) — deliberate simplicity for a test task; `vite-plugin-vuetify` is a mechanical follow-up.
- **Responsive layout without duplicated UI**: ≥ 960 px the controls live in a permanent side drawer; below that the same `AdjustmentsPanel` renders in a scrollable bottom panel (capped at 45% of the viewport so the preview stays dominant), switching to a two-column grid on portrait tablets. The toolbar collapses to icons on phones.
- Exporting "image + recipe" triggers two downloads from one click; browsers may ask to allow multiple downloads once.

## Bonus status

Both bonus items are implemented: greyscale/sepia filters, and the JSON recipe export (shape explained above).

## Project layout

```
src/
  types/operations.ts    # the edit model + recipe schema
  stores/editor.ts       # Pinia store: immutable source + declarative ops
  utils/filters.ts       # filter-string builder + spec-shaped pixel fallback
  utils/render.ts        # crop→adjust→filter renderer, PNG/JSON download
  utils/replay.ts        # recipe → ops → render (executable spec of the recipe)
  components/            # toolbar, stage (preview + cropperjs), sliders panel
  plugins/vuetify.ts
  *.test.ts              # Vitest unit tests, colocated with the code they cover
.github/workflows/       # CI: test + build + deploy to GitHub Pages
```
