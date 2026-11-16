# Rendering parity: evidence, browser capabilities, and acceptance protocol

Research and implementation audit: 16 November 2026. Repository: `liquid-glass`,
independent of the existing personal site. The audit describes the implementation
read before this refinement pass; implementation work may subsequently resolve
individual findings. A finding is closed by a named measurement, not by deleting
it from this record.

## 1. What parity would mean

Parity must name an iOS build, device, material, component, content, interaction,
and accessibility state. Apple's public design and API documentation describes
observable behavior, not a complete rendering algorithm. Neither Snell's law,
an attractive screenshot, nor the existence of an SVG displacement map proves
equivalence to Apple's compositor.

There are four separate targets:

1. **Appearance:** silhouette, rim, transmission, scatter, highlight, shadow,
   foreground legibility, and response to background content.
2. **Behavior:** input latency, local illumination, flex, materialization,
   reversible morphing, grouping, and continuity during interruption.
3. **Integration:** live changing content, scrolling, focus, hit testing,
   accessibility, state, and compositing order.
4. **Delivery:** device pixel ratios, browsers, frame pacing, power use, and
   graceful fallback when enhanced rendering is unavailable.

An exact match on one still image establishes none of the other three. This
project currently has no matched native iOS capture set. The supplied screenshots
are evidence of defects in our candidate, not native reference images.

## 2. Why the screenshots look wrong

### Evidence and competing explanations

The first four supplied crops are available locally as:

- `/tmp/codex-clipboard-P6RiYn.png`: light capsule crossing a gray/light field;
  strong straight lower seam.
- `/tmp/codex-clipboard-tCayu4.png`: dark capsule over a light lower field;
  visibly stepped lower curved silhouette.
- `/tmp/codex-clipboard-VJXzYZ.png`: large underlying text becomes sharp strips
  at the left and lower rim while the interior is heavily protected.
- `/tmp/codex-clipboard-XxOwHe.png`: similar discontinuity over a purple field.

These are cropped images without verified browser zoom, capture DPR, or image
resampling history. Their pixel dimensions cannot establish device resolution.
The text-strip defect has a strong implementation explanation; exact ownership
of the jagged contour requires isolated render passes.

The baseline SVG graph blurs the source by only 0.3 CSS px, displaces it, and then
splits it. The rim keeps this almost sharp refracted source. The center receives
5.5 px blur for small Regular glass and a strong channel-wise transfer curve.
The branches are joined using a distance mask transitioning from 0.8 px to the
bevel width. Consequently, an underlying glyph can have a sharp, bright fragment
at the rim adjoining a much darker and softer center. This is a constructed
optical discontinuity, rather than proof of convincing refraction.

The first experiment should keep displacement unchanged while making rim
scattering and contrast protection continuous with the center. Compare the exact
same frame with: raw rim; modest rim scattering; weaker rim tone protection;
both. Measure edge contrast and rim error separately. A large global blur would
hide the symptom while destroying the intended transparent lens.

The contour has several plausible, independent defects:

| Baseline implementation | Risk | Discriminating experiment |
| --- | --- | --- |
| Geometry measured with integer `offsetWidth` / `offsetHeight` | Fractional layout and radius can disagree with the raster field | Widths ending in .00, .25, .50, and .75 CSS px at unchanged content |
| Raster density capped at DPR 2 | DPR 3/4 devices upscale the rim and normal field | Native capture DPR 1/2/3/4, inspect unscaled pixels |
| Displacement and lighting sampled on separate raster paths | Silhouette, highlight, and source boundary can disagree | Disable lighting, then displacement, then inset CSS highlights |
| 8-bit PNG displacement map | Quantization of a rapidly changing normal near the boundary | Compare higher precision GPU field with the same geometry and optical constants |
| Filter region exactly the element box | Intermediate source/filter results can be clipped | Expand filter and primitive bounds, keeping final rounded clipping unchanged |
| Strong fixed inset highlights plus moving highlights | Competing edges read as a double outline | Isolate each highlight source on a uniform background |

