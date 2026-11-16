# Verification record

16 November 2026. This is a local web implementation, not a native-iOS parity certification.

## v0.8.0 Firefox refraction, contact light, repository layout

17 November 2026. Chrome 157, Firefox 160 and WebKitGTK 2.54.2 on Fedora Linux.

| Check | Result |
| --- | --- |
| `npm run verify` (syntax, links, types, unit, build, package, browser) | passes; surface 32, studies 58, chat 27, morph 25, context 13, a11y 16; unit 25 |
| `npm run test:legacy` | material 19, menu 19, range 15 |
| `npm run test:engines` | Firefox 30/30, WebKitGTK 24/24 |
| Packed tarball | 75 kB, 39 files: `lib`, guides, licenses |

What changed and how it was checked:

1. **Rim highlight through rounded corners** (regression from the 0.7.0 tile
   renderer). Described under "Visual baseline" below.
2. **Firefox had no refraction.** It parses an SVG backdrop filter and draws
   nothing, so glass there was a tinted panel with a light edge. Surfaces with
   a declared backdrop now refract through the mirror renderer
   ([browser support](../guide/browser-support.md)). In real Firefox the
   shoulder pixels change with the filter and the centre does not, and the
   copied backdrop is within 0.5 px of the real one
   (`engines/firefox-lab-mirror.png`, `engines/firefox-music-mirror.png`).
   WebKitGTK draws the same path wrongly, so it is not selected there.
3. **Contact light and release.** The press light starts at the contact point
   and spreads (reach 16% to 190% over animated frames, monotonic), follows
   the pointer, and fades in place on release; glass buttons settle with a
   small overshoot (measured peak scale 1.004). Reduced motion shows the light
   with no animation and no scaling (`evidence/contact-light-start.png`,
   `evidence/contact-light-spread.png`).
4. **Repository layout.** Showcase in `site/`, documentation split into guide,
   development and research, relative links checked by
   `npm run check:links` (118 links).

**Not established by this release:** that the press and release motion matches
Apple's. It follows the publicly described behaviour (light from the point of
contact, a soft settle) and was not measured against a device; no Apple timing
or shader constants are used. Element backdrops (`-moz-element`) are checked in Firefox on the photo
editor and the chat composer; a first version of the mirror path showed the
photo editor as a flat dark panel because the stage's own background is a
plain colour, which is why those surfaces now name the image.
Windowed Firefox was not captured; the Firefox results are from the headless
build.

## v0.7.0 reproducible verification and library hardening

17 November 2026, Chrome 157 on Fedora Linux unless stated. Reproduce with
`npm ci && npm run verify`, then `npm run test:legacy` and `npm run test:engines`.

| Check | Result |
| --- | --- |
| Syntax (`npm run check`) | all modules parse |
| Types (`npm run typecheck`) | 4 strict consumer fixtures, every export |
| Unit (`npm test`) | 25 pass |
| Packed tarball in an empty consumer | 13 exports resolve; fixtures compile against the installed package |
| Active browser suites | surface 25, studies 58, chat 27, morph 25, context 13, a11y 16 |
| Legacy `createGlass` suites | material 19 (1 check retired with the landing page), menu 19, range 15 |
| Retired | `tests/legacy/landing.browser.mjs`: its page was removed in 0.6.3; never run |
| Firefox 160, WebKitGTK 2.54.2 | 23 / 23 each ([matrix](../guide/browser-support.md)) |
| CI | workflow committed; **not yet run on GitHub** (branch not pushed) |

Defects demonstrated and fixed, each with a regression check:

1. `border-radius: 0` became a 24 px optical radius inside a square clip.
2. `NaN`/`Infinity` material values produced `NaNpx`, an invalid backdrop
   filter and a vanished surface.
3. A partial `lighting` update dropped the other lighting fields.
4. Two managers could stack two sets of optical layers on one element.
5. A parent surface stayed lit at its last hover point under a nested lens.
6. Legacy range thumb had no keyboard focus ring.
7. `./optics` shipped without type declarations.
8. Forced colors: the circular Send had no boundary. Notice dismiss: 36 px hit area.

