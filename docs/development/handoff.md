# Status and open work

This is Ankit's private, framework-neutral glass design system. The aim is a
reusable material and interaction library, with the nine studies at `/site/` as
its examples. The chat concept is at `/site/chat/`. Improve the existing work in small,
visually verified steps; the studies are the current design baseline.

## Unreleased

WebKit can refract declared ancestor CSS backgrounds. Firefox also supports
a live scrolling overlay. The chat composer adapts to message overlap, and
presses deform the optical edge locally. See the [browser guide](../guide/browser-support.md)
and [before and after captures](../evidence/adaptive-surfaces.png).
Direct Safari testing, native calibration and neighbour merging remain open.

## Status after v0.8.0 (17 November 2026)

Since 0.7.0: Firefox refracts surfaces with a declared backdrop (mirror
renderer), the contact light spreads from the touch point, release has a soft
spring, a rim-highlight regression is fixed, and the repository is laid out as
a library (`lib/`, `site/`, `docs/guide|development|research`). Still open from
the table below: native fidelity, Safari, phones, assistive technology, gel
deformation and neighbour merging. New open items: WebKit cannot use the mirror renderer; a mirrored surface
sees one backdrop only (in the chat app, the wallpaper but not content
scrolling over it); interaction timing and the look itself are uncalibrated
against any Apple device.

## Status after v0.7.0 (17 November 2026)

Read this table first; the numbered sections below are the original brief and
are kept for their acceptance criteria.

| # | Item | Status | Where |
| --- | --- | --- | --- |
| 1 | Reproducible verification, supported API | **Done locally.** `npm run verify`; owned launcher; type and tarball-consumer checks; legacy suites rehabilitated; CI workflow committed but **never run on GitHub** | `tests/run.mjs`, `../guide/migration.md`, `verification.md` |
| 2 | Native fidelity | **Unmeasured.** No Mac or device. Matched `createSurfaces` fixture and web capture pipeline added; comparison reports `incomplete` | `tests/native/README.md` |
| 3 | Adaptive readability | **Done as a host contract**, measured on fixtures. Not automatic sensing; bounded protection does not guarantee AA | `../guide/surfaces.md`, `evidence/context-report.json` |
| 4 | Safari/Firefox | **Partly.** Real Firefox 160 and WebKitGTK 2.54.2 pass 23/23. Safari and iOS untested; Firefox blur did not render headless | `../guide/browser-support.md` |
| 5 | Motion | **Done for one morph** (`createMorphMenu`). No gel deformation, neighbour merging or light propagation | `lib/morph.js`, `examples/morph.html` |
| 6 | Performance, lifecycle | **Desktop measured and improved; phones unmeasured.** Lifecycle regression checks added | `../guide/performance.md` |
| 7 | Geometry and parameters | **Done**: contracts specified, validated and tested. Mitred square shoulders and elliptical corners are not implemented | `../guide/surfaces.md` |
| 8 | Accessibility | **Automated matrix done; no assistive technology run** | `../guide/accessibility.md` |

Next steps that need hardware or accounts this session did not have: push the
branch and watch CI; run the native fixture on a Mac; run `bench.html` on a
real mid-range phone; test Safari (macOS and iOS) and windowed Firefox; review
with VoiceOver and NVDA.

Known open problems: page text shows through the open morph menu where
backdrop blur does not render; mounting many surfaces is still one long task;
context-driven tint/blur changes are stepped rather than animated.

## What exists and what the checks establish

The active renderer is `createSurfaces` in `lib/surface.js`, exported through
`@ankit/liquid-glass/surface`. It renders live-DOM backdrop displacement in
Chromium, with separate diffusion, tint, reflection and sharp foreground.
`lib/components.*` provides native control geometry and behavior. The older
`createGlass` renderer is still the package's root export and has separate
materials, menus, ranges and backdrop experiments. They are not interchangeable.

The current checks establish browser behavior and some optical invariants. They
do not establish native iOS fidelity, universal contrast compliance, production
performance, or Safari/iPhone equivalence. The source-only SwiftUI fixture has
not been compiled or captured here. Historical checks and figures may concern
the older renderer; read their scope before using them as evidence.

## Work left incomplete

### 1. Reproducible verification and a clear supported API

**Confirmed:** the root package entry still selects the older renderer, while
the homepage and chat use `/surface`. `tests/types.ts` exercises the older API;
`npm run check` performs JavaScript syntax checks, not TypeScript compilation.
Browser scripts expect an already running server and scratch Chrome on port
9224. There is no committed CI workflow. Some older browser suites target the
retired landing-page DOM.

First make a clean clone reproducible. Add a test launcher that owns its server,
scratch browser and teardown, chooses available ports, records failures and
does not touch the user's Chrome profile. Add a type-checking consumer fixture
for every supported package export. Clearly label or migrate legacy suites and
docs. Decide a backwards-compatible API migration rather than silently changing
what the root import does.