The model's strongest displacement occurs very close to its outer boundary.
Numerical sampling of the baseline `surfaceAt` at bevel 9 gives approximately
7.28 CSS px maximum displacement near distance 0.109 CSS px. This makes boundary
sampling especially sensitive to subpixel phase. These numbers describe this
project's model; they are not measured Apple parameters.

Additional supplied repros extend the acceptance set:

- `/tmp/codex-clipboard-2Fd6O2.png`: duplicated saved-study label. The app's broad
  `span:not(.lg-optic)` selector can select generated `.lg-lens` markup. Labels
  need an explicit app-owned target, and rendering internals must never own copy.
- `/tmp/codex-clipboard-pU78fR.png`: keyboard focus resembles a second thick rim.
  Test a distinct, visible focus treatment against both appearances without
  turning it into a competing material silhouette.
- `/tmp/codex-clipboard-36afbO.png` and `/tmp/codex-clipboard-W9KsTH.png`: menu
  polarity and placement disagree with the originating control. Capture the
  complete transition, inherited appearance, final separation, close, and
  interrupted reversal. A single settled screenshot is insufficient.

## 3. Rendering choices available in the browser

### CSS / SVG backdrop filtering

Backdrop filtering operates on a browser-composited image. It does not give
JavaScript a general texture or pixel readback of arbitrary elements behind a
control. In the current Filter Effects Level 2 draft, the nearest backdrop root
limits the source; opacity, masks, filters, and blending can introduce such roots.
Transforms and fixed positioning alone do not. The draft explicitly records
unresolved consensus around backdrop-root definitions. Build behavioral fixtures
instead of relying only on a conceptual stacking diagram.
[CSS Filter Effects Level 2](https://drafts.csswg.org/filter-effects-2/)

Filter regions and primitive subregions impose clipping; the displacement map
also has a specified channel/scale interpretation. Enlarging filter bounds is
therefore a valid diagnostic, but not a guarantee that a particular backdrop
implementation supplies arbitrarily distant source pixels. Test edge taps at
each extreme displacement. CSS backdrop `blur()` edge behavior must not be
assumed to describe every SVG graph intermediate.
[CSS Filter Effects Level 1](https://drafts.csswg.org/filter-effects-1/#feDisplacementMapElement)

For this library, SVG remains a practical route to refracting genuine browser
backdrop content without replacing the DOM. Its limits are control over render
precision, filtering/color math, cross-browser behavior, and repeated CPU work
when regenerating map images. `CSS.supports('backdrop-filter', 'url(...)')` and a
Chromium user-agent match do not establish correct rendering. The fixture must
prove that a known checkerboard actually moves through a rounded lens.

### HTML-in-Canvas is now a real option, with an explicit integration contract

Chrome's official announcement identifies HTML-in-Canvas as shipping in Chrome
157. This environment reports `Google Chrome 157.0.8103.78`. That is evidence for
this installed browser, not for Safari or Firefox availability. Feature-detect
the precise API and perform a small successful draw before enhancing the page.
[Chrome announcement](https://developer.chrome.com/blog/html-in-canvas)

The current API uses `<canvas content="drawable">` and elements marked
`drawable`. It captures opted-in content, not unrestricted arbitrary DOM behind
any overlay. `paint` events identify updated elements; DOM changes during paint
affect a subsequent frame and can create redraw loops. Nested drawable roots
have separate capture behavior. Interaction geometry must remain synchronized
with rendering. These constraints should be part of the library's API contract.
[Chrome technical concepts](https://developer.chrome.com/docs/web-platform/html-in-canvas/concepts?hl=en)

For WebGL, Chrome provides `texElementSubImage2D`. Allocate texture storage once,
update it when the element is painted, and synchronize transformed interaction
geometry using `canvas.updateElementGeometry`. The source dimensions can be
obtained from `getElementImageDefaultSize`. This provides a credible live DOM
texture source for a GPU material renderer.
[Chrome WebGL documentation](https://developer.chrome.com/docs/web-platform/html-in-canvas/webgl?hl=en)

For WebGPU, `GPUQueue.drawElementImageToTexture` writes drawable content into a
texture. Source cropping is in CSS pixels; destination texture sizing is in
physical pixels. The options include color space and premultiplied alpha.
Applications must allocate the appropriate texture usages and synchronize
interaction geometry themselves.
[Chrome WebGPU documentation](https://developer.chrome.com/docs/web-platform/html-in-canvas/webgpu?hl=en)

### The recommended architecture

Keep an explicit renderer boundary:

| Route | Content source | Best use | Claim allowed |
| --- | --- | --- | --- |
| CSS fallback | Browser backdrop | Broadly usable legible controls | Simplified material |
| SVG enhanced | Browser backdrop | Arbitrary surrounding DOM where URL filters behave correctly | Measured SVG implementation |
| GPU enhanced | Opted-in drawable DOM or app-owned texture | Controlled scene requiring precision, shared morph geometry, and programmable optical layers | Measured GPU implementation on supported browsers |

A GPU renderer is not automatically better. It becomes better only if it fixes
measured defects while preserving semantics, content behavior, and performance.
An attractive GPU lens over a duplicated wallpaper is weaker integration than a
less elaborate lens over the actual changing page.

For the GPU path, retain one shared scene source and scene-coordinate transform.
Render each material from the same continuous shape field, with explicit passes
for source sampling, scatter, transmission, reflection/highlights, and shadow.
Use higher precision fields where supported, perform energy/color calculations
in a declared linear working space, then encode once for display. Treat opaque
foreground content as a separately controlled layer. Share the shape field
between clipping, displacement, lighting, shadow, and morphing to avoid seams.
These are engineering recommendations, not a reconstruction of Apple's shader.

## 4. Concrete implementation debt

### Optical continuity and legibility

- **Double tinting:** baseline `.lg-optic` tint alpha 0.60 and `.lg-lens` alpha
  0.76 can produce approximately 0.904 effective coverage under ordinary
  source-over composition. Verify actual pass order, but do not expect this to
  behave like a lightly colored transparent material. The source-over formula
  explains the estimate; it does not establish the complete filtered result.
  [W3C compositing](https://www.w3.org/TR/compositing-1/#simplealphacompositing)
- **Discrete transfer functions:** baseline appearance changes swap SVG tone
  curves immediately while CSS text and shadow animate. Animate a coherent
  material state or explicitly justify independent timing from a reference.
- **Color channels versus brightness:** applying one transfer table separately
  to R/G/B is not equivalent to luminance-adaptive protection and can change
  chroma. Test saturated red, green, blue, purple, skin tones, and neutrals.
- **Sampler granularity:** the optional DOM adapter downsamples the entire source
  to 80 × 48. At 1120 × 490 this is roughly 14 × 10 source CSS px per cell. Small
  glyphs and high contrast boundaries can disappear. Mean luminance and variance
  do not describe whether a dark glyph is directly beneath a light icon. Compare
  local percentiles/edge energy and sample the actual projected component area.
- **Clear variant contract:** Clear should not inherit Regular's adaptation by
  accident. Local protection belongs to the material/content relationship, not
  to an unrelated radial patch visible around the control.
- **Accessibility cascade:** baseline final Clear/refractive lens selector is
  more specific than the application's reduced-transparency override. Assert
  the computed fill/alpha and measured background suppression, not merely that
  `backdrop-filter` changed.

### Motion and grouping

- **Geometry scaling:** the old menu scales a finished large panel from the
  trigger's size, distorting text, radius, and its precomputed optical field.
  Animate shape geometry separately from content. Keep the opening anchor fixed
  until the geometry intentionally moves, then settle into a nonoverlapping
  final placement.
- **Asymmetric exit:** instant `hidden` removal cannot match the opening
  materialization. Closing and interruption need their own measured trajectories.
- **Opacity nuance:** Apple's current `GlassEffectTransition.materialize` API
  explicitly combines content fading with glass animation without geometry
  matching. “Never change opacity anywhere” is therefore an incorrect universal
  rule. Separate foreground transition from material optical modulation.
  [Apple GlassEffectTransition](https://developer.apple.com/documentation/swiftui/glasseffecttransition)
- **Grouping:** Apple exposes container spacing as a parameter affecting when
  neighboring shapes blend, and renders multiple effects together. Independent
  rectangles with a shared glow do not establish that behavior. Add a separation
  sweep with two neighboring controls and inspect the joining neck continuously.
  [Apple GlassEffectContainer](https://developer.apple.com/documentation/swiftui/glasseffectcontainer)
- **Input energy:** baseline proximity feedback energizes every nearby control
  immediately; the local radial glow changes opacity but does not demonstrate a
  measured traveling illumination front. Test timing, radius, energy decay,
  drag direction, and release under the same input trace.
- **Flex:** CSS scale around a fixed normal map is a visual approximation. A real
  deforming shape field should update the normals and silhouette consistently.
- **First-open scheduling:** `reveal()` may run while IntersectionObserver still
  marks a newly unhidden panel invisible. A render loop can stop before the
  observer updates visibility. Assert first programmatic opening reaches its
  settled optics without subsequent pointer movement.

### Content integration and cost

- The baseline adapter reparents content into a canvas with `pointer-events:
  none`. That is suitable for its decorative scene, but does not establish
  interactive HTML integration. Test text selection, links, inputs, scrolling,
  keyboard focus, accessibility geometry, and transformed hit targets separately.
- A failed draw/readback must restore visible source content. Leaving a source
  reparented into a canvas that no longer paints can hide the page.
- Avoid restoring an entire saved inline-style string during teardown when the
  host application may have changed unrelated styles after mounting. Record and
  restore only properties owned by the adapter.
- The baseline lighting loop caches rim normals but uploads a full image with
  `putImageData` each relight. Measure uploaded bytes and pixel work, not only
  the number of active rim samples.
- GPU readback for adaptation can stall rendering. Prefer small summaries,
  bounded scheduling, or GPU reduction where measurements justify complexity.
  Track p50/p95/p99 frame time, dropped frames, and actual source repaint rate.
- Stop scheduling once settled/offscreen. Retest after resize, visibility return,
  zoom, context loss, reduced-motion change, and hot reinitialization.

## 5. Prioritized refinement order

1. **Correctness first:** label ownership, focus, menu placement/polarity,
   accessibility overrides, first-open scheduling, failure recovery.
2. **Remove visible optical seams:** rim/center continuity, duplicate highlights,
   geometry/raster alignment, correct filter sampling bounds, restrained tint.
3. **Unify state:** geometry, normal field, appearance, shadow, foreground, and
   input energy evolve from one material state. Preserve reversible transitions.
4. **Measure a GPU prototype:** one controlled scene, matched to SVG, with no
   wallpaper substitution and no inflated claims about browser support.
5. **Fit only against references:** tune a small parameter set using one training
   set; assess a different held-out set before calling the result improved.

Changing every coefficient simultaneously prevents attribution. Capture each
branch change against the same failing fixture and keep the before/after images.

### Menu experiment completed in this pass

`lib/menu.js` now uses a separate mounted material and an unscaled content track,
locks the originating control's resolved appearance, excludes its toolbar from
resting placement, reverses interrupted transitions, and settles immediately
when reduced motion becomes active. `lib/menu.css` supplies the two-track layout
and a focused-row marker. The transformed intermediate optical field remains a
documented approximation; it is not a dynamically solved morph shader.

Visual inspection found a second-order defect that functional checks initially
missed: the visibility observer could first build normals from the animated
elliptical radius. Although the CSS radius settled to 26 px, the cached field
retained a large oval rim. Refreshing the optical field once after removing the
completed animation resolves it. This is why settled geometry needs a raster
check in addition to an animation-state check.

`tests/menu.browser.mjs` verifies 12 focused cases, including the final field
remaining unchanged after a fresh geometry rebuild. The independent comparator
was also exercised with seven synthetic cases: equality, a rim-only error,
missing reference, missing alpha, dimension mismatch, empty disappearance alpha,
and invalid timestamp ordering. These are software correctness results, not
native appearance measurements.

## 6. Matched reference capture protocol

### Capture provenance

For each native fixture record device model, OS build, app/SDK build, component
API and configuration, appearance, Regular/Clear choice, Reduce Transparency,
Increase Contrast, Reduce Motion, text size, display scale, capture method, and
color conversion. Record browser build, OS, GPU, viewport, DPR, zoom, renderer,
font files, preference state, and exact implementation revision for the web run.

Use the same source image/text scene, exact content coordinates, and deterministic
input script. Do not crop, scale, retouch, or auto-register one capture to make it
fit the other. If different platform fonts are intentional, provide an isolated
material fixture without foreground text and a separate typography fixture.

Normalize both exports to explicitly documented 8-bit sRGB PNGs for the supplied
comparator. Keep the original wide-gamut/HDR files as evidence and use a separate
color-managed pipeline if those are acceptance targets. The comparator does not
silently convert P3, HDR, or embedded ICC profiles.

### Minimum scene matrix

| Dimension | Required cases |
| --- | --- |
| Content | Uniform white/gray/black, smooth gradient, checkerboard, fine text, oversized text, photograph, saturated color field |
| Placement | Resting separation, boundary crossing, scroll beneath, partial offscreen, near rounded viewport corner |
| Geometry | Circle, short capsule, long capsule, large rounded menu, adjacent shapes at multiple gaps |
| Pixel geometry | DPR 1/2/3/4; integer and fractional bounds; desktop zoom and mobile scale |
| State | Light/dark, Regular/Clear, inactive window if supported, focused, hovered, pressed, dragged |
| Accessibility | Each preference independently, then all enabled together; preference changed during motion |
| Motion | Enter, leave, press/release, drag/release, menu open/close/reverse, neighboring merge/split, interrupted transitions |

Capture static regions separately: the silhouette, the optical rim, the center,
the cast shadow, and foreground glyphs. Derive masks from reference geometry,
not from whichever candidate happens to look best. Use a fixed union region
covering the whole path for moving controls. If a region follows the shape,
record that transformation explicitly in the capture protocol; the CLI currently
uses fixed masks and does not apply tracking transforms.

For motion use common timestamps relative to the same event, ideally every
display frame. Do not time-warp one sequence to hide latency. Record the input
event timestamp as well as capture time. At 60 Hz, 16.67 ms is a whole missed
frame; at 120 Hz it is two. Report capture uncertainty rather than pretending
subframe precision exists in a compressed screen recording.

### Measurements and decisions

- **Silhouette:** binary intersection-over-union at alpha 0.5, alpha MAE,
  symmetric boundary distance, area, and centroid. An opaque screenshot's alpha
  is not the glass alpha; use isolated alpha exports or verified masks.
- **Optics:** linear-premultiplied RGB error for rim and center independently;
  color/tint drift; line displacement through a calibrated grid; edge-spread
  width through a slanted black/white edge; shadow footprint outside the shape.
- **Motion:** timestamp-aligned temporal residual error, centroid velocity,
  geometry continuity, first-response latency, overshoot and settling measured
  from trajectories. The supplied CLI computes the first two when data permits;
  it does not claim to measure the rest automatically.
- **Performance:** event-to-visible-response and sustained frame pacing on named
  devices. Functional test count is not a rendering-performance score.
- **Perception:** blind side-by-side and flicker comparison at actual display
  scale, plus magnified inspection for diagnosis. Pixel error alone is not a
  perceptual equivalence criterion; the original SSIM work explains why structural
  information can matter beyond raw error. The CLI does not implement SSIM.
  [Wang et al., 2004](https://ece.uwaterloo.ca/~z70wang/publications/ssim.pdf)

Pre-register tolerances per metric and fixture. Derive them from capture
repeatability and visible differences instead of inventing a universal “98%
iOS-like” score. A pass means the named reference set stayed within declared
tolerances. An absent native capture is **not measured**, never a pass.

## 7. Comparison CLI and fixture schema

`scripts/compare-reference.mjs` uses the `pngjs` development dependency and Node
20+. It does not launch a browser, generate reference images, infer native
provenance, register images, resize images, or reconstruct alpha from photographs.

```sh
node scripts/compare-reference.mjs fixtures/capsule/fixture.json \
  --out /tmp/capsule-report.json --diff-dir /tmp/capsule-differences
```

Minimal complete static fixture, with illustrative—not approved—tolerances:

```json
{
  "version": 1,
  "id": "regular-capsule-light-text-background",
  "reference": {
    "kind": "native-ios",
    "source": "Native fixture app and immutable capture identifier",
    "osBuild": "RECORD_ACTUAL_BUILD",
    "device": "RECORD_ACTUAL_DEVICE",
    "captureMethod": "RECORD_ACTUAL_METHOD",
    "colorSpace": "srgb",
    "materialVariant": "regular",
    "appearance": "light",
    "viewportCss": { "width": 400, "height": 200 },
    "deviceScaleFactor": 3
  },
  "candidate": {
    "browserBuild": "RECORD_ACTUAL_BUILD",
    "renderer": "refractive",
    "revision": "RECORD_ACTUAL_REVISION",
    "colorSpace": "srgb",
    "viewportCss": { "width": 400, "height": 200 },
    "deviceScaleFactor": 3
  },
  "regions": {
    "rim": { "path": "masks/rim.png", "channel": "luminance" },
    "center": { "path": "masks/center.png", "channel": "luminance" },
    "shadow": { "path": "masks/shadow.png", "channel": "luminance" }
  },
  "frames": [
    {
      "id": "rest",
      "timeMs": 0,
      "reference": "native/rest.png",
      "candidate": "web/rest.png",
      "referenceAlpha": { "path": "native/rest-alpha.png", "channel": "alpha" },
      "candidateAlpha": { "path": "web/rest-alpha.png", "channel": "alpha" }
    }
  ],
  "maximumErrors": {
    "frames.rest.color.rim.linearRmse": 0.02,
    "frames.rest.color.center.linearRmse": 0.02,
    "frames.rest.silhouette.iouError": 0.005,
    "frames.rest.silhouette.symmetricChamfer8Px": 0.5
  }
}
```

Paths resolve relative to the fixture file. Region images must match capture
dimensions exactly. `luminance` masks use black for exclusion and white for
inclusion, with gray as fractional weight; `alpha` masks use their alpha channel.
The mask is data, so luminance here is an encoded-channel weight, not a
colorimetric light measurement. A white opaque mask in `alpha` mode includes
every pixel; choose the channel intentionally.

Append frames with strictly increasing `timeMs` to obtain paired temporal
measurements. Both sides must have the same timestamps by capture contract.
`motion.pairs.0.color.rim.linearDeltaRmse` is a thresholdable metric for the first
pair. This measures a difference of temporal pixel changes; it is not optical
flow, time alignment, temporal SSIM, or a model of human visual perception.

The report distinguishes full-image errors from masked errors. RGB comparisons
decode sRGB and premultiply by alpha before differencing. Silhouette contours
use the 0.5 alpha threshold; boundary distance is explicitly an approximate
eight-neighbor chamfer metric in capture pixels. Empty alpha frames are valid
for materialization: a centroid or relative area may be unavailable and reported
as `null`. Pixel distances must be divided by the recorded capture scale before
interpreting them as CSS pixels or points.

Use `reference.kind: "apple-published"` for a published Apple video frame and
record its URL/timecode, compression, crop, and scale. Use `"web-baseline"` for
regression tests. Neither is mislabeled as a directly matched native capture.
Use `"none"` and omit a frame's `reference` for a candidate-only bug report; the
report explicitly records the missing reference.

Exit 0 means measurements completed, or all declared maximum errors passed.
Exit 1 means at least one declared tolerance failed. Exit 2 means invalid input
or incomplete measurement coverage, including missing reference/alpha/region
data. Read `comparisonStatus`: a run with no thresholds is `measurements-only`,
not an acceptance pass. Every report keeps `universalParityEstablished: false`.
The difference PNG is amplified fourfold for visual diagnosis and is not the
linear-space metric itself.

## 8. Evidence needed before a parity claim

The existing browser checks establish useful interaction and rendering-path
facts, including that displacement changes pixels. They do not establish that
those pixels match iOS. The next defensible milestone is a small, fully matched
native capture suite with separately bounded rim, center, silhouette, and motion
errors, reviewed at actual scale and reproduced on a named supported browser.

Until those captures exist, report improvements concretely: the lower boundary
is continuous at tested DPRs; dark menus inherit the correct appearance; text
does not duplicate; reversed transitions do not jump; rim text no longer appears
as a disconnected bright strip. These are meaningful, testable achievements on
the path to parity.