Evidence: [`evidence/`](../evidence/) (before/after captures, contrast report),
[`perf/`](../perf/) (benchmark JSON), [`engines/`](../engines/).

Visual baseline: all nine study stages at 1440 px and 390 px were compared
against the previous renderer after the tile change; at most 0.23% of pixels
differed. **That comparison was too coarse and hid a visible regression.** The
tile change painted the rim highlight only in thin strips along the bounding
box, so the highlight was missing wherever a rounded corner carries it away
from both edges: a notch in the lit corner of every capsule, circle and panel
(`evidence/rim-corner-before.png`, `evidence/rim-dismiss-before.png`). A
whole-stage percentage cannot see a defect a few hundred pixels large.

Fixed by giving each corner a radius-sized block of the reflection band
(`evidence/rim-corner-after.png`, `evidence/rim-dismiss-after.png`), with a
surface check that walks the lit corner arc of a capsule, a circle and a panel
and fails on any gap (alpha 0 at 215–220° before; at least 46/255 after).
Every mounted surface on the studies page was then clipped and compared with
0.6.6 individually at 2x: 17 of 22 are within 20 levels on every pixel, and the
other five differ on at most 0.31% of their pixels, along the refracting
shoulder over high-contrast media, with no visible difference side by side.

**Not established:** native iOS fidelity (no Mac or device; the Swift fixture is
still uncompiled), Safari, any phone or real-device performance, any screen
reader, Firefox backdrop diffusion (does not render in the headless build
used), universal contrast compliance.

## v0.6.6 handoff audit

- Separated keyboard press state from the geometry-cache key. Press/release
  followed by a same-geometry refresh now retains the active optical filter.
- All 58 studies browser checks, 11 optical tests and syntax checks pass.
  The new browser check compares the filter URL before and after keyboard use
  and refresh, rather than only counting filters after replacement.
- [Claude handoff](handoff.md) records confirmed limitations separately
  from untested cases and proposed enhancements, with acceptance criteria and
  the exact continuation prompt. README identifies the active `/surface` export
  and the separate legacy root export.

## v0.6.5 notification foreground correction

- Transaction direction arrows now appear as complete foreground badges at the
  lower corner of the coin; the previous negative z-index hid most of each arrow.
- Dismiss controls sit inside their cards, with reserved header space. All four
  desktop controls were measured inside their owning card bounds. Desktop hover
  and the 390px phone layout were inspected visually.
- Syntax checks and all 57 studies browser checks pass, including dismissal,
  filtering, restore and mobile overflow. Material parameters are unchanged.

## v0.6.4 microinteraction refinement

- Press light starts at the initial contact point, including a touch without a
  preceding pointermove. The nearest optical surface owns the event; the circular
  Send does not press its composer parent. Releases are matched by pointer ID.
- Pointer exit, cancellation, focus loss and page hiding clear feedback. Native
  button keyboard holds receive centered illumination and compression; text
  entry does not. Hover no longer fades the optical Send surface.
- Compression starts in 85 ms and returns over the component's existing
  180–220 ms transition. Reduced motion removes compression and transitions.
  Reduced transparency now overrides the ready displacement layer as well as
  base diffusion; the chat regression check exposed the specificity mismatch.
- All 57 studies browser checks pass, including eight new interaction checks.
  All 11 optical tests and syntax checks pass. Desktop hover, held and released
  frames and the narrow composer were visually inspected. The optical fixture
  still changes 25% of sampled shoulder pixels, with a flat-interior mean channel
  delta of 0.00 when displacement is disabled.
- Practical lessons are recorded in [Could be helpful](../research/ideas.md).
- All 27 chat and material regression checks also pass, including reduced
  transparency, the CSS fallback, keyboard menus and live-DOM refraction.

## v0.6.3 studies promoted to the homepage

- The nine-study composition now renders directly at `/`; `index.html` is its
  canonical markup. The original landing-page markup was replaced, and its
  `app.css` / `app.js` are excluded from the static build.
- `tests/studies.browser.mjs` runs against `/` and passes all **49 checks**.
  All **11 optical tests** and syntax checks pass. The homepage was inspected
  in the browser; its image and audio paths resolve from their new document base.
