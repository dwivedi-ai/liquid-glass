# Application material: experimental surface API

The chat prototype at `/chat/` and the nine studies at `/` use `createSurfaces`.
The former `/studies/` route redirects to the homepage. This renderer is separate
from the legacy root `createGlass` API. This is an independent web interpretation, not a recovered Apple shader
or a claim of native parity. The [reference recreation guide](REFERENCE-RECREATIONS.md)
documents the working components, source designs and example assets.

## Usage

```js
import { createSurfaces } from '@ankit/liquid-glass/surface';
import '@ankit/liquid-glass/surface.css';

const surfaces = createSurfaces(); // mounts existing [data-surface] elements
surfaces.scan(); // idempotent; call after adding more elements
const composer = surfaces.mount(document.querySelector('#composer'));
composer.configure({ material: { blur: 3, tint: 0.25 } });
composer.refresh(); // recompute geometry after a layout change
// Remove one surface before deleting/replacing its DOM:
composer.destroy(); // equivalent to surfaces.unmount(element)
// When the app unmounts:
surfaces.destroy();
```

```html
<form id="composer" data-surface="composer" style="border-radius:30px">
  <label for="message">Message</label>
  <textarea id="message"></textarea>
  <button>Send</button>
</form>
```

The app owns layout, typography and semantic controls. The renderer adds only
decorative children. Avoid additional glass inside a shared surface. Use a
uniform circular CSS radius; superellipse clipping is not enabled in the app
even though the adapted geometry can represent it. For a buildless app, copy
`lib/` and use relative imports. No React runtime or remote asset is required.

## Presets

| Kind | Shoulder | Requested peak displacement | Base blur | Base tint |
| --- | ---: | ---: | ---: | ---: |
| control | 10px | 5px | 1.5px | 0.18 |
| composer | 19px | 12px | 2px | 0.20 |
| sidebar | 22px | 11px | 12px | 0.35 |
| panel | 18px | 9px | 12px | 0.60 |
| media | 28px | 21px | 0.7px | 0.045 |
| ink | 17px | 11px | 9px | 0.38 |
| lens | 23px | 16px | 1.2px | 0.06 |
| notice | 17px | 9px | 10px | 0.13 |

These are authored recipes, not Apple's material constants. `media` and `lens`
also request 0.6px and 0.35px of channel dispersion respectively, with reflection
opacity 1. `ink` uses reflection opacity 0.85; `notice` uses 0.95. Other presets
have zero dispersion and inherit the CSS reflection treatment. Media/lens use a
smaller tint lift (0.035) to preserve the backdrop's contrast.

The shoulder is constrained by radius and element height. Actual displacement
is bounded to 85% of that shoulder and exposed in `data-surface-displacement`.
It is a pixel movement, not an index of refraction or physical thickness.

```js
const surfaces = createSurfaces({
  root: document.querySelector('#application'),
  renderer: 'auto', // 'css' forces the fallback
  materials: {
    composer: { displacement: 10, shoulder: 18, blur: 3, tint: 0.25 },
  },
});
```

`materials` overrides tune the application at creation. Per-element options
override those recipes and can be updated without rebuilding the manager:

```js
const lens = surfaces.mount(document.querySelector('#lens'), {
  kind: 'lens',
  appearance: 'dark',
  material: { displacement: 14, dispersion: 0.3, reflection: 0.9 },
});
lens.configure({ material: { blur: 2 } }); // merges existing local overrides
```

`mount()` is idempotent: mounting an existing element returns its original handle.
Use `configure()` to change its options. `scan()` mounts descendants marked with
`data-surface`; if the configured root itself is a surface, mount it explicitly.
`refresh()` updates all mounted surfaces; hidden/offscreen geometry is deferred
until visible. Call `scan()` after inserting new nodes and `unmount()` before
replacing them. Destroyed handles are inert; a destroyed manager cannot mount.

Use `data-surface-appearance="light"` or `"dark"` to set the local palette.
Appearance is host-selected, not inferred from background pixels. CSS properties
`--surface-blur`, `--surface-tint` and `--surface-fill` adjust diffusion/fill
without rebuilding a map. The chat increases protection when conversation text
scrolls behind the composer. Large surfaces retain the selected light/dark
appearance; they do not flip polarity as someone reads.

