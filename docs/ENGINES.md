# Engine matrix

Recorded 17 November 2026 on Fedora Linux (x86-64). Reproduce with
`npm run test:browser` (Chrome) and `npm run test:engines` (Firefox, WebKitGTK).
Raw results: [`engines/matrix.json`](engines/matrix.json); captures in
[`engines/`](engines/).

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