- `/studies/`, `/studies` and `/studies/index.html` redirect to `/`. Browser
  checks verified that query parameters and section anchors survive the move.
- The research document now opens with the current study decisions, including
  rejected CSS perimeters/shadows, the circular send exception, and required
  interaction-state checks. Earlier investigations remain labeled history.

## v0.6.1 composer perimeter and tinted-action correction

- Computed styles confirm no CSS box shadow on the light composer, attachment,
  Search or Send controls. The focused composer has no additional outline or
  border. Action-button keyboard focus and forced-colors behavior remain.
- The green action uses directional absorption, inner reflection and colored
  bounce from the existing shape/normal field; its painted CSS bevel/glow was
  removed. Desktop and mobile screenshots were inspected.
- **49 studies checks, 27 chat regression checks and 11 optical tests pass.**
  Syntax and strict declaration checking pass. Existing optical comparisons
  retain 25%/34% shoulder change and 0.00 flat-interior mean channel difference.
- A separate lighting reconfiguration check changed 27,245 reflection-channel
  bytes, left the center transparent, and reused the existing displacement filter.
  Thus changing lighting alone does not require another backdrop map.

## v0.6 focus refinement and five additional studies

- The inner blue input outline was traced to the site's later generic focus rule.
  The library now keeps native field focus on the compound capsule/composer, with
  a neutral visible boundary and a system-color fallback in forced-colors mode.
- `/studies/` now contains nine compositions. Enrico's green action and Em's light
  ChatGPT composer join three original photo, countdown and route studies. The
  accepted shared optical renderer is unchanged.
- **47 browser checks pass** with no runtime exceptions, including the original
  flows plus field-focus geometry, local Send/Edit, composer search/attachments,
  photo treatment/brightness/compare/reset, real countdown pause/resume/completion,
  teardown without callbacks and route geometry/estimate updates.
- The new scenes were visually inspected at desktop, 390px and 320px mobile. The native
  textarea resize grip was removed, and narrow maps now fit above their card so
  the destination is not cropped away. Screenshots are in `/tmp/liquid-studies-qa/`.
- All **11 optical tests**, syntax checks and strict declaration checks pass.
  RGB shoulder pixel change remains **25%**, with **0.00** mean flat-interior
  channel difference. The new studies did not change the optical profile.
- `createCountdown` and the new component geometry are exported with the reusable
  library. Research section 17 records the source observations, CSS focus cause,
  image/control layer separation and the distinction between tint and refraction.

## v0.5 material studies and reusable components

- `/studies/` recreates the four selected references using shared `createSurfaces`
  profiles and public native-control controllers. Desktop and 390px mobile
  screenshots of all four scenes were inspected. Captures are stored locally at
  `/tmp/liquid-studies-qa/`.
- `tests/studies.browser.mjs` passes **30 checks**: real audio playback/pause,
  seeking, next-track state, shuffle/repeat, command entry and reopening, control
  toggles, dialog selection/Escape, keyboard category filtering, unread filtering,
  dismissal/restore, filter cleanup, stale-handle safety, mobile overflow,
  reduced transparency/motion and CSS fallback. No browser exceptions occurred.
- The RGB material's live-DOM stripe comparison changes **25%** of sampled
  shoulder pixels significantly. The flat interior has **0.00** mean channel
  difference against displacement disabled. This verifies real channel-separated
  lensing without translating or recoloring the flat interior; it is not an iOS
  similarity score.
- The existing chat passes **27 regression checks**; its shoulder changes **34%**
  of sampled pixels and its flat interior remains at **0.00** mean difference.
- All **11 optical tests** and JavaScript syntax checks pass. The new surface,
  component and icon TypeScript declarations pass strict checking with DOM types.
- Audio testing found and corrected missing preview-server byte-range support.
  MIME, HEAD, partial ranges, suffix ranges and unsatisfiable-range responses
  were verified. Seeking now moves the real audio element.
- Additional layout checks cover 320, 768 and 1024px. The narrow player puts
  transport on its own row; notification values stack without clipping. The 320px
  player and notification screenshots were also inspected.
