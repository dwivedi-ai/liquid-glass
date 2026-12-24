# Changelog

Notable changes to `@ankit/liquid-glass`. Versions before 0.8.0 were distributed
only as local tarballs; nothing has been published to a registry.

## Unreleased

- WebKit uses a surface-local SVG to refract declared ancestor CSS backgrounds.
  The browser guide covers the Linux WebKit measurements and Safari testing gap.
- Firefox can layer a live feed over the mirrored wallpaper with
  `data-surface-overlay`. The chat composer adapts tint, blur and shadow to
  message overlap on all renderer paths.
- Pressing a rounded surface flexes the nearby rim and softens its displacement.
  Reduced motion keeps the static contact light.

## 0.8.0

### Added
- **Mirror renderer for Firefox.** Firefox ignores an SVG backdrop filter, so
  surfaces there had no refraction. A surface whose host declares its backdrop
  (`data-surface-backdrop-root`, `data-surface-backdrop`, or the `backdrop`
  option) now refracts by displacing a registered copy of that backdrop. See
  [browser support](docs/guide/browser-support.md).
- `createSurfaces({ backdrop })` sets one default backdrop for a whole app. The
  mirrored copy of an element backdrop follows that element's `filter` and
  `opacity`. The chat concept and the photo and map studies use this.
- **Spreading contact light.** Press feedback starts at the point of contact,
  spreads through the surface while held and fades in place on release.
- **Spring release** for glass buttons: a small overshoot past rest.
- `scripts/check-links.mjs` and `npm run check:links`.

### Fixed
- The rim highlight was missing through rounded corners (a square notch in the
  lit corner of every capsule, circle and panel), a regression from the 0.7.0
  tile renderer.

### Changed
- Repository layout: the showcase lives in `site/`, the preview server in
  `scripts/serve.mjs`, and documentation in `docs/guide`, `docs/development`
  and `docs/research`. Package entry points are unchanged.
- The package no longer ships research notes; it ships `docs/guide` and
  third-party licenses.

## 0.7.0

The nine studies keep the accepted material. Each mounted surface is compared
against 0.6.6 on its own; see `docs/development/verification.md` for the method and for a
rim regression that an earlier whole-stage comparison missed. What changed is
the library around them:

- **One command verifies a clean clone:** `npm ci && npm run verify`. The browser
  suites start their own server and scratch Chrome. CI runs the same steps.
- **Two renderers, clearly labeled.** `createSurfaces` (`/surface`) is active;
  `createGlass` stays the root entry and is also available as `/legacy`. See
  [migration](docs/guide/migration.md).
- **Contracts.** Corner radii resolve as CSS does (zero is square); invalid
  material values fall back to the preset with a warning; `lighting` merges
  field by field; one manager owns an element. `handle.geometry` and
  `handle.material` report what was built.
- **Cheaper geometry.** Displacement is assembled from shared corner/edge tiles,
  so resizing moves filter primitives instead of re-rasterizing
  ([numbers](docs/guide/performance.md)).
- **Backdrop context.** The host tells a surface what is behind it;
  small `appearance: 'auto'` surfaces switch polarity with hysteresis and all
  surfaces get bounded protection ([contract](docs/guide/surfaces.md#backdrop-context)).
- **`createMorphMenu`** (`/morph`): one surface that grows from a trigger into a
  menu, interruptible, with keyboard support. Example: `examples/morph.html`.
- **Real engines.** Firefox and WebKitGTK are driven directly
  ([matrix](docs/guide/browser-support.md)); [accessibility matrix](docs/guide/accessibility.md).

Still unmeasured: native iOS fidelity, Safari, any phone, any screen reader.

## 0.6

Open **[localhost:4340/](http://localhost:4340/site/)** after `npm run dev`.
The studies are now the homepage; `/studies/` redirects here and preserves section
anchors and renderer options. The original landing page has been retired.

- A transparent music player with two original audio tracks, seeking, shuffle and repeat.
- A compact dark command bar with native text entry and attachment metadata.
- Round controls and a Focus capsule over original photographic artwork.
- Notifications with keyboard-operated filtering, unread selection, dismissal and restore.
- A green Send action and light blue composer from the two new gallery references.
- Original photo-adjustment, focus-countdown and illustrated-route studies.

All nine use the same `createSurfaces` renderer and shared component styles.
The `media`, `ink`, `lens` and `notice` profiles separate shoulder refraction,
diffusion, tint and reflection. Media/lens profiles add bounded RGB dispersion.
The renderer caches repeated geometry and defers optical maps for offscreen
elements. Individual handles support configuration and complete teardown.

```js
import { createSurfaces } from '@ankit/liquid-glass/surface';
import { createPlayer, createToggle, createSegmented,
  createDismissibleList } from '@ankit/liquid-glass/components';
import '@ankit/liquid-glass/surface.css';
import '@ankit/liquid-glass/components.css';

const surfaces = createSurfaces();
const control = createToggle(document.querySelector('#rotation'), {
  onChange(pressed) { console.log('Rotation lock:', pressed); },
});
// Owning view teardown: control.destroy(); surfaces.destroy();
```

```html
<button id="rotation" class="liquid-circle" data-surface="lens"
        data-surface-appearance="dark" aria-label="Rotation lock"
        aria-pressed="false">↻</button>
```

See [reference recreations and integration](docs/research/reference-recreations.md)
for source credits, component markup and artwork/audio provenance. These are
functional local studies; the command bar has no connected AI service and
device controls do not change operating-system settings. The npm package ships
the library, declarations, documentation and retained license notices. The
showcase artwork/audio remains in this repository's `studies/` directory.

## 0.3.1 and earlier

Version 0.3.1 focuses on the Regular material itself. Small surfaces now have a protected, diffused body and a sharper refractive shoulder. Their transmissions blend before a single shared tone transfer; a uniform backdrop stays uniform. The `liquid-27-v4` profile gives the shoulder an elliptical cross-section, so the moving highlight follows a rounded surface instead of concentrating into a thin contour. Background text is subdued even when the host supplies no density information. The CSS fallback uses the same target tone range. Resting glass has no drawn perimeter: localized reflection fades along the shoulder, with keyboard focus boundaries reserved for interaction.

This pass does not incorporate the separate menu experiments. It changes the material renderer, not the page layout, navigation behavior, or menu controller.

Optical rasters account for CSS zoom and use at least 2x sampling, capped at 8x and 2.2 million pixels per surface. Range thumbs now rest as quiet white controls; a separate bright optical layer appears only during pointer adjustment. Pointer hover uses shared lighting without filled pills. The soft scroll-edge treatment has no tint and stays inactive over uniform content.

Version 0.2 targets the design direction described at WWDC26 for iOS27: stronger content diffusion, a defined boundary, and concentrated specular highlights. These are independent browser parameters, not recovered Apple shader constants. The [research addendum](docs/research/research-log.md#12-refinement-addendum--16-november-2026) links the Apple, optics, and rendering studies.

The new profile corrects fractional raster geometry, separates coherent backdrop diffusion from sharp reflection, removes the broad external halo and duplicate tint layer, and fixes menu polarity/geometry, duplicate saved labels, focus stacking, and dark-mode scroll-edge washing. The native reference harness and comparison protocol are included in the repository; native fidelity remains unmeasured.
