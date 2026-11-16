# Legacy `createGlass` API

The older renderer behind the package root and `/legacy`. It is maintained and
tested separately from `createSurfaces`; see [migration](migration.md) for how
the two relate. New work should start from the [surfaces guide](surfaces.md).

## Installing and mounting

The active renderer is exported from `@ankit/liquid-glass/surface`
([surfaces guide](surfaces.md)). The root import in the example below is the older `createGlass`
API; its menus, ranges and material descriptors are a separate implementation.
Use the explicit `/surface` import to reproduce the current studies.

The download on the showcase is a real npm package tarball. It is local and unpublished:

```sh
npm install /path/to/ankit-liquid-glass-0.8.0.tgz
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

## API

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

Use one manager per functional region. In React, Vue, Svelte, or another framework, create it after the host nodes mount, mount through element refs, and destroy helpers then the manager on unmount. Avoid rendering generated optical children through your framework. A React hook example is provided in `docs/guide/integration.md`; no framework runtime is bundled.
