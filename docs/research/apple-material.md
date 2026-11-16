# Apple Liquid Glass: material evidence and refinement specification

Research date: 16 November 2026. This supplements [the original research](research-log.md). The target is now **Apple's iOS 27 / WWDC26 refinements**, as explicitly selected by the user. WWDC25 is the historical design foundation, not a frozen claim about the latest rendering. This document describes an independent implementation and the evidence needed to evaluate parity.

Evidence labels used throughout:

- **Documented:** an explicit statement in Apple's public material. The detailed WWDC25 behaviors below come from the transcript supplied by the user, with the original session linked for reference.
- **Observed:** something visible in an inspected Apple reference image or video. It is not proof of the shader that produced it.
- **Proposed:** our implementation or measurement strategy, inferred from the desired result.
- **Unknown:** a detail that public sources reviewed here do not disclose.

## 1. Version matters before adjusting a shader

**Documented, current target.** Apple describes the 27-release material as diffusing complex content more effectively, with a darker edge and brighter specular highlights. A system slider spans an ultra-clear to fully tinted appearance. Existing adopters receive these rendering changes at runtime, without recompilation. The same segment describes accessibility adaptation. On Mac/iPad, it additionally discusses sidebars extending to edges; on Mac, consistent window corners and a uniform toolbar when content scrolls below floating bars. These platform-specific changes should not be assumed to apply identically to every iPhone control. [WWDC26 Platforms State of the Union, material update around 22:43–23:25 and layout update around 23:25–24:18](https://developer.apple.com/videos/play/wwdc2026/102/?time=1363).

**Proposed.** Keep an explicit material profile named for the targeted generation. Its current defaults should favor readability, dark boundary definition, and concentrated highlights. A clearer setting changes the coupled material, rather than merely lowering a white overlay's opacity. Retain a documented historical profile only if the comparison is useful; do not silently mix a WWDC25 reference image with an iOS27 rendering target.

**Unknown.** The keynote does not publish the slider's transfer curve, default numeric position, blur kernel, or edge intensities. A web slider named “clarity” is our own control until those curves are measured against a native specimen. “Fully tinted” in the system appearance setting must also be distinguished from applying an orange or blue action tint.

Current documentation and hosted demonstration videos are living resources. Their URL alone does not establish an OS build. Record download date and reference provenance with every visual comparison.

## 2. What the public API reveals about the architecture

**Documented.** `glassEffect(_:in:)` has two responsibilities: drawing a material behind the view and applying foreground effects to the view. Its defaults are Regular and Capsule; view bounds, including padding, determine the material bounds. This is stronger evidence than treating glass as a decorative CSS background. [SwiftUI glassEffect](https://developer.apple.com/documentation/swiftui/view/glasseffect(_:in:)).

**Proposed.** A component should contain separately controllable material and foreground layers. Material changes should not unintentionally blur its own label, multiply its label opacity, or scale typography during every geometry change. Foreground color and vibrancy belong in the material contract, while accessible semantics remain ordinary HTML.

**Documented.** `Glass` provides Regular, Clear, and Identity configurations and copy-returning tint and interactivity modifiers. Identity leaves content unaffected. These public controls specify intent; they do not expose optical constants. [SwiftUI Glass](https://developer.apple.com/documentation/swiftui/glass). UIKit similarly exposes a glass visual effect with style, interactivity, and optional tint. [UIGlassEffect](https://developer.apple.com/documentation/uikit/uiglasseffect).

**Proposed.** Keep the app-facing API semantic: variant, tint, interactivity, shape, appearance policy, accessibility, and material group. Put optics tuning in a versioned renderer profile rather than forcing every app author to coordinate twenty shader values. Identity should be a real bypass, useful for conditional glass or fallback, with no invisible effect machinery left active.

## 3. The material's layers and their responsibilities

The following descriptions synthesize the **user-supplied WWDC25 transcript**, not a reverse-engineered Apple shader. That session explains the design in terms of lensing, adaptive layers, lights, shadows, fluid motion, and accessible variants. [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/).

### Geometry is shared by every optical layer

**Documented, foundation.** Rounded floating forms relate to the rounded device and to fingertips. A larger expanded surface becomes optically thicker. The material changes its silhouette as controls change context.

**Proposed.** One continuously evaluated geometry must drive the clipping contour, normals, refraction, rim, shadow, and hit-region presentation. If the silhouette stretches while the rim texture remains fixed, it reads as a scaled bitmap. If the blur rectangle and the clip use different radii, corners reveal their construction. Concentric nested controls use the outer radius minus the inset, with a lower bound appropriate to their shape.

The surface should retain its local bevel character while its length changes. Uniformly scaling a 44-pixel button into a 240-pixel menu also scales its bevel, shadow blur, and letters; that is a different transformation from a material whose geometry and thickness evolve independently.

### Transmission and refraction describe what is behind the surface

**Documented, foundation.** Lensing bends and concentrates backdrop information and gives a transparent form its presence. It is distinguished from the previous generation's scattering-only material.

**Proposed.** Preserve separate controls for displacement and diffusion. A displaced image with no scattering resembles a polished magnifier; heavy diffusion with no displacement resembles frosted acrylic. The useful combination varies over the surface. Refraction should follow the geometry's normal field and remain attached to world-space backdrop content during scrolling.

The “center stays relatively calm” rule is a useful starting hypothesis, not permission to confine all distortion to a one-pixel border. Reference scenes show broader spatial effects in curved regions. Use test grids to measure their actual reach. Excess displacement is also a failure: recognizable scene features should not erupt into unrelated colored streaks.

On a uniform backdrop, displaced samples remain uniform. Refraction alone cannot make an empty white page look richer. Improving that case requires the boundary, highlights, subtle body tone, and elevation cues; adding stronger displacement cannot solve it.

### Diffusion protects the foreground without erasing the scene

**Documented, foundation.** Larger surfaces scatter more softly; layers adapt to what lies below. Clear is a distinct, nonadaptive variant rather than Regular with every strength reduced.

**Proposed, current refinement.** Let backdrop complexity influence scattering and protective tone independently of overall appearance. Dense text needs stronger suppression of high-frequency detail than a smooth gradient of the same average brightness. The renderer should preserve broad color masses while reducing detail that competes with labels. One global Gaussian blur radius and one global opacity cannot describe both tasks well.

Measure a known checkerboard through the material: compare its contrast at several spatial frequencies. Also compare saturated color patches, because achieving readable text by washing everything to gray misses the desired color transmission.

### Specular highlights describe geometry and illumination

**Documented, foundation.** Environmental light sources produce geometry-dependent highlights. Their movement can trace the silhouette, and in some contexts device movement affects the light. Touch introduces illumination that begins near the contact and reaches nearby glass.

**Proposed.** Separate three terms: persistent environment reflection, localized interaction energy, and the boundary's general visibility. They can share normals but should not be one radial gradient. A specular lobe should concentrate at orientations that face a virtual light; the touch glow may spread more diffusely. The surface's perimeter should not be equally bright at every angle.

Two broad virtual lights are a convenient approximation, not an Apple-published arrangement. Tune their angular width and intensity against a neutral backdrop before tuning color scenes. A bright white outline everywhere reads as a stroke. A few tiny isolated white dots read as glitter. A broad geometric highlight with a restrained opposing lobe better conveys a continuous curved surface.

### Boundary darkening is separate from the cast shadow

**Proposed, implementing the current documented target.** Render the darkened edge as a narrow contour-following contribution near the material boundary. It should not become a large gray halo. Keep it independently measurable from the exterior shadow and the transmitted backdrop. On white, it establishes silhouette; on dark scenes, it must remain subordinate to visible highlights and foreground contrast.

This separation directly addresses the complaint that a glass attempt looks like a rough shadow. Increasing a large blurry shadow to rescue a missing rim makes the entire element look dirty. Tune edge definition first, then elevation. Inspect the shape on white, middle gray, and nearly black backgrounds before accepting it.

### Shadows explain separation and receive environmental color

**Documented, foundation.** Shadow strength grows over text and recedes over a solid light field. Larger expanded surfaces cast deeper shadows. Nearby color can enter both surface and shadow.

**Proposed.** Use a restrained near-boundary component plus a broader, lower-energy elevation component, with density controlling the total energy. Avoid choosing a dramatic dark shadow as the fixed default. Sample surrounding color conservatively; an intense colored aura is not implied by ambient spill.

Sampling only the average background color cannot identify text. A texture-density signal should measure local variation or use app-owned scene metadata. The signal should be temporally smoothed so moving text does not make the shadow pulse line by line. Shadow tails must fit within an unclipped rendering region, or the blur will terminate at a visible rectangle.

### Adaptive tone and foreground treatment preserve legibility

**Documented, foundation.** Small controls and their glyphs may change light/dark polarity with their background. Larger panels adapt without that distracting polarity flip. Tint and dynamic range change to maintain legibility. Loss of window focus makes material recede.

**Proposed.** Separate polarity selection from continuous protection. Polarity may use hysteresis; protective tone and diffusion can change continuously. Lock the large panel's polarity across a presentation while still adapting its scattering and tonal range. Averages are insufficient over half-white/half-black backdrops: sample where foreground ink actually appears, or conservatively protect the entire label region.

Contrast should be measured against the composited material behind each label, not the original wallpaper or the nominal fill color. Foreground color can remain black on a brightly tinted button if that produces the intended result. Do not hardcode “tint means white text.” Focus, selected, disabled, and inactive states need their own foreground verification.

### Tint is a family of transmitted tones

**Documented, foundation.** Apple describes a range of tones mapped to content brightness while staying recognizable as the chosen color. Tint emphasizes functional actions; coloring every control dilutes the hierarchy. The public tint method accepts an optional color and returns a configured copy; it does not disclose the tone-mapping formula. [Glass tint](https://developer.apple.com/documentation/swiftui/glass/tint(_:)).

**Proposed.** Preserve the broad hue identity while adjusting luminance and saturation with the backdrop. A constant translucent colored rectangle is a useful fallback but not a verified match. Compare the same tint over black, gray, white, saturated complementary colors, and real imagery. Keep a label-contrast branch distinct from the material's color branch. Do not claim a particular color space or RGB lookup curve reproduces Apple's implementation without matched references.

## 4. Motion: animate the material and its content separately

**Documented.** The `materialize` transition fades foreground content while animating the material in and out, without matching geometry to another glass shape. Thus “never use opacity” misreads the design: a material can build optically while its label fades. [Materialize transition](https://developer.apple.com/documentation/swiftui/glasseffecttransition/materialize).

**Documented.** `matchedGeometry` derives an appearing/disappearing shape from another nearby shape. With unchanged shape identity but changed content, its default animation can apply additional content scale/offset effects. Specifying an animation such as a spring opts out of those additional content effects. [Matched geometry transition](https://developer.apple.com/documentation/swiftui/glasseffecttransition/matchedgeometry).

**Proposed.** Model at least three synchronized tracks: surface geometry/thickness, optical energy/refraction, and content presentation. A popover should inherit the trigger's apparent location, expand into its final bounds, and thicken its material. Its content can reveal on a different curve. Reverse, interrupt, and re-open from the current state rather than snapping to an endpoint.

The supplied transcript's immediate press response suggests that feedback begins on pointer-down. Pointer-cancel, drag-away, keyboard activation, repeated taps, and reduced motion must produce coherent endings. A spring approximation is useful, but an arbitrary overshoot is not evidence of native fidelity. Track centroid, shape anisotropy, rim width, and highlight energy through time instead of judging only a final screenshot.

## 5. Nearby glass is a shared field, not overlapping cards

**Documented.** `GlassEffectContainer` renders multiple effects together and supports morphing between them. Its spacing controls when nearby paths begin blending; greater spacing starts blending at greater separation. [GlassEffectContainer](https://developer.apple.com/documentation/swiftui/glasseffectcontainer).

**Documented.** `glassEffectUnion` lets multiple view geometries contribute to one identified effect; matching shapes and variants are combined. [Glass effect union](https://developer.apple.com/documentation/swiftui/view/glasseffectunion(id:namespace:)). UIKit likewise places child effect views inside a container whose combined effect is drawn behind its content view. [UIGlassContainerEffect](https://developer.apple.com/documentation/uikit/uiglasscontainereffect).

**Proposed.** A shared event manager alone is not a shared material compositor. Genuine merging requires one outer contour, one transmission field, and the removal of interior rim/shadow seams. A smooth distance-field union is one implementation candidate; the exact Apple blending function is unknown. Maintain crisp independent glyphs above the merged field, and keep hit targets separate from transient optical bridges.

The custom-view guide also warns that too many containers or effects outside containers can hurt rendering performance. It recommends grouping effects and explains that spacing larger than the actual layout gap can merge them at rest. Material capture depends on modifier order, reinforcing the need to distinguish foreground layout from glass geometry. [Applying Liquid Glass to custom views](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views).

## 6. Direct visual observations from Apple's demonstrations

These are observations of public tutorial videos downloaded on the research date. Their OS build is not stated, so they are structural references rather than calibrated iOS27 goldens.

**Observed: static/interactivity sample.** The first capsule retains strong pink and yellow backdrop colors around a more diffuse interior. The middle rounded rectangle bends scene features over a visible curved region, not only a thin outline. The orange capsule retains subdued image information and uses dark foreground text. [Apple view-example video](https://developer.apple.com/tutorials/videos/com.apple.SwiftUI/liquid-glass-view-examples.mp4).

**Observed: morph sample.** Two circular controls form a visibly connected neck during separation/merging, then become distinct circles. The connecting silhouette is concave, rather than two overlapping complete circular rims. During transition, icon sharpness changes while the glass remains present; this corroborates treating content presentation separately. A different control's press state becomes brighter and changes apparent size. These frames do not establish the numerical animation curve. [Apple morph video](https://developer.apple.com/tutorials/videos/com.apple.SwiftUI/liquid-glass-morph-views.mp4).

Local analysis copies are in `/tmp/liquid-apple-research/`, with `view-examples-contact.png` and `morph-contact.png`. Source videos are respectively 1350×254 at 60 fps and 614×384 at 60 fps. They are analysis references, not assets to redistribute with the design library.

## 7. Acceptance measurements and refinement priority

All thresholds below are **our proposed engineering criteria**, not values published by Apple. A change can satisfy these criteria and still need visual adjustment against a matched native reference.

| Priority | Refinement | Evidence to collect |
|---|---|---|
| P0 | Fix silhouette, dark boundary, and concentrated specular response on neutral scenes | White/gray/black fixtures; plot luminance perpendicular to several perimeter locations; inspect at native scale and 4× |
| P0 | Remove rough, excessive, or clipped shadows | Capture exterior-only mask; compare falloff, tail extent, and corner continuity; reject rectangular clipping and unexplained halos |
| P0 | Strengthen detail suppression while retaining broad color | Fine text/checkerboards plus saturated patches; measure residual high-frequency contrast and color retention independently |
| P0 | Protect actual foreground regions | Contrast probes on all label backgrounds, including a divided light/dark scene and active tint; check both appearances |
| P1 | Keep live backdrop sampling registered during movement | Move a known grid under fixed glass; compare feature displacement and temporal continuity at multiple scroll velocities |
| P1 | Separate surface morphing from label scale/fade | Frame sequences of open, close, interrupt, re-open; track silhouette area, centroid, typography, and rim width |
| P1 | Add continuous clarity setting with a coherent material profile | Sweep setting over identical scene; inspect diffusion, tone, edge, highlight, and label contrast together |
| P1 | Ensure connected effects share a silhouette | Two-shape spacing sweep; inspect bridge growth, seam elimination, and independent hit testing |
| P2 | Refine ambient color and contact-origin light propagation | Controlled neighboring color patches and two adjacent controls; compare surface/shadow hue and propagation timing |

For native parity measurements, first record OS build, device/simulator, pixel density, appearance, Liquid Glass setting, accessibility settings, exact component geometry, font, icon, backdrop, and input sequence. Without these, a difference image combines renderer differences with layout and reference differences.

Use separate masks for foreground, material interior, boundary, and exterior shadow. A whole-image similarity score can hide a bad material behind a huge matching background. Compare edge width normalized by control height, peak highlight luminance, opposing-edge luminance, shadow decay, displacement of known features, and interior contrast transfer. Motion comparisons need synchronized frames, ideally at least 60 fps. Difference counts establish that a feature changes pixels; they do not establish Apple fidelity.

A practical first acceptance gate is zero accidental clipping, zero content distortion from a geometry-only animation, readable labels in every test fixture, and no persistent animation loop after settling. Native-relative tolerances should be assigned only after obtaining matched captures; choosing an arbitrary “95% parity” score would conceal uncertainty.

## 8. What remains undisclosed

The reviewed sources do not publish Apple's light-environment map, BRDF, refractive index, roughness, exact thickness function, displacement kernel, scattering kernel, adaptation segmentation, temporal filtering, tint transfer function, color-space pipeline, spring constants, or per-device performance policy. Nor do they establish that the icon renderer and navigation renderer use identical layer stacks.

Physical optics gives useful constraints, but Apple's stated digital material is intentionally responsive and adaptive. A physically correct slab of glass is therefore not sufficient evidence of UI parity. The way forward is explicit layer hypotheses, native reference fixtures, independent layer measurements, and repeated visual comparison. This keeps the goal ambitious while making every claim of progress testable.
