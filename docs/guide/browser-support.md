# Browser support

## Current renderer selection

`surfaces.renderer` reports the base path for undeclared surfaces. In automatic
mode Chromium uses live refraction. Gecko and WebKit start with CSS and report
`surfaces.mirror === true`. Inspect each surface's `data-surface-renderer` for
the enhanced path (`refractive`, `mirror` or `svg`) and `data-surface-ready`
for filter readiness.

WebKit puts a declared ancestor's CSS background in a local SVG
`foreignObject`. Blur and displacement share the surface's coordinates.
Use `renderer: 'svg'` to exercise this path explicitly. A non-ancestor source
or an overlay needs live content, so WebKit uses CSS there. The host can
force `renderer: 'css'` across all surfaces.

In Firefox, a surface can name one additional live element by ID. Keep the
overlay outside the surface and its ancestors to avoid capturing the glass
itself. Both sources must exist when the surface mounts.

```html
<div id="wallpaper"></div>
<div id="feed">…</div>
<form data-surface="composer" data-surface-backdrop="#wallpaper"
      data-surface-overlay="feed">…</form>
```

The chat uses the scrollport as the overlay. It estimates density from the
area of message blocks behind the composer and supplies theme-based luminance
to `setContext()`. This adapts blur and tint even on the CSS path.

### Rendering checks on Linux

The [before and after captures](../evidence/adaptive-surfaces.png) show the
WebKit stripe fixture, the Firefox composer over a scrolling reply and a
Chrome press near the top edge. In the engine matrix run through Playwright,
setting displacement to zero changed 30% of shoulder pixels and 0% of centre
pixels in both Firefox 142 and WebKit 26.0. This isolates refraction from blur.
Plain CSS backdrop blur was unavailable in these two headless builds.
Safari on macOS and iOS remains untested.

Against the 0.8.0 checkout at 1200 × 820 with transitions and animations
disabled, each of the 22 resting study surfaces matched pixel for pixel in
Chrome 156 and Firefox 142. In WebKit, the following percentages of pixels
inside each surface's bounding box changed by more than 15 red-channel levels.
These measure the scope of a visual change, including diffusion.

| Study | WebKit change by surface |
| --- | --- |
| Music | Player 10.55% |
| Navigation | Form 17.69%, close 4.32% |
| Controls | Rotation 42.09%, mirror 16.85%, focus 21.85%, bell 24.66%, layout 29.30% |
| Notifications | Clear 2.81%, cards 1.79%, 1.78%, 2.02%, 2.37%, filters 4.02%, settings 3.75% |
| Note | Send 4.61% |
| Composer | Form 1.73%, send 69.27% |
| Photo | Compare 0%, editor 1.24% (both use CSS) |
| Timer | Timer 0% |
| Map | Route card 0% (CSS) |

## Historical base renderer matrix

Recorded 17 November 2026 on Fedora Linux (x86-64). Reproduce with
`npm run test:browser` (Chrome) and `npm run test:engines` (Firefox, WebKitGTK).
Raw results: [`engines/matrix.json`](../engines/matrix.json); captures in
[`engines/`](../engines/).

**Not tested: Safari on macOS, Safari on iOS/iPadOS, any Apple device, Chrome on
Android, any phone.** WebKitGTK is a Linux port of WebKit. It shares the engine
with Safari but not its graphics stack, fonts or platform behavior, so its
results are not Safari results.

| | Chrome 157 (headless) | Firefox 160 (headless) | WebKitGTK 2.54.2 (headless compositor) |
| --- | --- | --- | --- |
| Renderer chosen by `auto` | `refractive` | `css` | `css` |
| `CSS.supports('backdrop-filter', 'url(#f)')` | true | **true** | **true** |
| A forced SVG backdrop filter actually renders | yes, 30% of shoulder pixels change | **no, 0.0%** | **no, 0.0%** |
| Forcing it blanks or hides the control | n/a | no (identical to CSS path) | no (identical to CSS path) |
| `backdrop-filter: blur()` on a plain element | renders | **does not render in this headless build** | renders (stripe range 157 → 39) |
| Displacement, dispersion | yes | none | none |
| Tint, reflection canvas, touch light, press scale | yes | yes | yes |
| All 22 study surfaces laid out, visible, with optics | yes (studies suite, 58 checks) | yes | yes |
| Pointer toggle, press/release light | yes | yes | yes |
| Keyboard: dialog Enter/Escape; Space on Send lights only Send | yes | yes | yes |
| Focused composer: no outline, no box shadow | yes | yes | yes |
| 390 px layout: no horizontal overflow | yes | yes | yes |
| Morph menu: open, arrows, Escape + focus return, mid-flight reversal | yes (25 checks) | yes | yes |
| Checks | surface 25, studies 58, chat 27, morph 25, context 13 | 23 / 23 | 23 / 23 |

