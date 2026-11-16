# Liquid, by Ankit

Private source repository: [dwivedi-ai/liquid-glass](https://github.com/dwivedi-ai/liquid-glass).
The library, nine interactive studies, original example media and chat concept
live together here. Start with the [Claude handoff](docs/CLAUDE-HANDOFF.md) for
confirmed gaps, acceptance criteria and a ready-to-use continuation prompt.

An independent Liquid Glass design system for the web, with reusable materials,
native controls, a chat concept and nine interactive material studies.
Read [Liquid Glass Design Research](docs/LIQUID-GLASS-DESIGN-RESEARCH.md) for the
design, optics, implementation choices and remaining work. The opening
“Current study decisions” section records the accepted border, shadow, focus
and circular-button rules; it supersedes earlier experiments. The
[original experiment history](docs/RESEARCH.md) is preserved separately.

[Could be helpful](docs/COULD-BE-HELPFUL.md) records practical lessons from the
iterations: diagnosing optical edges, microinteraction ownership, browser
verification and reusable component boundaries. It is an ordinary project
document, not an agent skill.

This project is separate from `ankit-site` and `testing`. Nothing is deployed. The implementation approximates Apple's documented design behavior; it does **not** claim pixel-identical iOS rendering.

## Version 0.7: verification, contracts, context and a menu morph

The nine studies keep the accepted material. Each mounted surface is compared
against 0.6.6 on its own; see `docs/VERIFICATION.md` for the method and for a
rim regression that an earlier whole-stage comparison missed. What changed is
the library around them:

- **One command verifies a clean clone:** `npm ci && npm run verify`. The browser
  suites start their own server and scratch Chrome. CI runs the same steps.
- **Two renderers, clearly labeled.** `createSurfaces` (`/surface`) is active;
  `createGlass` stays the root entry and is also available as `/legacy`. See
  [migration](docs/MIGRATION.md).
- **Contracts.** Corner radii resolve as CSS does (zero is square); invalid
  material values fall back to the preset with a warning; `lighting` merges
  field by field; one manager owns an element. `handle.geometry` and
  `handle.material` report what was built.
- **Cheaper geometry.** Displacement is assembled from shared corner/edge tiles,
  so resizing moves filter primitives instead of re-rasterizing
  ([numbers](docs/PERFORMANCE.md)).
- **Backdrop context.** The host tells a surface what is behind it;
  small `appearance: 'auto'` surfaces switch polarity with hysteresis and all
  surfaces get bounded protection ([contract](docs/APPLICATION-MATERIAL.md#backdrop-context)).
- **`createMorphMenu`** (`/morph`): one surface that grows from a trigger into a
  menu, interruptible, with keyboard support. Example: `examples/morph.html`.
- **Real engines.** Firefox and WebKitGTK are driven directly
  ([matrix](docs/ENGINES.md)); [accessibility matrix](docs/ACCESSIBILITY.md).

Still unmeasured: native iOS fidelity, Safari, any phone, any screen reader.

## Version 0.6: nine material studies

Open **[localhost:4340/](http://localhost:4340/)** after `npm run dev`.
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

See [reference recreations and integration](docs/REFERENCE-RECREATIONS.md)
for source credits, component markup and artwork/audio provenance. These are
functional local studies; the command bar has no connected AI service and
device controls do not change operating-system settings. The npm package ships
the library, declarations, documentation and retained license notices. The
showcase artwork/audio remains in this repository's `studies/` directory.

## Chat application and new material

Open **[localhost:4340/chat/](http://localhost:4340/chat/)** after `npm run dev`.
The independent ChatGPT-style concept includes a floating sidebar, navigation,
composer, contextual menus, searchable local history, temporary conversations,
attachment metadata and mobile navigation. The top-right appearance control
offers light/dark/system appearance and three canvas treatments. Replies are
clearly labeled local samples; no model API, file upload or microphone recording
is connected.

The app uses the experimental `createSurfaces` renderer. Its normalized optical
profile and shape math are adapted from **Liqui Design**, with its MIT notice
retained. Reflection, composition, component tuning and the framework-independent
lifecycle are maintained here. It exposes actual peak displacement in pixels,
separates tint from refraction, and gives each control group one optical surface.
The original `createGlass` renderer remains available for comparison.

Read the [comparative study](docs/WEB-REFERENCE-STUDY.md) and
[application material API](docs/APPLICATION-MATERIAL.md). Chromium receives
refraction; Safari/Firefox receive CSS frost. Native iOS parity remains unmeasured.
Run `node tests/chat.browser.mjs` against a scratch Chrome CDP session on port
9224 for UI flows and live-DOM optical pixel comparisons.

### Credits and reused code

- **[Liqui Design](https://github.com/leefanv/liqui-design)** by Fan Li — MIT.
  `lib/surface-optics.js` adapts the profile lookup and shape-field functions from
  [this source revision](https://github.com/leefanv/liqui-design/blob/13ca7af2c7212dbaba0420ecf381dbc8b6397c0e/packages/glass/src/LiquiGlass.tsx).
  The [copyright and license](docs/licenses/liqui-design-MIT.txt) ship with the
  package. Our changes are documented in the source header.
- **[rdev/liquid-glass-react](https://github.com/rdev/liquid-glass-react)** —
  reference for live-DOM displacement, foreground separation and pointer lighting;
  no implementation copied in this revision.
- **[Liquid Glass Studio](https://github.com/iyinchao/liquid-glass-studio)** —
  reference for shared geometry, separate transmission/lighting and optical-stage
  debugging. Its GPU renderer is not bundled here.
- **[Liquid Glass Design](https://liquidglassdesign.com/)** — visual references
  and discovery of Liqui. Gallery artwork is not redistributed in the app.
- **[Apple HIG](https://developer.apple.com/design/human-interface-guidelines/materials)**
  — functional-layer hierarchy, material use and accessibility principles.
- The OpenAI mark comes from **[Simple Icons 11.0.0](https://github.com/simple-icons/simple-icons/blob/11.0.0/icons/openai.svg)**
  (CC0). This is an independent interface concept, not an official OpenAI or
  Apple product. The wallpaper and other interface icons are original SVGs.

## Earlier renderer refinements

Version 0.3.1 focuses on the Regular material itself. Small surfaces now have a protected, diffused body and a sharper refractive shoulder. Their transmissions blend before a single shared tone transfer; a uniform backdrop stays uniform. The `liquid-27-v4` profile gives the shoulder an elliptical cross-section, so the moving highlight follows a rounded surface instead of concentrating into a thin contour. Background text is subdued even when the host supplies no density information. The CSS fallback uses the same target tone range. Resting glass has no drawn perimeter: localized reflection fades along the shoulder, with keyboard focus boundaries reserved for interaction.

This pass does not incorporate the separate menu experiments. It changes the material renderer, not the page layout, navigation behavior, or menu controller.

Optical rasters account for CSS zoom and use at least 2x sampling, capped at 8x and 2.2 million pixels per surface. Range thumbs now rest as quiet white controls; a separate bright optical layer appears only during pointer adjustment. Pointer hover uses shared lighting without filled pills. The soft scroll-edge treatment has no tint and stays inactive over uniform content.

Version 0.2 targets the design direction described at WWDC26 for iOS27: stronger content diffusion, a defined boundary, and concentrated specular highlights. These are independent browser parameters, not recovered Apple shader constants. The [research addendum](docs/RESEARCH.md#12-refinement-addendum--16-november-2026) links the Apple, optics, and rendering studies.

The new profile corrects fractional raster geometry, separates coherent backdrop diffusion from sharp reflection, removes the broad external halo and duplicate tint layer, and fixes menu polarity/geometry, duplicate saved labels, focus stacking, and dark-mode scroll-edge washing. The native reference harness and comparison protocol are included in the repository; native fidelity remains unmeasured.

## Preview and verification

```sh
npm ci                # test/build tooling only; the library has no runtime dependencies
npm run dev           # http://localhost:4340  (studies), /chat/, /examples/morph.html
npm run verify        # everything below, in order
npm run check         # syntax of every module
npm run typecheck     # strict TypeScript consumer of every package export
npm test              # unit tests (optics, material, context, spring)
npm run build         # static page in dist/
npm run test:package  # pack, install into an empty consumer, import and type-check
npm run test:browser  # active suites: surface, studies, chat, morph, context, a11y
npm run test:legacy   # createGlass suites, reported separately
npm run test:engines  # real Firefox and WebKitGTK (skips an engine that is not installed)
npm run bench         # benchmark; add -- --mobile --cpu=4 for a throttled phone-sized run
```

Browser suites need Chrome or Chromium (`CHROME_BIN` overrides discovery). They
use a throwaway profile and free ports, and write logs and failure screenshots
to `test-results/`. See [verification](docs/VERIFICATION.md) for evidence and
remaining boundaries.

## Use in another app

The active studies renderer is exported from `@ankit/liquid-glass/surface`, as
shown above. The root import in the example below is the older `createGlass`
API; its menus, ranges and material descriptors are a separate implementation.
Use the explicit `/surface` import to reproduce the current studies.

The download on the showcase is a real npm package tarball. It is local and unpublished:

```sh
npm install /path/to/ankit-liquid-glass-0.7.0.tgz
```

```js
import { createGlass, Glass } from '@ankit/liquid-glass';
import '@ankit/liquid-glass/style.css';

const glass = createGlass();
glass.scan(); // mount all [data-glass] elements

// Or configure an individual element with an immutable descriptor:
const surface = glass.mount(document.querySelector('#save'),
  Glass.regular.interactive().tinted('#0046b4').sized('small')
);

// When the owning view unmounts:
glass.destroy();
```

```html
<button class="lg-button" data-glass="regular"><span>Save changes</span></button>
```

For a buildless app, copy `lib/` and import `./lib/glass.js` and `./lib/glass.css`. The library's URLs are relative; it doesn't rely on the showcase or a bundler. `scan()` is explicit and idempotent. Call it again after adding new content, or `mount()` from your framework's lifecycle. No mutation observer continually scans your application.

## Public API

| API | Responsibility |
|---|---|
| `createGlass({ root, renderer, sampleBackdrop, clarity })` | Owns material instances, observers, input feedback and SVG definitions |
| `glass.mount(element, optionsOrDescriptor)` | Adds optics without replacing semantic HTML; returns a handle |
| `glass.scan()` | Mounts descendants with `data-glass`; existing instances are reused |
| `glass.refresh()` | Re-evaluates visible geometry and backdrop context |
| `glass.setClarity(0–1)` | Tunes Regular diffusion and tone protection together; Clear keeps its own contract |
| `glass.setPreferences({ motion, transparency, contrast })` | Enables additional accessibility reductions; active OS reductions win |
| `glass.getPreferences()` | Returns the effective boolean preferences |
| `glass.setBackdropSampler(fn)` | Installs the host application's environment model |
| `glass.destroy()` | Cancels frames, removes listeners/observers/filters, restores owned decorations |
| `handle.refresh()` | Rebuilds geometry after a radius or shape change |
| `handle.configure({ appearance, size, clarity })` | Updates supported material options |
| `handle.reveal()` | Builds refraction, diffusion, tone protection, reflection and shadow together |
| `handle.setPresence(0–1)` | Reversibly materializes/dematerializes optics; the helper separately owns foreground transitions |
| `handle.setLight(x, y)` | Supplies a bounded virtual light position, e.g. from an app's opt-in motion controller |
| `handle.destroy()` | Removes this instance only |

`Glass.regular` and `Glass.clear` provide `.interactive(boolean)`, `.tinted(cssColor)`, `.sized('small' | 'large')`, `.clarity(0–1)`, and `.appearance('light' | 'dark')`. Each returns a fresh descriptor. Explicit large surfaces retain their appearance while the underlying scene changes. Clear always uses bright foreground and does not switch polarity.

The equivalent plain options are `variant`, `interactive`, `tint`, `size`, `clarity`, and `appearance`. Decorative surfaces can use `interactive: false`. Styling a surface does not make an inert div an accessible button: choose semantic HTML first.

## Components

### Button and toolbar

```html
<button class="lg-button" data-glass="regular">Continue</button>
<nav data-glass="regular" aria-label="Primary">
  <a href="/work">Work</a><a href="/notes">Notes</a>
</nav>
```

Lay out toolbars in your app CSS. Put a thin solid/translucent selected state inside the shared surface, not another `data-glass` surface. Tints are for primary actions. Verify custom tint contrast; the library cannot guarantee contrast for arbitrary colors you choose.

### Search field

```html
<label for="search">Search your collection</label>
<div class="lg-field" data-glass="regular">
  <input id="search" type="search" placeholder="Find a note…">
</div>
```

Native input behavior stays intact. Search logic belongs to your app. The showcase supplies a live-filtering catalog, clear control, results count, and empty state.

### Materializing action menu

```js
import { createGlassMenu } from '@ankit/liquid-glass';
const menu = createGlassMenu(glass, trigger, panel);
// menu.open(), menu.close(), menu.destroy()
```

```html
<button id="trigger" data-glass="regular">More</button>
<div id="panel" class="lg-menu" hidden>
  <button role="menuitem">Duplicate</button>
  <button role="menuitem">Archive</button>
</div>
```

Mount the trigger before the helper. Place the panel at document level so ancestor transforms cannot intercept its fixed positioning. The panel inherits the trigger’s resolved appearance and settles below its toolbar (or above when space requires). A 240ms, four-percent lift keeps the final optical radius fixed; the foreground remains unscaled. Opening and closing can reverse mid-flight. The helper does not simulate a shared glass union or a full trigger-to-menu geometry morph. Arrow keys, Home/End, Escape, outside click, Tab dismissal, action dismissal, focus return, resize, and scroll dismissal are handled. The app still owns actions. Destroy component helpers before destroying the material manager.

### Range and switch

```html
<label for="intensity">Intensity</label>
<div class="lg-range"><input id="intensity" type="range" min="0" max="100" value="60"></div>
<label class="lg-switch">
  <input type="checkbox" role="switch" aria-label="Reduce motion"><span></span>
</label>
```

```js
import { createGlassRange } from '@ankit/liquid-glass';
const range = createGlassRange(glass, document.querySelector('#intensity'));
// Native input events remain yours. Call range.update() after programmatic changes.
// range.destroy() removes the additional thumb.
```

The range is native, with a solid white thumb and a separate optical layer active only during pointer adjustment. Keyboard focus uses an explicit modality cue. For a switch, call `createGlassSwitch(glass, input)` to add a temporary lens to its thumb during direct manipulation. It returns a `destroy()` method. The native checkbox continues to own state and keyboard behavior. Both thumb treatments approximate the platform animation rather than reproducing its private simulation.

## Environment adaptation

The SVG filter visually refracts the **live** DOM behind the surface in the enhanced renderer. Foreground labels are separate. Deciding how to adapt color/shadow is a different problem: the browser doesn't expose arbitrary final composited page pixels to ordinary JavaScript.

Provide a sampler for your content:

```js
const glass = createGlass({
  sampleBackdrop(rect, element) {
    // Query YOUR scene, canvas, image analysis, or declared surface metadata.
    return { luminance: 0.72, density: 0.15, color: [170, 185, 215] };
  }
});
```

Luminance and density are 0–1; color is sRGB 0–255. Hysteresis prevents polarity flicker. Small Regular surfaces adapt light/dark; large surfaces keep their selected polarity. Unknown backgrounds default to a protected light Regular surface. Clear intentionally ignores polarity adaptation.

### Actual DOM sampling, when supported

```js
import { createDOMBackdrop } from '@ankit/liquid-glass';
const backdrop = createDOMBackdrop(contentElement, {
  background: '#f1f2f5',
  onUpdate: () => glass.refresh()
});
// Returns null when HTML-in-Canvas isn't available.
// It reparents this explicitly owned content element into a drawable canvas.
glass.setBackdropSampler((rect, el) => backdrop?.sample(rect) ?? fallbackSample(rect, el));
// On teardown: backdrop?.destroy();
```

The parent must have a definite size and positioned layout; the registered subtree fills that parent. This opt-in adapter is for a controlled decorative scene. It is not an adapter for interactive application roots. It preserves the real DOM subtree and uses the browser's `drawElementImage()` rendering. It caches an 80×48 readback on paint, then samples local regions for luminance/detail/color. `ready` and `error` report whether a real draw succeeded. Capture/readback failure immediately restores the visible source DOM and disables sampling; `error` retains the reason. Keep content origin-clean or use the fallback sampler. The showcase uses it for the optical experiment, with metadata for its other scenes.

The adapter uses 2D DOM rendering. It is not a WebGPU shader implementation. Chrome's newer APIs can feed WebGL/WebGPU textures too; that path needs a separately validated compositor and geometry/hit-test integration.

## Rendering, preferences, and honest boundaries

- **Enhanced:** verified in Chrome 157: live SVG backdrop displacement, geometry-derived lighting, uniform source scattering before refraction, light/dark tone mapping, proximity illumination, press feedback, materializing menu.
- **Fallback:** force with `createGlass({ renderer: 'css' })`. Safari/Firefox get blur, fill, light, and semantic interactions. SVG backdrop URL support cannot be inferred from CSS parsing alone. Native Safari/iOS device validation has not been performed.
- `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`, and forced colors are respected where the browser exposes them. Application reductions are additive. Native OS haptics and private accessibility settings are not available to this library.
- Device-motion input is intentionally not requested automatically. An application can request permission in a user gesture, then drive `handle.setLight()`; pointer feedback is the default.
- Geometry changes generate maps. Pointer changes reuse cached normals. Idle surfaces do not run a continuous animation loop. Pixel resolution is capped to limit large-panel cost.
- Set the same radius on all corners. Elliptical or asymmetric border radii, arbitrary SVG silhouettes, nested backdrop roots, and overlapping glass require separate renderer work.
- Use a stable `border-radius` for optical geometry. A CSS transform changes the composited shape; call `refresh()` after changing the actual geometry.
- Transmission assumes an opaque composited backdrop. The enhanced path normalizes capture alpha at its output to prevent lower/right capture-edge dimming. Truly transparent backdrop roots require a separately validated compositor.
- Do not put `opacity`, `filter`, or `mask` on ancestors casually: they can establish a backdrop root and change what the material sees.
- This library's current motion is a tuned approximation. It doesn't simulate incompressible fluid, a shared native glass union, physical caustics, or Apple's private lighting environment.

## Framework lifecycle

Use one manager per functional region. In React, Vue, Svelte, or another framework, create it after the host nodes mount, mount through element refs, and destroy helpers then the manager on unmount. Avoid rendering generated optical children through your framework. A React hook example is provided in `docs/INTEGRATION.md`; no framework runtime is bundled.

## Files

- `lib/`: reusable engine, optics, immutable material descriptors, optional DOM sampler, CSS, TypeScript API.
- `index.html`, `app.css`, `app.js`: the single showcase page.
- `assets/`: original SVG artwork and the local installable package.
- `docs/LIQUID-GLASS-DESIGN-RESEARCH.md`: consolidated current material research and design decisions.
- `docs/RESEARCH.md`: chronological study and implementation history.
- `docs/VERIFICATION.md`: completed checks and known gaps.
- `tests/`: optical invariants, TypeScript consumer, browser interaction checks.

To create a fresh package: `npm pack --pack-destination assets`. No publish command is required.