- The static build includes all four studies and their assets. The v0.5.0 tarball
  installs into an isolated temporary consumer; surface/component/icon exports
  and both stylesheets resolve independently of the showcase.
- Current limits remain: Safari/Firefox use CSS fallback; arbitrary-background
  luminance adaptation and native iOS visual parity are not established. Settings
  and transactions are local examples, not integrations with the OS or a wallet.

## v0.4 chat application and adapted surface renderer

The separate `/chat/` app uses `createSurfaces`, with normalized shape/profile
math adapted from MIT-licensed Liqui Design. The original renderer remains
unchanged. Source provenance and browser boundaries are documented in
[the comparative study](../research/web-reference-study.md) and
[application API](../guide/surfaces.md).

- JavaScript syntax checks, all 11 optical tests and the static build pass.
- `tests/chat.browser.mjs` passes 27 checks in scratch Chrome 157: desktop and
  mobile layout, pointer/keyboard menu focus, response styles, sample replies,
  persistence, temporary-chat isolation, search/empty states, dialog dismissal,
  attachments/library, voice-preview disclosure, mobile drawer focus, reduced
  motion/transparency and CSS fallback. No browser runtime exceptions occurred.
- The live-DOM stripe fixture compares active displacement against the same
  surface with displacement disabled. 34% of sampled curved-shoulder pixels
  change significantly; the flat interior's mean per-channel difference is
  0.00. This establishes working edge refraction without a full-surface drift.
- Desktop light/dark, paper, menus, conversations and mobile screenshots were
  reviewed. Captures are under `/tmp/liquid-chat-qa/`. Keyboard rings in
  post-interaction screenshots are intentional; pointer-opened menus do not
  force keyboard focus styling.
- Version 0.4.0 includes the reusable `/surface` entry point, TypeScript
  declaration, stylesheet, adapted optical module and retained MIT license.

No real model connection, file analysis/upload, microphone recording or native
iPhone rendering is claimed. CSS fallback was exercised in Chromium; a new
physical Safari/iOS run has not been performed for this app.

## Current v0.3.1 material review

The active profile is `liquid-27-v4`. Small Regular surfaces mix sharper shoulder transmission with a diffused interior before one shared tone transfer. Resting CSS strokes and the uniform canvas contour have been removed. Localized reflected light defines the curved edge. The final input adjustment keeps contact illumination at the current pointer location after a press.

The tone calculation now bounds the requested floor below the ceiling. This fixes an invalid interval at maximum clarity protection and high density. The browser material suite checks 60 combinations of size, appearance, density, and clarity for increasing, finite values within the display range.

Current results and scope:

- Eight optical tests, JavaScript syntax, and static build pass.
- The material suite has 19 checks, including the tone sweep. Uniform small/large transmission has zero channel variation in the controlled gray fixture. With zero density metadata, the oversized-source-text fixture measures 186–252 in light appearance and 27–68 in dark appearance.
- The main browser suite has 40 checks, including illumination following a moved pointer after a press. Existing keyboard, accessibility, responsive layout, lifecycle, and DOM sampling checks remain in that suite.
- The edge comparison was inspected in light and dark appearances. Durable before/after captures are in [before](../research/figures/edge-dark-before.png) and [after](../research/figures/edge-dark-after.png).
- Earlier menu and range suite results below are historical; this material pass does not claim their remaining visual issues are resolved. The protected-panel candidate was not merged.

The current design and limitations are consolidated in [Liquid Glass Design Research](../research/design-research.md). Native rendering parity remains unmeasured.

## Historical v0.3 continuous transmission and control refinement

This earlier pass used profile `liquid-27-v3`. A single source-scattering/refraction/tone pipeline replaces the masked rim/center blend. Output alpha normalization fixes a remaining Chromium lower/right capture-edge band. This assumes an opaque composited backdrop; transparent backdrop roots remain outside the verified contract.