**Done when:** a fresh clone can install, build, run the active unit/browser/type
checks and install its packed tarball in a minimal consumer. CI runs those same
checks and retains failure screenshots. No obsolete suite is silently counted
as a pass or deleted merely to make CI green.

### 2. Native fidelity calibration

**Not completed:** no controlled Apple-device comparison. The source in
`tests/native/` and `scripts/compare-reference.mjs` provides a starting point,
not results. The detailed older web material fixture uses `createGlass`; add a
matched fixture for `createSurfaces` before comparing the current library.

On a Mac, compile the native fixture against the available target SDK, verify
the API usage, and record OS/build, device, appearance and accessibility
settings. Capture matching paper, gray, black, text and media scenes at matching
geometry, scale and color space. Compare the interior, shoulder, foreground and
shadow separately. Record press/release and menu transitions as timestamped
video; a single still cannot calibrate motion.

**Done when:** a checked-in reference manifest and reports identify actual
differences and their capture conditions. Calibrate parameters against those
differences. Without Mac/device access, improve the web fixture and capture
instructions, then explicitly leave native measurements pending. Do not invent
reference captures or call a web-only metric iOS parity.

### 3. Adaptive readability in the active renderer

**Confirmed limitation:** `createSurfaces` uses host-selected appearance and
authored material recipes. It does not infer arbitrary backdrop luminance or
text density. The chat's content-state adjustments are app logic. The old
renderer has backdrop/context work that may be reusable, but is not proof that
the active renderer provides it.

Design an explicit context contract for hosts that can provide luminance,
content density and nearby color. Define stable defaults when they cannot.
Add hysteresis so small controls do not flicker between polarities. Large panels
should keep a stable appearance while improving readability. Test foreground
contrast and scroll-edge behavior over moving text, bright media and split
light/dark backgrounds. Do not claim JavaScript can freely read arbitrary DOM
pixels or bypass cross-origin restrictions.

**Done when:** recorded contrast tests and scrolling comparisons show stable,
readable content without flattening the material into a blur panel. The host
contract, fallback and limits are documented.

### 4. Safari and Firefox quality

**Confirmed limitation:** enhanced rendering is gated by a Chromium user-agent
check plus CSS feature syntax support. The CSS path is useful but does not
provide equivalent displacement. Running `?renderer=css` in Chrome tests that
branch, not the behavior of Safari or Firefox.

Run the actual engines, including Safari on iOS if available. Evaluate a more
reliable capability check, then define supported enhancement levels. Prototype
an optional image/texture renderer only if needed; a WebGL effect over an owned
texture is not a replacement for refraction of arbitrary live DOM.

**Done when:** an engine/device matrix records visual differences, functional
results and fallback screenshots, with no blank filters or disappearing controls.

### 5. Motion beyond press scaling

**Confirmed limitation:** the current material moves a horizontal light term,
uses a radial touch glow and CSS scale transitions. It does not implement
continuous gel deformation, shared-boundary merging, light propagation to
neighbors, or a continuous trigger-to-menu material morph. The native dialog
used by studies is a functional code/settings dialog, not proof of those effects.

Build one isolated trigger-to-menu example using the current renderer. Explore
interruptible motion driven by a single state model for shape and optical
parameters. Rapid reactivation and reversal must preserve position/velocity
instead of restarting unrelated animations. Keep content sharp and geometry
consistent. Introduce a spring only with measured improvement; do not add bounce
everywhere or duplicate glass layers during the transition.

**Done when:** rest, contact, hold, cancellation, reversal and reduced-motion
captures are reviewed together. Keyboard and pointer behavior remain native and
correct. The effect is reusable, not a scene-specific animation.

### 6. Performance and lifecycle hardening

**Not measured sufficiently:** real-device frame pacing, sustained memory and
large collections. Geometry caching, viewport deferral and queued reflection
painting exist, but are not a performance budget. Reflection still paints a
canvas, and displacement maps are generated synchronously.

Profile 1, 20 and 100 surfaces on desktop and a real midrange phone. Include
scrolling, repeated mount/unmount, resize, zoom, DPR changes, active pointer
movement, background tabs and large panels. Measure memory, long tasks and frame
times. Optimize the measured bottleneck before choosing workers, OffscreenCanvas
or GPU work. Preserve cancellation and teardown guarantees.

Audit ownership across multiple managers, detached roots and nested surfaces.
Add regression cases for changes to radii, display state and transforms.
The v0.6.6 handoff audit fixed one actual cache bug: keyboard state had reused
`state.key`, which belongs to geometry. `pressedKey` is now separate, with a
browser check that interaction followed by refresh preserves the filter.