The chat overrides the composer preset to 0.65px blur and 0.035 base tint at
rest, with `--surface-tint-lift: .055`. Its empty height is 104px. In conversation,
5px blur and 0.24 light / 0.40 dark tint protect scrolling text. This refinement
uses the transparent-center treatment in Rener Aljustyo's
[Music Player Liquid Glass](https://liquidglassdesign.com/gallery/music-player-liquid-glass)
as a visual reference. The reference artwork is not included in the app.

## Rendering

1. A stable CSS plane applies blur and saturation independently of SVG decoding.
2. A displacement plane uses Liqui's adapted normalized shoulder profile. An
   optional RGB split samples the backdrop at three slightly different offsets;
   it does not paint a rainbow border.
3. A separate tint gradient protects the foreground without a high fixed tone
   floor that erases the backdrop's contrast.
4. A DPR-aware canvas paints directional reflections and restrained opposite-side
   shading. There is no uniform perimeter stroke or duplicated CSS bevel.
5. Semantic foreground HTML stays sharp.

Reflection and refraction use the same rounded shape field; the highlight is
much narrower than the refracting shoulder. Pointer movement changes the light,
and contact illumination follows the interaction. Large text-entry surfaces
do not squash when their children are pressed.

SVG channel transfer decodes map byte 128 to exactly 0.5, avoiding a small
unwanted translation across the flat interior. Raster sampling accounts for
fractional layout dimensions. Geometry is measured before transforms.

Maps rebuild when geometry or optical parameters change, not on pointer frames.
Same-size refreshes reuse the active map; profile lookup tables are shared. A
bounded module cache shares geometry rasters (up to 12 entries / four million
pixels); each surface owns its SVG filter and reflection canvas. Rasterization
is capped at 1.8 million pixels per surface and 3x sampling. Very large surfaces
can fall below 2x because the pixel budget wins. A new filter decodes before
replacing its predecessor; stale filters are removed. The manager owns observer
and listener cleanup and restores the attributes/styles it changed on unmount.

## Reusable behavior

Import `@ankit/liquid-glass/components` and `@ankit/liquid-glass/components.css`
for the player, segmented selector, toggle and dismissible-list controllers.
They work independently of the optical renderer: native buttons, inputs and
audio keep their semantics. Each controller exposes `destroy()`. See the
[complete hooks and examples](REFERENCE-RECREATIONS.md#component-integration).

## Accessibility and boundaries

- Use native controls and supply keyboard behavior. Decoration does not give a
  generic element button semantics. The app separates pointer and keyboard focus.
- Reduced transparency removes backdrop filtering and makes the fill opaque.
  Increased contrast adds an edge; forced colors removes optical decorations.
  Reduced motion stops pointer lighting and app entrance/press motion.
- Full SVG backdrop refraction is verified in Chromium. Safari/Firefox use CSS
  blur/tint/reflection, which is a fallback, not equivalent iPhone rendering.
- Live DOM is sampled by browser backdrop filters. JavaScript does not read
  arbitrary page pixels. The host supplies appearance and content context;
  automatic luminance adaptation is not implemented in this experimental API.
- Optional channel dispersion is an artistic screen-space approximation, not
  wavelength-resolved optics. No shared-shape merging, caustics, device-motion
  lighting, native material adaptation or physical volume tracing is claimed.
  Studio remains a reference for further experiments with owned image textures.

## Provenance

`surface-optics.js` adapts Liqui Design's profile lookup and shape field, MIT
©2026 Fan Li. Its header identifies the exact revision and our changes. The
[MIT notice](licenses/liqui-design-MIT.txt) ships with the package. Reflection,
DOM lifecycle, presets, wallpaper and application code are maintained here.
The [reference study](WEB-REFERENCE-STUDY.md) distinguishes reuse from inspiration.

## Directional lighting controls (v0.6.1)

`material.lighting` optionally adjusts the existing canvas reflection plane:
`highlightStrength` (0–2, default 1), `edgeStrength` (0–1, default 0),
`edgeColor` (RGB bytes), `bounceStrength` (0–2, default 0.23), and `bounceColor`
(RGB bytes, default white). Values are independent artistic controls, not
measured optical constants. Default rendering is unchanged.

The tinted-action study places absorption on the light-facing outer shoulder
and its reflection just inside it; the opposite normal receives the colored
bounce. Both derive from the same shape distance and normals as refraction.
There is no rectangular shadow kernel, inset box bevel, or uniform perimeter
stroke. Changing only lighting repaints the reflection without rebuilding the
backdrop displacement map. This is an optional local material treatment, not
an instruction to add an outline or shadow around every glass element.