## What this establishes

- **The engine check stays, and now we know why.** Firefox and WebKitGTK both
  *parse* an SVG filter reference in `backdrop-filter` and then draw nothing.
  Script cannot read backdrop pixels, so there is no in-page way to tell
  "parsed" from "rendered". `createSurfaces` uses UA-CH brands when present and
  the user-agent string otherwise. `renderer: 'refractive'` exists for a host
  that has verified its own engine; on these two engines it is harmless but
  useless.
- **Enhancement levels.** *Refractive* (Chromium): displacement, optional
  dispersion, diffusion, tint, reflection. *CSS*: diffusion, tint, reflection,
  same geometry, same interaction and semantics. *Reduced transparency /
  forced colors*: opaque fill or system colors, no optical layers.
- **No blank filters or disappearing controls** were found in either engine.

## Refraction in Firefox: the mirror renderer

Firefox parses `backdrop-filter: url(#filter)` and draws nothing, so before 0.8.0
every Firefox user saw tint, diffusion and a rim highlight with no refraction: a
transparent panel with a light edge. Firefox does apply an SVG filter to an
ordinary element, so a surface whose host names its backdrop is now rendered by
copying that backdrop into the surface, registered to the real one, and
displacing the copy with the same tile filter Chromium uses.

Declare the backdrop one of three ways:

```html
<div class="stage" data-surface-backdrop-root>   <!-- this ancestor's CSS background -->
  <button data-surface="lens">…</button>
</div>
<button data-surface="lens" data-surface-backdrop="#feed">…</button>
```

```js
surfaces.mount(element, { kind: 'lens', backdrop: stageElement });
createSurfaces({ backdrop: '.wallpaper' });   // one default for every surface
```

Name the element that actually paints what is behind the glass. A stage whose
picture is a child `<img>` or `<svg>` has only a flat colour as its own CSS
background; marking the stage would put that flat colour in the glass, so the
surface names the image instead (the photo editor and map studies do this).

Measured in Firefox 160 (`npm run test:engines`, 30/30): the shoulder refracts,
the centre stays clear, the copy coincides with the real backdrop within 0.5 px
(`engines/firefox-lab-mirror.png`, `engines/firefox-music-mirror.png`,
`engines/firefox-controls-mirror.png`). All nine studies declare their stage.

Limits, all by construction rather than tuning:

- An **ancestor** backdrop contributes only its own CSS background layers. Its
  pseudo-elements and other children (captions, decorative shapes, a parent
  glass surface's tint) are not in the copy.
- A **non-ancestor** backdrop (a feed, a video, an image element) is mirrored
  live with Gecko's `-moz-element()`. No other engine has an equivalent. The
  element's own `filter` and `opacity` are reapplied to the copy, so an
  adjusted photo looks the same through the glass
  (`engines/firefox-photo-editor-mirror.png`).
- The copy follows resize, class and style changes, CSS transitions on the
  backdrop, and scrolling. A surface that is moved by a transform without a
  resize needs `handle.refresh()`.
- `background-attachment: fixed` and a non-default `background-origin` on the
  backdrop are not reproduced.
- Surfaces without a declared backdrop keep the CSS path, as before.
- The HTML mirror misaligned the filter in WebKitGTK 2.54
  (`engines/webkit-lab-mirror-not-selected.png`). Only Gecko selects that
  path automatically. `renderer: 'mirror'` forces the HTML path.

## Differences and open problems

- **Firefox diffusion is unverified.** In this headless Firefox, backdrop blur
  does not render even for a bare `div`, so every Firefox capture shows
  tint-and-reflection glass with a sharp backdrop. Whether windowed Firefox with
  GPU compositing blurs correctly was not tested here.
- **Consequence, visible in `engines/firefox-morph-open.png`:** where blur is
  missing, page text shows through the open morph menu and collides with its
  labels. The library cannot detect a non-rendering blur. A host that must
  support such an environment should pass a backdrop context with high
  `density` (more tint) or use a more opaque recipe. This is not fixed.
- WebKitGTK blurs more strongly than Chrome at the same radius, and tint
  differs by a few levels. Not calibrated.
- Headless Firefox reserves a classic scrollbar; layouts shift by a few pixels.
- Both drivers pin a light color scheme; dark-scheme rendering in these engines
  was not captured. No assistive technology was run in any engine.