- The main browser suite (39 checks), menu suite (19), range suite (15), optical tests (8), JavaScript syntax and strict TypeScript consumer pass.
- The material suite checks physical raster density at DPR 1/1.25/1.5/2/3 and CSS zoom, protected text, focus ownership, and uniform transmission with reflection/contour/shadow isolated. On constant gray, the small surface spans one 8-bit level and the large surface zero levels; the previous masked/render-boundary implementation created an 8-level band. The protected-text fixture minimum is 167 (>145 threshold) at all tested DPRs.
- The white range thumb remains visually separate from its temporary optical child. Real pointer/keyboard tests cover no inflation, no pointer-induced focus ring, cancellation, release outside, accessibility changes, and teardown.
- Visual review includes the supplied large-lens/text case, flat paper, blue-button hover, dark menu, and active slider. Raster sizing includes effective CSS zoom and a 2x sampling floor; stronger magnification is bounded by the documented pixel budget.

Current captures: `/tmp/liquid-qa/lens-over-text-final.png`, `paper-new.png`, `tint-hover-new.png`, `hover-new-1.png`, plus `/tmp/liquid-range-active.png`. These establish specific rendering/interaction behavior, not native-iOS parity.

## v0.2.2 scroll-edge correction

Isolating the scroll-edge element reproduced the supplied dark band; hiding it removed the broad shading while retaining the navbar's small elevation shadow. The soft treatment now has no tint, is inactive over uniform scenes, and uses a restrained content-density-driven blur over busy scenes. The explicit hard-edge option remains available. Before/isolated captures: `/tmp/liquid-qa/shadow-before.png` and `shadow-isolated.png`; revised capture: `shadow-after.png`.

## v0.2.1 hover and menu sizing correction

Pointer hover no longer paints a row-shaped fill over glass. It adjusts the shared material lighting and foreground emphasis; keyboard selection uses a separate underlined, faint selection state. The hero toolbar hover fill is removed as well. Menu coordinate calculations now convert CSS zoom consistently, preventing spurious clipping at 200% zoom. Actual constrained menus retain a narrow transparent-track scrollbar and keyboard navigation scrolls the focused item into view.

The menu suite now checks transparent pointer hover, independent keyboard selection, and 200% CSS zoom. Visual captures of physical-pointer interaction at both scales are `/tmp/liquid-qa/hover-new-1.png` and `hover-new-2.png`.

## v0.2 refinement verification

Version 0.2 used the `liquid-27-v2` profile. This work addresses the supplied screenshots; functional checks and visual review are not a native similarity score.

- Eight optical/model tests pass, including finite-difference height/normal consistency, zero boundary height, identity-medium refraction, and dielectric Fresnel endpoints.
- All shipped JavaScript syntax checks and the strict TypeScript consumer pass.
- The v0.2.0 tarball installs into a fresh temporary consumer and imports its public exports without browser globals. The static build initializes with profile `liquid-27-v2` and points to the v0.2.0 download.
- 39 main Chrome integration checks pass, including saved-label ownership, actual DOM sampling, keyboard interactions, and opaque Clear under combined OS accessibility preferences.
- 16 menu checks pass: fixed optical radius, restrained 240ms lift, no foreground scaling, appearance inheritance, final placement, interrupted reversal, hover selection, runtime Reduced Motion, dismissal, and teardown.
- 13 material checks pass: fractional geometry and native map density at DPR 1, 1.25, 1.5, 2, and 3; no unprotected center holes over black lettering; single field/slider focus treatment; clarity control output. In this fixture the minimum center red channel is 178 at every tested DPR (threshold >145). This is a declared readability invariant, not a comparison with native iOS.
- The isolated backdrop failure fixture passes 19 assertions covering draw/readback/requestPaint failure, immediate visible DOM restoration, owned property restoration, retained host styles, and repeated teardown.
- Firefox's CSS fallback initializes, opens/focuses/closes menus, switches scenes, and stays within the desktop viewport. Its material screenshot was inspected; it does not receive Chromium's SVG refraction.
- Visual review covers the exact problem categories: dark menu, intermediate menu state, light/dark content boundary, large lens, saved Clear control, search focus, and range focus. The large lens now uses large-surface diffusion; the scroll scrim no longer turns white over dark surroundings.
- The comparison CLI passed seven synthetic validation cases. Native captures remain absent; its missing-reference result is deliberately not a pass. See `tests/native/` for the uncompiled SwiftUI capture harness and `docs/research/rendering-parity.md` for the protocol.