**Done when:** the benchmark records device/engine and before/after results,
with repeated lifecycle tests showing bounded allocations and no stale effects.

### 7. Geometry and parameter contracts

**Confirmed scope:** the active renderer derives one radius from the top-left
corner and uses a rounded rectangle. Arbitrary corner combinations, elliptical
radii and superellipse clipping are not a supported, verified contract. Raster
budget caps can reduce effective sampling on large surfaces.

Specify and validate the supported shapes and parameter ranges. Investigate
zero radius, zero/hidden dimensions, fractional layout, zoom, CSS transforms,
NaN/Infinity, out-of-range colors and partial nested lighting updates. These are
audit cases, not all confirmed failures. `configure()` currently shallow-merges
material fields, so define whether partial `lighting` updates merge or replace.

**Done when:** invalid inputs have predictable behavior, supported shapes have
matching clipping/normal fields, and adversarial tests do not produce seams,
nonfinite values or unbounded allocation.

### 8. Accessibility and component completeness

**Partly verified:** keyboard flows, native semantics and preference branches
have browser coverage. That is not a VoiceOver/NVDA review, contrast certification,
or a touch-device audit. In particular, text entry deliberately uses a caret
without the rejected normal-mode perimeter; assess discoverability with real
assistive technology before proposing a replacement treatment.

Audit screen-reader announcements, labels, focus restoration after dismissal,
visible-only focus targets under filtering, touch targets, zoom, forced colors
and dynamic text. Explore reusable menus, popovers, tooltips and form states only
after the underlying material and focus contracts are sound. Framework adapters
should be thin and tested for mount/unmount and server-rendered hydration.

**Done when:** a written accessibility matrix records the actual input methods
tested, defects fixed and any remaining constraints. New components use the
shared system rather than private copies of the renderer.

## Design decisions to preserve

- No added CSS border, outline or box-shadow around Ask AI or the blue composer
  in ordinary resting/typing states. Moving a rejected input ring onto the whole
  capsule was also rejected. Keep button keyboard focus and forced-colors support.
- Do not simulate the glass shoulder with stacked CSS bevels, broad glows or
  continuous perimeter strokes. Use the renderer's shared geometry.
- Do not solve every contrast issue with more blur or a higher opaque tint.
- The blue Send is an explicitly requested circular glass lens. Its press must
  not illuminate the whole composer. Other inner controls remain ordinary fills.
- Notification direction badges are fully visible; dismiss controls belong
  inside the card and must not collide with time or status.
- Preserve original media/audio and all third-party notices and gallery credits.
  Private repository access is not permission to remove upstream notices or
  redistribute arbitrary gallery assets.

## Prompt to give Claude

> Work on my private repository `dwivedi-ai/liquid-glass`. This is my reusable
> glass design system; the nine studies at `/` are the accepted visual baseline.
> Read `docs/development/handoff.md`, `docs/research/ideas.md`, the opening current
> decisions in `docs/research/design-research.md`, and `docs/development/verification.md`
> before editing. Inspect the implementation and run the page in a real browser.
>
> Improve the library, not just its showcase. Start by making verification
> reproducible from a clean clone: owned scratch browser/server setup, active
> renderer fixtures, package-consumer type checks and CI. Clarify the supported
> API and migration from the older root `createGlass` export to the studies'
> `createSurfaces` API without silently breaking consumers. Audit geometry,
> parameter validation, caching, lifecycle, nested interaction ownership and
> accessibility. Fix demonstrated defects with regression tests.
>
> Then work through the handoff priorities: real Safari/Firefox testing,
> measured mobile performance, stable backdrop-aware legibility, and one
> interruptible trigger-to-menu glass morph with coherent shape and optics.
> Calibrate against controlled native captures if Mac/iOS access is available;
> otherwise build the capture pipeline and clearly mark native parity unmeasured.
> Do not invent Apple shader constants or equate passing web tests with iOS parity.
>
> Preserve the accepted material. No extra text-field/capsule perimeter, painted
> box-shadow bevel, broad glow, opaque hover pill or blur-only substitute. Keep
> the circular glass Send, sharp foreground, visible direction badges, contained
> dismiss controls and keyboard/forced-colors support. Keep all credits/licenses.
> Do not rewrite everything at once or create another independent renderer merely
> to make one demo look good.
>
> Work in small reviewable commits. For each change, show the concrete defect,
> before/after browser evidence across relevant states and backgrounds, the tests
> run and remaining limitations. Do not report visual success without looking at
> rendered output. Keep the studies functional, the docs current and the package
> installable. Keep the repository private; do not publish npm packages or deploy
> the site. Begin with the reproducible baseline and highest-impact confirmed bug,
> then continue through the priorities rather than stopping at a proposal.
