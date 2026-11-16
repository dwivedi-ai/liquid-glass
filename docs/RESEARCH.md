# Liquid: research and implementation brief

For the current consolidated reference, read [Liquid Glass Design Research](LIQUID-GLASS-DESIGN-RESEARCH.md). This file preserves the chronological research and experiments.

Initial research completed before implementation, 16 November 2026; refinement research added later the same day. Sections 1–11 preserve the original brief and its implementation-stage investigation. [Section 12](#12-refinement-addendum--16-november-2026) records the newer iOS 27 target, corrections, and validation requirements. This is an independent web design system for Ankit, informed by Apple's public guidance. It is not Apple's material, an Apple product, or a claim to reproduce its private renderer.

## 1. The central finding

Liquid Glass is a coordinated optical and behavioral system, not a blur preset. The supplied **Meet Liquid Glass** transcript describes geometry, lensing, lighting, shadows, adaptation, movement, and accessibility as one material. Its strongest design constraint is hierarchy: content remains content; navigation and controls occupy a separate floating plane. [Apple session](https://developer.apple.com/videos/play/wwdc2025/219/), [HIG materials](https://developer.apple.com/design/human-interface-guidelines/materials).

This research reads the HIG index and the relevant foundation, interaction, and component chapters listed below. It does not claim to have read every platform-specific chapter of the entire HIG. The user's supplied transcript is the source for the detailed material behaviors in sections 2–5; the HIG supplies current usage guidance. The implementation proposals and mathematical choices are ours.

### Why a blank background can still look beautiful

On a perfectly uniform backdrop, displacing pixels returns the same color. Increasing refraction cannot create information that isn't there. Glass must remain perceptible through its silhouette, light at the curved edge, restrained interior luminance, and contact/elevation shadows. This is an optical deduction, not a published Apple shader recipe.

A convincing empty-background test therefore matters more than a colorful wallpaper screenshot. Our page will open on a quiet, pale field, then introduce high-frequency content and color to reveal actual lensing. A soft white edge alone looks like a border; an evenly frosted fill looks like plastic. The important relationships are an uneven highlight around the geometry, a darker opposing edge, a bright center that stays mostly quiet, and a shadow sufficiently soft to imply a small separation from the page.

### What usually goes wrong

- A uniform blur scatters every detail equally, eliminating the difference between the bent rim and the center.
- A constant white overlay loses too much color on midtones yet may not protect labels on a busy image.
- A heavy shadow makes a small control feel like a raised card.
- A pointer-shaped radial gradient follows the mouse but says little about the surface geometry.
- Unrelated hover, spring, and popover animations make the material feel assembled from effects.
- Glass on every content card removes the separation between content and controls.
- Thin gray labels, tiny targets, and missing keyboard states undermine the apparent polish immediately.

These are our design diagnoses, to be checked visually rather than treated as Apple's unpublished implementation.

## 2. Optical anatomy

The following requirements are distilled from the **user-provided session transcript**.

**Shape.** Rounded floating controls relate to fingertips and device curvature. For our system, an inner control radius is the outer radius minus its inset. One geometry model must drive the optical rim and silhouette; a pill cannot reuse an arbitrary circular displacement texture stretched across its width.

**Lensing.** Curved edges redirect the backdrop. The middle should be relatively calm, allowing both the material's contents and the underlying scene to remain understandable. Scattering can increase with thickness. We'll sample a rounded-rectangle distance field, build a convex cross-section, derive normals, and calculate lateral ray travel using an air-to-glass index of 1.5. This is an original practical approximation; Apple does not publish its optical constants.

**Highlights.** Light should agree with geometry. Two virtual broad lights, a principal light above/left and a weaker opposing bounce, will illuminate cached rim normals. Pointer position gently changes the main light; pressing supplies energy. Avoid a decorative rainbow fringe everywhere: dispersion is not the defining requirement in the transcript.

**Shadows.** Shadow strength should follow the visual density behind a control. Our backdrop contract will include a density estimate so text-rich scenes produce more separation than flat scenes. A small ambient-color shadow makes surrounding color perceptible without turning every control into a colored button.

**Thickness.** A larger menu gains more scattering and deeper shadows. It keeps a stable light or dark appearance instead of flipping as a toolbar can. This is a material state change, not simply scaling a small button's screenshot.

**Tint.** A primary action may carry color while remaining translucent. Our tint uses separate light/dark tone values and partially transparent fill, with luminance-dependent strength. It is a deliberate approximation of the transcript's brightness-dependent tone mapping, not spectral simulation.

**Optical appearance transitions.** Revealing a material should build its optical presence rather than rely on opacity alone. This does **not** prohibit foreground opacity: Apple's `materialize` transition fades content while animating the glass, without matching another shape. Material geometry, optical strength, and foreground presentation therefore need separate coordinated tracks. The original lens-strength/scale proposal is a starting approximation, not proof of native materialization. Reduced motion short-circuits elastic shape animation. [Apple materialize transition](https://developer.apple.com/documentation/swiftui/glasseffecttransition/materialize).

## 3. Motion and feedback

From the supplied transcript: touch causes immediate flex and illumination; light originates at contact and can energize nearby surfaces; controls can temporarily become glass during manipulation; a button and its revealed menu are perceived as one changing object.

Our implementation will use these rules:

1. Input feedback starts on pointer-down, not after click. Native click remains responsible for the action.
2. Pressing changes the surface and its geometry subtly. Touch can have a larger response than mouse input.
3. Neighbor light is proximity-limited; pressing one control must not flash the entire page.
4. A menu grows from its trigger, anchored to the interaction location. The compact trigger disappears while the expanded surface takes its place; the two glass layers do not overlap.
5. Menu interruption, Escape, outside dismissal, focus return, and keyboard navigation are part of the component, not optional demo code.
6. Slider and switch semantics stay native; a temporary optical thumb can follow their state.
7. Animation frames stop when changes settle. No permanently running shimmer.
8. Background tabs stop animation; a window that loses focus becomes optically quieter without hiding its contents.

The HIG asks for purposeful, brief feedback, optional motion, and interactions that remain usable while animation is occurring. It also distinguishes the stronger response appropriate to direct touch from the quieter response to a pointer. We will not add constant floating, parallax, or scroll hijacking. [HIG motion](https://developer.apple.com/design/human-interface-guidelines/motion).

Standard gestures must continue to work. A custom drag interaction needs a keyboard alternative, and must not capture touch scrolling. Our movable lens will provide arrow-key movement and reset in addition to dragging. [HIG gestures](https://developer.apple.com/design/human-interface-guidelines/gestures).

## 4. Adaptation is a contract, not a CSS trick

The transcript describes independent layer adaptation: tint, shadows, surface appearance, and foreground symbols respond to context. Small controls can change polarity; larger panels remain stable. Clear is intentionally different: it stays transparent and needs a suitable media context and bright foreground.

**Critical web constraint:** CSS can visually filter the pixels behind an element, but ordinary JavaScript cannot read the final composited pixels of arbitrary DOM. `getComputedStyle()` is not a screenshot. An element may cover images, text, gradients, video, and nested layers simultaneously. Pretending a nearest-section color is exact pixel analysis would be misleading.

Our library therefore accepts an explicit environment sampler:

```js
sampleBackdrop(rect, element) => ({
  luminance: 0.0, // relative luminance, 0..1
  density: 0.0,   // estimated text/detail density, 0..1
  color: [r, g, b]
})
```

Apps can provide accurate samples from their own canvas/media pipeline, or conservative scene metadata. The showcase will use declared scene metadata and geometry. This is automatic adaptation within that declared model, **not arbitrary-DOM pixel intelligence**. Unknown scenes default to a protected readable Regular surface.

The page's fixed navigation will update as it crosses pale, textured, and dark content. Hysteresis avoids rapid light/dark flicker near a boundary. A size policy locks larger surfaces to a stable appearance. Surface density and tint can still change.

For color, use semantic roles, preserve state without relying on color alone, and concentrate tint on the primary action. Background content supplies most of the palette; glass is not a reason to color every button. [HIG color](https://developer.apple.com/design/human-interface-guidelines/color).

System dark appearance should work without requiring a second preference. The page can show deliberately light and dark demonstrations within either system appearance, but the surrounding UI follows the system. All combinations of appearance and accessibility preferences need review. [HIG Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode).

## 5. Material placement and variants

Regular is our default. Clear is demonstrated only over rich colored artwork with local dimming and bold light labels. They occupy distinct examples rather than mixed neighboring controls in one toolbar. Surface stacking is prohibited: selected navigation items and menu rows use flat translucent emphasis inside their parent material.

The HIG distinguishes Liquid Glass for the functional layer from standard materials within content. It recommends Clear only when media can support it, with additional dimming where necessary; its current example suggests 35% dimming for bright content. This is contextual guidance, not a required opacity for every image. [HIG materials](https://developer.apple.com/design/human-interface-guidelines/materials).

**Scroll edges:** a soft top-edge treatment gently obscures moving content beneath fixed navigation. A hard treatment is reserved for dense pinned controls. The effect belongs to the scroll pane, not repeated inside every floating control. Keep native scrolling and avoid unnecessary nested scroll areas. [HIG scroll views](https://developer.apple.com/design/human-interface-guidelines/scroll-views).

**Large screens:** a sidebar is an optional navigation presentation, not a decorative glass card. The same navigation data should be reusable in a sidebar or compact tab bar. Adjacent content can extend underneath the sidebar to inform the material. Our one-page showcase uses a compact navigation bar at all sizes; a large anchored menu demonstrates the stable thicker material. A full responsive sidebar framework is outside this first library's component scope. [HIG sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars).

## 6. Component rules derived from the HIG

### Navigation and toolbars

Tabs navigate destinations; toolbars perform actions. Keep destinations visible, labelled, and stable. A page-anchor nav is ordinary navigation, not an ARIA tab widget: it uses links and `aria-current`. [HIG tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars).

Toolbars need intentional grouping, few important actions, and concentric internal shapes. Avoid visual noise from repeated background plates. The page will use one floating navigation surface and an independent primary action only where it has a clear purpose. [HIG toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars).

### Buttons and menus

Use concise labels, a visible pressed response, and generous hit areas. Our baseline minimum is 44 CSS pixels; this is our web target, not an assertion that Apple points equal CSS pixels in every environment. Only the primary action gets the strongest tint. [HIG buttons](https://developer.apple.com/design/human-interface-guidelines/buttons).

Menu labels describe actions, related commands remain together, and unnecessary deep nesting is avoided. A real action menu uses roving keyboard focus, arrows, Home/End, Escape, outside dismissal, and focus return. A settings panel with form controls uses disclosure semantics instead of incorrectly labelling everything a menu. [HIG menus](https://developer.apple.com/design/human-interface-guidelines/menus).

### Text and search

Placeholders are hints, not persistent labels. Use a real labelled input and an accessible clear action. [HIG text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields).

Search should refine results as people type and make its scope clear. Our glass text bar searches the visible component catalog, reports result counts, and gives an explicit empty state. It does not pretend to search external documentation. [HIG search fields](https://developer.apple.com/design/human-interface-guidelines/search-fields).

### Sliders, toggles, and segments

Sliders use familiar direction, show their current value, and update the result live. We use a native range input with a separately rendered thumb so keyboard behavior is preserved. [HIG sliders](https://developer.apple.com/design/human-interface-guidelines/sliders).

Switches describe a binary state; position and shape communicate that state as well as color. They belong in labelled setting rows. [HIG toggles](https://developer.apple.com/design/human-interface-guidelines/toggles).

Segments represent a small group of related choices with similar sizing. The backdrop selector uses native radio semantics and never combines actions with selection state. [HIG segmented controls](https://developer.apple.com/design/human-interface-guidelines/segmented-controls).

### Sheets and focus

Sheets support a short self-contained task and a clear way to leave. Do not stack modal sheets. Our implementation doesn't need a modal sheet to demonstrate glass: an anchored nonmodal action menu is enough. Any future sheet should use native `<dialog>` semantics, focus containment, and focus restoration. [HIG sheets](https://developer.apple.com/design/human-interface-guidelines/sheets).

## 7. Layout, typography, and accessibility

The layout must prioritize the current task and preserve functionality when it narrows. Content can extend beneath controls while initial text placement avoids collisions. The showcase uses generous top space, a quiet hero, a large optical experiment, a distinct dark media scene, then the component catalog and integration instructions. No wall of glass cards. [HIG layout](https://developer.apple.com/design/human-interface-guidelines/layout).

Use a system sans stack, strong size hierarchy, readable weights, and relative text units. Do not redistribute Apple's font files. Layouts must grow and stack when text enlarges, without hiding meaningful information. [HIG typography](https://developer.apple.com/design/human-interface-guidelines/typography).

Accessibility is part of the material contract. Native controls, useful accessible names, visible focus, logical tab order, non-color state cues, and text enlargement are baseline behavior. Test text at 200%, and target WCAG AA contrast for meaningful text. Apple platform measurements inform proportions but do not replace web testing. [HIG accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility).

| Preference | Required response in this system |
|---|---|
| Reduced motion | No elastic press, pointer-follow light, draggable inertia, or animated morph; actions remain immediate |
| Reduced transparency | Much stronger neutral fill; no refraction; labels retain contrast |
| Increased contrast | Opaque light/dark surfaces, explicit contrasting outline, stronger focus boundary |
| Forced colors | System colors; decorative optics disabled; controls and selection remain visible |
| Dark appearance | Semantic content colors follow the system; intentional example scenes retain their identity |
| Keyboard | Every action reachable, native input behavior, menu focus returned correctly |
| Window inactive | Surface lighting recedes; content opacity stays legible |

Demo settings may enable additional reductions, but cannot disable an active OS accessibility preference. `prefers-reduced-transparency` is not universally exposed by browsers, so an app-level reduction API remains necessary. [MDN reduced transparency](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-transparency).

## 8. Proposed renderer and package

Framework-independent ES modules and CSS, without runtime dependencies. The intended public surface is `createGlass()`, `mount()`, `refresh()`, `setPreferences()`, `setBackdropSampler()`, `destroy()`, plus helpers for a morphing menu and native range thumb. CSS tokens handle shape, spacing, tint, and typography. Mounted surfaces own their observers, generated filters, and listeners and release them on destruction.

**Optical pipeline:** rounded-rectangle distance → convex profile → normal field → refraction vector map → live backdrop distortion → center scattering → luminance protection → rim lighting → press illumination → foreground. Foreground text never goes through the distortion filter.

An SVG displacement map stores offsets in red/green channels, with neutral approximately 0.5. The displacement equation samples `x + scale × (R − 0.5)` and likewise for y, so the maximum displacement is half the scale. Set sRGB explicitly to avoid decoding the map in linear RGB. [MDN feDisplacementMap](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feDisplacementMap).

CSS backdrop filtering works on pixels behind a surface up to its backdrop root. An ancestor with opacity, masking, or another filter can unexpectedly isolate the effect. Keep material layers independent and never filter the label tree. [MDN backdrop-filter](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter).

Chromium is the enhanced SVG-backdrop target. A CSS parser accepting `url()` doesn't prove a working rendered SVG backdrop. Other browsers receive a deliberate blur, fill, specular-lighting, and motion fallback; no promise of identical refraction. The package must expose its renderer choice and permit forcing the fallback for testing. Apple's native implementation remains the way to obtain actual platform material in a SwiftUI/UIKit app. [Apple custom glass views](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views).

**Performance budget:** pixel maps rebuild on geometry changes, not on every mousemove. Cache rim normals; relight only visible surfaces. Cap map resolution and stop animation when idle. Morph at a stable final optical resolution rather than re-encoding an entire texture on every transition frame. Avoid a continuous full-screen canvas renderer for a mostly static page.

## 9. Behavior traceability and parity boundary

| Transcript property | Planned visible proof | Web parity |
|---|---|---|
| Rounded floating forms | Nav, buttons, field, menu, range thumb | Direct geometry implementation |
| Lensing | Movable lens over typography and line pattern | Live SVG backdrop in Chromium |
| Blank-background definition | White scene selector | Derived normals, highlights, shadows |
| Materialization | Lens reveal and menu opening | Strength modulation + shape transition |
| Press flex and light | All interactive surfaces | Input-driven approximation |
| Neighbor illumination | Adjacent control group | Proximity-based energy transfer |
| Temporary glass | Range thumb on manipulation | Native input + transient material |
| Morphing | More button expands to action menu | Shared origin, scale/radius transition |
| Thickness with size | Expanded menu | Increased blur/depth, stable polarity |
| Small surface adaptation | Fixed nav crosses scenes | Declared environment sampler |
| Text-dependent shadow | Optical scene switches to text | Declared density, not pixel detection |
| Ambient color spill | Colored scene and dark media controls | Supplied ambient color |
| Soft/hard scroll edge | Sticky navigation + selectable edge style | CSS blur/mask or uniform treatment |
| Regular and Clear | Separate regular experiment and media scene | Distinct policies and dimming |
| Tint | Single blue primary control | Adaptive translucent tone approximation |
| Inactive-window recession | Blur/focus events | Lower lighting energy, same label contrast |
| Accessibility modifiers | Three real setting switches | OS preference + app preference union |
| Device-motion lighting | Optional integration via public light API | No automatic sensor permission request |
| Unified navigation at all sizes | Responsive fixed nav | Same destinations, no hidden required actions |

A browser library cannot promise native compositor parity, platform-wide automatic accessibility integration where the browser exposes no signal, real caustics from the entire scene, or physically exact light transport. Those are documented limitations, not features to silently fake.

## 10. Acceptance plan

Before calling this complete: inspect desktop and phone screenshots; exercise keyboard, pointer, and touch-sized controls; test actual lens distortion on a nonuniform backdrop; verify the white scene remains defined; verify all search and menu actions; test accessibility preferences individually and together; check no horizontal overflow at narrow widths and enlarged text; test the fallback renderer; check destruction/remount without leaked filters; run geometry and adaptation tests; pack and inspect the reusable library artifact.

The overall quality standard is intentional craft and clarity, not maximum effects. The HIG's broader design principles emphasize coherent purpose, familiar behavior, agency, and iteration. That is why the demonstration must work as an interface, not just as a screenshot. [HIG design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles).

## 11. Implementation-stage investigation: live DOM pixels

The installed browser reports Chrome 157 and exposes both `HTMLCanvasElement.content` and `CanvasRenderingContext2D.drawElementImage`. This changes the earlier broad constraint: **registered, owned DOM subtrees can be sampled in this browser**. It does not grant arbitrary access to every already-composited element on an ordinary page. Chrome's current API requires a drawable subtree hosted inside a canvas. The feature check and an actual draw/readback test are separate acceptance steps. [Chrome HTML-in-Canvas](https://developer.chrome.com/blog/html-in-canvas).

We will add an optional `createDOMBackdrop` adapter that owns this reparenting, renders the subtree, and samples a small cached image for luminance, local color, and detail. The optical experiment will use it when available; other scenes keep the explicit metadata adapter. The rest of the page retains ordinary DOM. Reading a small cached image on scene changes avoids GPU readback for every individual mouse event. A fully GPU-composited application is a different integration choice, not something to impose silently on every consumer. [2D canvas integration](https://developer.chrome.com/docs/web-platform/html-in-canvas/2d?hl=en), [drawable subtree and paint lifecycle](https://developer.chrome.com/docs/web-platform/html-in-canvas/concepts?hl=en).

Reference images inspected: Apple's current HIG `materials-ios-liquid-glass-over-light`, `materials-ios-liquid-glass-over-dark`, and `materials-ios-liquid-glass-clear` assets. The Regular references demonstrate substantial center scattering and very fine opposing rim highlights; Clear retains much more image structure. These are qualitative visual references, not enough to establish numerical iOS parity. No native-device side-by-side recording or pixel-equivalence claim is made.

## 12. Refinement addendum — 16 November 2026

This addendum converges the subsequent specialized research. It supersedes conflicting renderer proposals above while retaining the original brief as the history of the design decisions. The user selected Apple's **newer iOS 27 / WWDC26 refinements**, with the supplied WWDC25 session retained as the foundational explanation.

### Research map and evidence classes

| Study | What it contributes |
|---|---|
| [Apple material research](research/APPLE-MATERIAL.md) | Versioned Apple sources; geometry, diffusion, speculars, boundary, shadows, tone, tint, motion, and public API contracts; observations from Apple's demonstration videos |
| [Optical foundation](research/OPTICS.md) | Physical constraints, normal/depth consistency, reflection and refraction models, sampling and compositing risks, and a layer-isolation test matrix |
| [Rendering parity](research/RENDERING-PARITY.md) | Browser capability boundaries, an implementation audit, matched capture requirements, quantitative comparison tooling, and criteria for justified parity claims |
| [Native reference fixture](../tests/native/README.md) | Self-contained SwiftUI source and a macOS/Xcode capture recipe for controlled material and menu references |

These studies distinguish documented Apple behavior, directly observed reference imagery, physical laws, our implementation hypotheses, and unknown private details. Their code audits describe the pre-refinement implementation; an audit finding is not automatically a claim that the latest code still has the defect. Their proposed changes are likewise not evidence that a feature has shipped or passed validation.

### Current target and the blank-background problem

Apple's current target adds stronger diffusion of complex content, a darkened edge, brighter specular highlights, and a user-adjustable clear-to-tinted appearance. The detailed source locations and version distinctions are recorded in [Apple material research §1](research/APPLE-MATERIAL.md#1-version-matters-before-adjusting-a-shader).

The blank-field deduction remains decisive: warping a constant color returns the same color. Definition must instead come from a coherent silhouette, directional reflected light, restrained body tone, and modest separation from the page. A rough gray halo should not be repaired by increasing blur or shadow strength. First isolate the narrow dark boundary, the reflection/highlight term, and the external cast shadow. Each has a different job and should be inspectable independently.

The darker current-generation boundary is not a license for a thick black outline. Nor do brighter speculars imply an evenly bright perimeter. The desired signal is curved geometry under an environment light, with broad color retained beneath the surface. On dense content, suppression of high-frequency detail must grow without flattening every color into gray.

### Refined implementation hypotheses

1. **One geometry model.** Surface height, its derivative, normal direction, displacement, clip coverage, and rim placement must agree. The optical audit identified inconsistent coefficients and a nonzero boundary-height shortcut in the original model. Reconcile the model before tuning its appearance; use an explicitly named artistic displacement gain if physical travel is too subtle.
2. **Independent optical layers.** Keep transmission/scatter, reflection/specular light, narrow boundary definition, cast shadow, tint, and foreground treatment distinct. Avoid applying tint or contour darkness twice through overlapping canvas and CSS layers. Diagnose the composited result with isolated layers instead of relying only on nominal opacity values.
3. **Measured adaptation.** Backdrop complexity and luminance are different signals. Preserve broad image color while reducing detail behind labels. Evaluate contrast where the foreground actually appears; the average of a half-black/half-white scene cannot guarantee readable text. The owned-DOM adapter and declared scene metadata are separate capabilities, not arbitrary-page pixel access.
4. **Coherent movement.** Evolve geometry, material thickness, light, and foreground presentation together while retaining separate animation tracks. Scaling a completed panel also scales letters, bevels, and shadow widths; it is not automatically the same as a changing native material. Materialization may fade foreground content. Interruptions should continue from the current state.
5. **Shared material geometry.** A container that manages events is not necessarily a compositor that merges glass. True joining requires a continuous outer silhouette and removal of interior rim/shadow seams. Treat shared geometry as a separate capability with its own evidence.
6. **Explicit browser capabilities.** Syntax support, exposed APIs, a successful draw/readback, correct interaction semantics, and visually correct output are separate checks. Report renderer selection and fallback behavior honestly. Neither a backdrop URL parser nor a canvas feature flag establishes native optical parity.

These hypotheses refine the original proposed pipeline; they are not Apple's unpublished shader recipe. In particular, refractive index, virtual lights, Fresnel approximation, tone curves, blur kernels, and spring parameters remain our choices unless fitted against qualified native references.

### Acceptance and current native-validation limits

The next comparison should use matched white, middle-gray, black, dense-text, and split-background fixtures before more attractive photographic scenes. Capture foreground, material interior, boundary, and exterior-shadow regions separately. Track displacement of known features, boundary luminance, diffusion of detail, tint retention, and time-aligned motion. Change a small parameter group at a time and retain before/after evidence.

The native fixture provides a 520×60-point toolbar and 160×52-point capsule, with recorded fit scaling on narrow screens, a controlled custom panel, and a system menu reference. The custom panel is not equivalent to the operating system's menu presentation. The fixture records available appearance/accessibility settings and callback timing; OS build, system glass-slider position, actual image/movie timestamps, and other capture metadata still require a careful capture record. Display-link callbacks are not proof of pixel presentation time.

**Native validation status at this addendum:** the SwiftUI fixture is source-only and has not been built or run in this Linux environment. No matched native capture set has been produced here. Apple's hosted images and videos provide qualitative evidence, but their URLs do not identify a calibrated OS build, device, or settings state. Browser screenshots can demonstrate changes in our candidate; they cannot by themselves establish exact iOS parity.

The comparison tool and capture protocol in [Rendering parity](research/RENDERING-PARITY.md) make future evidence reviewable. An absent native reference is **not measured**, not a pass. Numeric model checks, browser behavior checks, and native visual parity are distinct conclusions; this research addendum does not claim that any test suite or native comparison has passed.

## 13. Implemented refinement profile (v0.2)

This section records the implementation after the audit; it supersedes the initial menu-transition proposal in §3. The research documents retain their before-change findings for traceability.

- `lib/profile.js` identifies the independently tuned `liquid-27-v2` profile. Height and surface normals now use the same shoulder geometry; refraction amplification is an explicitly separate parameter. Reflection samples a two-light environment with Schlick Fresnel weighting. The final display-space overlays are UI approximations, not an energy-conserving renderer.
- Geometry uses fractional border-box dimensions and exact texel coordinates at the available DPR, bounded by a pixel budget. Padded SVG filter bounds retain explicitly positioned map images. An omitted map origin during development caused a shifted mask; the pixel regression now checks that neither half of the center leaks raw text.
- Rim transmission has a diffusion floor and tone protection, strengthened for large surfaces. Specular reflection remains sharp. One restrained outer shadow replaces overlapping halo treatments. Clear protection is confined to the actual rounded control; the previous external radial dimming patch is removed.
- Regular appearance curves interpolate. `clarity` changes coupled diffusion and protection; it is not a third material variant. Tint is applied once. Accessibility opacity overrides take precedence over Clear's normal transparency.
- Menus use **materialization**, not shared-geometry morphing: fixed final radius, a 4% uniform lift over 240ms, unscaled foreground, reversible optical presence, and nonoverlapping final placement. Appearance inherits from the trigger and stays stable. A large trigger-to-panel stretch was rejected after visual inspection because it produced an elliptical internal optical field. A true native-style shared union is still future renderer work.
- Keyboard focus has one owner per component: inset field boundary, range thumb, and flat selected menu row. Pointer movement updates the active menu row. Reduced Motion removes elastic motion rather than being marketed as a separate “gentler” material.
- The page's scroll-edge scrim follows its surrounding canvas; navbar polarity follows its immediate content. Keeping these separate prevents a white wash over a dark page at a light-content boundary.

The current evidence is recorded in [VERIFICATION.md](VERIFICATION.md). The native SwiftUI harness has not been compiled or captured here. None of these changes establishes exact iOS parity.


## 14. Continuous transmission and scale refinement (v0.3)

The previous masked rim/center approach in §13 is superseded. Its unequal blur/tone branches introduced a contour from the changing blend weight itself, and post-refraction diffusion could feed undefined displacement-map pixels into the visible lens. The new pipeline is **expanded source → uniform scattering → bounded refraction → one tone transfer**. Reflection stays separate. See the dated diagnosis in [Optics §11](research/OPTICS.md).

The source support covers at least three times the largest configured scattering radius plus displacement reach. Displacement and final output are limited to the lens rectangle. Chromium capture alpha still produced a lower/right dimming band on an otherwise uniform scene; normalizing final transmission alpha removed it in the controlled fixture. This deliberately assumes an opaque composited backdrop. Transparent backdrop roots are not validated by that result.

The `liquid-27-v3` profile uses smaller scattering radii and narrower shoulders, while preserving geometric height/normal consistency. Directional reflection includes a dim environment as well as bright sources, giving pale material some definition over pale content without a broad shadow. Light/dark exposure is independently calibrated; these are authored UI parameters, not Apple's shader values.

Effective CSS zoom is included in raster sizing using [`currentCSSZoom`](https://drafts.csswg.org/cssom-view/#dom-element-currentcsszoom), with a 2x minimum, 8x cap, and 2.2-million-pixel budget. A resting range thumb is now separate from its temporary optical layer, so dark adaptation cannot turn the resting control into a dark glass sphere.


## 15. Regular material: transmission before exposure (v0.3.1)

The reported failure was raw oversized text remaining readable inside a small
Regular surface. The previous clarity tuning reduced its source diffusion to
about 0.36 CSS pixels and left a broad dark-mode tonal range. A low density
estimate therefore behaved like a transparent pane rather than protected UI.

Apple's [Materials guidance](https://developer.apple.com/design/human-interface-guidelines/materials)
specifies both diffusion and luminosity adjustment for Regular. This revision
restores a minimum of body diffusion and contrast protection independently of
the scene-density estimate. It does not change the page layout to hide the issue.

A sharper refracted source contributes at the curved shoulder. Its contribution
falls smoothly to zero across that shoulder while the diffuse source takes over.
Both sources have bounded displacement and normalized transmission alpha. They
combine **before** the same tone transfer:

`T = tone((1 - w) * sharpTransmission + w * diffusedTransmission)`

This differs from the discarded implementation in §13: no separate inner and
outer tint/exposure curves exist. On a uniform source, both transmissions equal
C, so their combination is C for every weight. The pixel regression verifies
that the material introduces no internal band on that source. Reflection is a
separate layer; no post-displacement blur can sample outside the displacement map.

The small-surface shoulder uses an elliptical height profile and its matching
analytic derivative. Body tone and reflection are calibrated independently.
The CSS fallback derives its neutral fill from the same linear transmission
endpoints. It approximates the diffusion and tone but does not gain refraction.

Verification covers light and dark oversized text with deliberately zero density
metadata, uniform transmission, fractional DPR, and CSS zoom. Visual inspection
uses the same bar over paper, dark, colored, and overlapping-text backgrounds.
These are browser regressions, not a measured claim of native iOS parity.