Current screenshots are under `/tmp/liquid-qa/`: `menu-final.png`, `menu-mid.png`, `boundary-final.png`, `lens-final.png`, `range-final.png`, `clear-refined.png`, and `material/dpr-*.png`. These are browser evidence, not Apple reference captures.

## Original v0.1 baseline (historical)

- **Research first:** the main research document and implementation brief were saved before the first implementation files. Relevant HIG foundation and component chapters, the supplied session transcript, current browser documentation, and Apple's three published material reference images informed the result.
- **Syntax checks:** all shipped JavaScript modules parse in Node 22.
- **Optical invariants:** six Node tests cover zero center refraction, mirrored rim offsets, finite normalized geometry, relative luminance, appearance hysteresis, stable large-surface polarity, and immutable descriptors.
- **Type contract:** a strict TypeScript consumer compiles against the public declarations.
- **Chrome 157:** 37 automated browser checks cover initialization, repeated mounting, real pointer feedback, neighbor illumination, menu focus/arrows/Escape/outside dismissal, component search/empty/clear, native range and switch keyboard input, scrolling navigation adaptation, media actions, actual DOM readback, keyboard lens movement, OS preference precedence, reduced transparency, system-setting UI, responsive layout, dark appearance, and fallback mount/destruction.
- **Sizes:** no horizontal page overflow at 320, 390, 768, 1024, and 1440 CSS pixels. A 200% CSS zoom layout check passes. This is not a complete assistive-technology certification.
- **Pixel evidence:** screenshots with displacement enabled/disabled differ at the lens perimeter (and a few fixed-nav edge pixels). In the recorded 1440px typography fixture, 178 pixels differ by more than three channel levels. The intentionally narrow rim means this count is small; it confirms active rendering, not perceptual similarity to iOS.
- **Actual DOM adapter:** Chrome reports support, successfully paints the registered HTML subtree, and returns different measured color values after changing the scene. A zero-size drawable bug found during visual review was corrected by supplying explicit source dimensions.
- **Firefox:** a real WebDriver BiDi session confirms page initialization, CSS renderer selection, graceful absence of the DOM adapter, functioning menu focus and dismissal, scene switching, and no desktop overflow. Screenshots were inspected. Firefox does not receive enhanced live SVG refraction.
- **Visual review:** desktop hero, blank material, colored material, typography refraction, dark media/Clear, component catalog, menu, build section, mobile hero, dark appearance, and accessibility settings were inspected. The initial broad highlight and excessive dark edge brightness were reduced after comparison with Apple's examples.
- **Idle observation:** Chrome's task/script metrics rounded to 0 ms across an 800ms settled interval. This supports the absence of a perpetual animation loop; it is not a mobile battery or frame-rate benchmark.

- **Package:** the 28 KB local npm tarball installs successfully into an isolated temporary consumer; its public exports import without browser globals. The static build completes and includes the package download.

## Remaining boundaries

- No physical iPhone/iPad, Safari device, VoiceOver, or native side-by-side motion recording was available. Exact Apple fidelity is **not established**.
- The optical equations, light field, tint mapping, press response, and morph timing are independent approximations. There is no shared fluid union or physically simulated caustics.
- The default page adapts from scene metadata. Its optical experiment additionally uses an actual registered-DOM sampler where supported. Arbitrary application DOM isn't automatically captured.
- The HTML-in-Canvas path is tested in the installed Chrome version. Origin-clean content is required for pixel readback. Cross-origin assets can require a conservative sampler fallback.
- The React integration is an illustrative thin adapter, not a tested React package. The framework-neutral implementation and public types are tested.
- No universal contrast claim is made for arbitrary supplied media or custom tints. System reductions and the showcased defaults were visually reviewed; consumers must validate their own content.

## Reproduce

```sh
npm ci
npm run verify          # check, typecheck, unit, build, package, active browser suites
npm run test:legacy
npm run test:engines
```

The launcher owns its server, ports and scratch browser profile; nothing needs
to be started by hand. Results land in `test-results/`. Paths such as
`/tmp/liquid-qa/` in the historical entries above refer to earlier sessions.
