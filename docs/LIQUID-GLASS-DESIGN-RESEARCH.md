# Liquid Glass Design Research

Ankit's independent web material library · Active renderer: `createSurfaces` in `lib/surface.js`

Earlier `liquid-27-v4` investigations are preserved below as implementation history.

Liquid Glass works when geometry, transmitted content, reflected light, readable foreground, and interaction describe the same surface. Blur is only one part of that system. Increasing it cannot repair incorrect geometry, a duplicated outline, or an incoherent lighting response.

This is the current design reference for the library. It consolidates Apple's public design guidance, the supplied **Meet Liquid Glass** transcript, the optics investigation, browser experiments, and lessons from the rejected versions. Earlier studies remain available for their derivations and historical diagnoses. The implementation is a browser approximation; exact native parity requires matched iOS captures, which are not yet available.

## Current study decisions — preserve these

The nine material studies are now the homepage at `http://localhost:4340/`.
The original landing page has been replaced. `/studies/` redirects to the
homepage, preserving the selected section and renderer options. The canonical
markup is `index.html`; scene styles, controllers and original media remain
under `studies/`. The chat concept remains at `/chat/`.

These decisions incorporate the user's visual review and supersede conflicting
proposals in the historical sections below:

- **No extra perimeter on text entry.** The Ask AI capsule and blue composer
  have no custom CSS border, outline or box shadow in their normal resting or
  typing states. A rectangular input ring was wrong; moving that ring to the
  outer capsule was also rejected. Do not restore either. The caret indicates
  text entry, action buttons retain keyboard indicators, and forced-colors mode
  keeps the system indicator.
- **The renderer owns the glass edge.** Refraction, directional edge shading,
  inner highlights and bounce reflections follow the same geometry. Do not
  approximate them by adding hand-tuned inset/outset CSS box shadows, an
  always-visible contour or a painted glow. This requirement is especially
  explicit for the green Send action and blue composer.
- **The green action needs a defined shoulder.** A diffuse green fill with a
  neon lower glow was rejected. Its darker body, directional edge absorption,
  inner reflection and mint bounce are the renderer treatment documented in
  section 18. This is still authored web optics, not recovered Apple shaders.
- **The blue send arrow is a circle.** It is a 44 × 44px circular glass action
  using the same lighting approach, in a cool blue palette. Its submit behavior
  remains native. This is an explicit requested exception to keeping inner
  controls flat; attachment and Search remain ordinary foreground fills.
- **Material state stays local.** Ready/pressed selectors target a surface's
  direct optical children. A parent must not activate an unready child lens or
  supply its optical state accidentally.
- **Keep content sharp and interactions real.** Photo adjustments affect only
  the image. Text and icons remain separate from the optical plane. Playback,
  seeking, filtering, dismissal, countdown and local form actions are working
  controls; no AI, wallet, OS setting or external messaging integration is implied.
- **Inspect the actual state being reported.** Review rest, typing, keyboard
  use, press and narrow layouts in a browser. Check computed outline, border and
  shadow values as well as screenshots. A glass effect is not verified by a
  passing syntax check or a beautiful unfocused screenshot.

The accepted set covers six credited references (music, dark command bar,
round controls, notifications, green action and blue composer) plus three
original studies (photo editing, focus countdown and map navigation).
[Reference credits and component recipes](REFERENCE-RECREATIONS.md) record the
source observations; [verification](VERIFICATION.md) records browser evidence.

The follow-on [Could be helpful](COULD-BE-HELPFUL.md) notes explain the practical
skills behind these decisions. The latest interaction refinement assigns press
feedback to the nearest surface, positions light on first contact, preserves
optical opacity on hover and supports native keyboard activation. Cancellation,
pointer exit and loss of window focus clear feedback; reduced motion removes
compression. Material geometry, tint and resting shadows remain unchanged.

## 1. Apple's material model

In the supplied WWDC25 transcript, Apple describes a digital material that combines lensing with fluid behavior. Its rounded shapes belong to the functional layer above an app's content. The material is meant to reveal that content while making controls unmistakable and comfortable to use. Its evolution draws on Aqua, iOS blur, gesture-driven interaction, Dynamic Island, and visionOS. These are design influences rather than a published renderer specification. [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/)

The transcript's detailed requirements establish several relationships:

- A shape's curvature determines how light defines it and how content bends through it.
- Touch produces immediate illumination and flexible response; motion and appearance are designed together.
- A larger surface becomes more substantial, with stronger scattering and separation.
- Small controls can change light/dark appearance with their surroundings; large presentations keep a stable polarity.
- Shadows, tone, and foreground treatment adapt to preserve legibility.
- Navigation belongs above content. Turning every content card into glass destroys that hierarchy.
- Neighboring controls can form a common material, rather than a stack of separately outlined objects.

These requirements describe the intended experience. They do not disclose Apple's refractive index, light arrangement, blur kernel, surface equation, spring constants, or tint transfer function.

### Regular and Clear

Apple's HIG assigns Regular to situations that need reliable foreground readability, including text-bearing popovers. It combines diffusion with background luminosity adjustment. Clear prioritizes rich media transmission; bright media may need dimming behind its foreground. Clear is therefore a distinct usage choice, not simply Regular with its opacity set close to zero. Glass should remain concentrated in the functional layer. [HIG Materials](https://developer.apple.com/design/human-interface-guidelines/materials)

For this library, Regular is the default. Clear uses bright foreground and a fixed transparent treatment. Accessibility settings can override either variant. A photograph that looks good behind Clear does not establish that it will work over white paper, dense text, or arbitrary application content.

## 2. The newer Apple refinements

The WWDC26 Platforms State of the Union describes stronger diffusion of complex content, a darker edge, brighter specular highlights, and a user setting ranging from very clear to fully tinted. Apple says existing adopters receive these changes at runtime. The same presentation discusses platform-specific sidebar and toolbar changes; those should not be generalized into identical iPhone behavior. [WWDC26 material update](https://developer.apple.com/videos/play/wwdc2026/102/?time=1363)

Our interpretation is to strengthen legibility and optical definition together. It is not a mandate to put a CSS border around every control. A dark optical edge depends on transmitted and reflected light; a fixed stroke paints the same line regardless of illumination. The user's review explicitly rejected that bordered appearance, so the present design uses localized reflection and restrained shadow instead of an always-visible perimeter stroke.

Apple's system appearance slider and this library's `clarity` control are not numerically equivalent. Likewise, a system preference called tinted is different from applying blue or red to a primary action. Our parameters are authored values, not recovered Apple constants.

## 3. Material anatomy

The functional relationships below come from the supplied transcript. The implementation column describes this library, not Apple's internal layer order.

| Part | What it communicates | Current web treatment |
| --- | --- | --- |
| Silhouette | Touchable shape and hierarchy | Rounded CSS clip and a matching rounded-rectangle optical field |
| Transmission | Relationship to underlying content | Live browser backdrop sampling in the enhanced path |
| Refraction | Curvature and optical thickness | Normal-derived displacement with an explicit artistic gain |
| Diffusion | Thickness and foreground protection | Blurred transmission; a sharper contribution at the small Regular shoulder |
| Specular reflection | Surface orientation and illumination | Geometry-derived reflection, Fresnel weighting, and localized virtual light footprints |
| Opposing reflection | Depth on pale backgrounds | A subdued directional dark environment contribution |
| Shadow | Small separation from the page | Compact contact and elevation shadows, moderated by scene density |
| Adaptive tone | Legibility through varying content | Bounded tone intervals, appearance hysteresis, and host-supplied scene information |
| Foreground | Meaning and interaction | Sharp semantic HTML above the decorative optical layers |
| Input illumination | Connection to touch or pointer | Contact-position glow and related reflected-light movement |

The foreground must not be part of the backdrop being blurred. An icon that distorts with the background is a compositing error, not a more immersive material.

## 4. Why glass can work on a blank background

For constant background color `B(x, y) = C`, displacement cannot change the sampled value:

```text
B(x + dx, y + dy) = C
```

This is a direct consequence of the sampling operation. Stronger refraction cannot create visual structure on an empty field. The material must remain identifiable through curvature, reflected illumination, gentle body tone, and elevation.

The practical test is a capsule on flat paper and another on flat dark gray. If either needs a dramatic wallpaper, a heavy outline, or a broad dark halo to exist visually, its lighting and separation are unfinished. Conversely, a faint silhouette on white is not automatically a defect: reflection should be restrained enough that the content still leads.

The virtual environment supplies light variation even when the page is uniform. The current primary highlight is concentrated near part of the upper shoulder, with a weaker opposing contribution. Those highlights taper along the surface instead of forming a complete bright tube.

## 5. Coherent surface geometry

The current optical model starts with the signed distance to a rounded rectangle, positive inside the shape. Let `d` be that distance, `b` the shoulder width, and `p` the shoulder exponent. Our chosen height field is:

```text
t = clamp(d / b, 0, 1)
f(t) = [1 - (1 - t)^p]^(1/p)
h(d) = 0.55 * b * f(t)
dh/dd = 0.55 * (1 - t)^(p - 1) / f(t)^(p - 1)
```

The surface normal follows the derivative of this same height field. Small surfaces currently use `p = 2`, an elliptical shoulder. Large surfaces retain `p = 4`. This is our controllable geometry, not an Apple formula.

An earlier version used different effective heights for ray travel and normal calculation. That meant refraction and illumination described different objects. The correction was to derive both from one field and label the additional displacement multiplier separately.

Height reaches zero at the silhouette. Clamping the height itself to a small positive value had created a finite optical step at the edge. Numerical regularization belongs in the derivative calculation, not in an invented wall of glass outside the visible shape.

CSS and the optical model must agree on dimensions and radius. The supported integration convention is a uniform pixel radius or a capsule. Arbitrary asymmetric corner radii are not a verified geometry contract.

### Refraction and Fresnel

Snell's law relates incident and transmitted angles through the index ratio. Fresnel describes how reflection changes with angle. For an air-to-index-1.5 interface, normal-incidence reflectance is approximately four percent. The library uses a Snell-based ray direction and Schlick's Fresnel approximation. [PBRT on reflection and transmission](https://www.pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission)

The resulting screen-space displacement receives a `3.2` artistic gain. That gain is intentionally separate from the height field. The implementation is not a full glass volume: it does not trace a second interface, multiple internal reflections, wavelength-dependent dispersion, or illumination focused onto a receiving surface.

## 6. Transmission and diffusion

Small Regular surfaces use two bounded transmission branches. One begins with very slight source diffusion and preserves more detail at the curved shoulder. The other receives stronger diffusion to protect the interior. A smooth geometry-derived weight blends them before one shared tone transfer.

```text
Live backdrop
  ├─ slight diffusion → bounded refraction ─┐
  └─ body diffusion   → bounded refraction ─┤
                                           ↓
                               complementary shoulder blend
                                           ↓
                                  one common tone transfer
                                           ↓
                          clipped material + separate reflection
                                           ↓
                                     sharp foreground
```

In compact form:

```text
T = tone((1 - w) * sharpTransmission + w * diffusedTransmission)
```

This order matters. Previously, different blur **and tone** treatments were blended across an inner mask. That produced an apparent patch within the glass. A smoothly interpolated mask can still be visibly wrong when its two inputs have different exposures. On a uniform source, the current branches share the same color and exposure, so changing the blend weight cannot introduce an interior color boundary. The uniform-source pixel test checks this property with reflection and shadow isolated.

The source is blurred before displacement. Displacement output is bounded to the valid optical-map region. The filter support covers the maximum authored blur kernel plus displacement reach. Blurring after an unbounded displacement can pull undefined map pixels into the visible surface; SVG primitive regions and undefined input pixels make this a real implementation concern. [W3C Filter Effects](https://www.w3.org/TR/filter-effects-1/#FilterPrimitiveSubRegion)

Large surfaces and Clear currently use a single diffusion branch. In particular, the present large demonstration lens is not a validated recipe for text-heavy menus. The separate menu-protection experiment was not incorporated into the live renderer. Geometry size and semantic purpose still need a cleaner separation before claiming a universal material system.

### Opaque backdrop assumption

The enhanced path normalizes transmission alpha after browser backdrop capture. This removed an observed lower/right dimming artifact over a uniform opaque scene. It assumes an opaque composited backdrop; it is not evidence that transparent backdrop roots work correctly. The limitation belongs in integration decisions, especially for composited overlays and embedded applications.

## 7. Readability and tone

The current Regular treatment maps transmitted values into a controlled interval:

```text
output = floor + (ceiling - floor) * input
```

Small controls keep a minimum of diffusion and contrast protection even when the host reports no text density. This directly addresses the failure where a large heading remained readable inside the material and competed with the navigation labels.

Scene density and clarity alter the interval and diffusion together. The calculation is an authored policy applied to color channels, not automatic semantic understanding of background text. It can also change saturation because it is not a luminance-only color transform.

The final audit found that dense content with maximum protection could push the requested light floor above the ceiling on a large surface. That produced a reversed, partially clipped mapping. The revised calculation bounds the floor below the ceiling and preserves at least a `0.02` normalized transmission span. Sixty combinations of size, appearance, density, and clarity are checked for finite, bounded, increasing curves.

The CSS fallback derives a neutral fill from the same interval. If `a = 1 - ceiling + floor`, a fill of `floor / a` with opacity `a` reproduces the linear tone mapping under ordinary source-over composition. Browser filtering and saturation can still make the fallback differ perceptually from the enhanced renderer.

Appearance selection and tone adaptation are separate. Small controls use hysteresis to avoid flipping repeatedly at one brightness threshold. Large controls retain their preferred appearance. Tone curves interpolate over time; the foreground changes polarity at a protected intermediate value.

## 8. Highlights without a border

Two defects produced the bordered appearance: explicit half-pixel inset strokes, including a late dark-mode override, and reflected lighting that continued along almost the entire shoulder. A canvas contour added another edge signal.

The current resting material removes those strokes and the uniform contour term. Geometry still determines reflected directions, but spatial envelopes localize the principal and opposing light contributions. This is an authored approximation of a limited lighting environment, not traced finite area lighting or Apple's undisclosed light map.

Removing a stroke must not remove all evidence of shape. Preserve a localized highlight, a quiet opposing reflection, and small elevation cues. Brightness should vary around the contour and respond coherently to input. A uniformly glowing perimeter, equally strong on every side, reads like decoration.

Keyboard focus remains an explicit interaction state. Removing the material's idle ring does not justify hiding focus or increased-contrast boundaries.

### Recorded edge comparison

Before removal of the continuous perimeter:

![Glass with a continuous perimeter and long upper highlight](research/figures/edge-dark-before.png)

After removal, with localized shoulder reflection:

![Glass with a localized highlight and no drawn resting perimeter](research/figures/edge-dark-after.png)

These are browser captures of this project at the same viewport and zoom, not native Apple references.

## 9. Shadows and tint

Shadow communicates separation from the page. It should not supply the whole identity of the object. The current material uses a compact contact shadow and a low-opacity elevation component; density can increase their strength. A faint ambient-color contribution connects the shape to surrounding color.

The broad dark wash seen over the paper demonstration came from the scroll-edge overlay, not solely from the capsule shadow. Isolating layers was necessary to distinguish them. The soft scroll-edge effect now has no tint and is inactive over uniform content. A larger blur on the capsule would not have fixed that separate overlay.

Tint should emphasize a primary action while retaining a relationship to the backdrop. The old implementation applied two colored overlays, effectively hiding most underlying content. The current implementation applies tint once. It remains a color overlay approximation, not Apple's brightness-conditioned family of tinted tones or a Beer–Lambert absorption model.

Do not add rainbow fringes or a bright exterior glow as substitutes for missing curvature. A physical caustic is focused illumination arriving on another surface, not the warped image visible through a lens. The library's ambient spill is an elevation cue, not a caustic simulation.

## 10. Interaction and motion

The supplied transcript describes immediate illumination beneath the contact point, flexible response, nearby influence, and optical materialization. These establish behavior goals; they do not specify a web animation curve.

The current renderer begins feedback on pointer-down, shares a limited pulse with nearby surfaces, and eases reflected-light direction using elapsed time. Its final interaction refinement keeps the contact glow at the current pointer location after a press, instead of leaving it at the previous click while the reflection moves elsewhere. Keyboard activation uses a central contact position.

A press still scales a rendered element. That is a useful bounded response, but it does not recompute a continuously deforming physical volume. Nearby glow is not a propagating liquid simulation. The animation loop stops after its state settles rather than running a permanent idle shimmer.

Apple's `materialize` transition permits foreground fading while animating the glass, without matching another shape's geometry. Therefore, the rule “glass must never use opacity” is too broad. Separate foreground presentation from optical presence. [Apple materialize](https://developer.apple.com/documentation/swiftui/glasseffecttransition/materialize)

Apple's container API combines participating shapes so they can blend and morph together. The web library shares interaction management but does not produce that common silhouette. Separate complete capsules with a glow between them are not a shared glass union. [GlassEffectContainer](https://developer.apple.com/documentation/swiftui/glasseffectcontainer)

The present menu controller keeps typography separate from its optical surface, uses a restrained reversible lift, and resolves its final position outside the originating toolbar. A full trigger-to-panel morph remains a separate rendering task. Native controls can acquire interactivity through Apple's material APIs; on the web, semantic HTML and the optical enhancement remain distinct responsibilities. [Applying Liquid Glass to custom views](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views)

## 11. Accessibility and state

The supplied transcript treats accessibility as a modification of the material rather than a competing visual theme. Our acceptance rules are:

- Reduced transparency increases obscuration and removes backdrop optics where necessary.
- Increased contrast supplies stronger separation and foreground contrast, even for Clear.
- Reduced motion suppresses elastic response and moving light; application preferences cannot override active system reductions.
- Keyboard focus remains visible and separate from pointer hover.
- Native buttons, links, sliders, and checkboxes retain their semantics and input behavior.
- Decorative canvases and optical layers never intercept input or enter the accessibility tree.

A focus outline is not a glass defect. A pointer-generated focus ring or several nested outlines can be. Search fields and sliders each need one deliberate focus treatment. The resting range thumb stays a plain visible control; its optical child appears temporarily during pointer adjustment.

## 12. Lessons from the rejected versions

| Visible failure | Cause or supported diagnosis | Design rule |
| --- | --- | --- |
| Rough lower curves | Fractional CSS geometry and raster density could disagree | Preserve fractional dimensions and sample at actual map pixel centers |
| Rectangular shadow patch | Effect bounds and separate overlays could remain visible | Isolate shadow, backdrop, and scroll edge before changing blur |
| Broad dark band over paper | Scroll-edge overlay, independently reproduced | No tinted soft scrim over an otherwise uniform scene |
| Bright inner patch | Rim and center used different tone treatments | Blend transmission before a common exposure operation |
| Background heading reads through glass | Diffusion and tone protection were reduced too far | Regular needs a readability floor independent of perfect sampling metadata |
| Everything looks frosted | Global tuning erased content and refraction | Review edge information, body diffusion, and tone independently |
| Glass looks outlined | CSS inset strokes, a canvas contour, and persistent lighting stacked | No uniform resting stroke; localize reflected illumination |
| Tinted button looks opaque | Duplicate tint layers compounded coverage | Apply tint once and compare it over several backdrops |
| Hover looks like another object | Filled or separately refractive row treatment | Use one material surface; interaction emphasis belongs within it |
| Menu has a bright/dark division | Lens-like transmission is insufficient for text-bearing panels | A menu needs its own protection policy; this remains open in the live system |
| Dark slider thumb looks like a marble | Resting thumb inherited adaptive dark glass | Separate resting control appearance from temporary optical feedback |
| Contact light remains at the last click | Hover updated reflection but not contact position | Both light cues must follow the current input point |

The repeated lesson is to isolate the responsible layer. Changing every material parameter after each screenshot made defects migrate between components. A useful refinement has a specific failure case, a controlled comparison, and a check that the correction does not remove another essential cue.

## 13. Current implementation settings

These are authored defaults and engineering limits. They are not Apple specifications.

| Setting | Current value or behavior |
| --- | --- |
| Nominal refractive index | `1.5` |
| Optical height / shoulder width | `0.55` |
| Artistic displacement gain | `3.2` |
| Small shoulder | `6 CSS px`, exponent `2` |
| Large shoulder | `8 CSS px`, exponent `4` |
| Default clarity | `0.7` |
| Small body diffusion at default clarity, zero density | `6.4 CSS px` |
| Small sharp-source diffusion | `0.35 CSS px` |
| Large diffusion at the same defaults | `0.632 CSS px`; demonstration treatment, not a menu specification |
| Tone adaptation time parameter | `110 ms` exponential response |
| Map sampling request | At least `2×`, adjusted for DPR and effective CSS zoom |
| Raster limits | `8×` maximum and `2.2 million` pixels per surface; budget can reduce effective density |
| Resting perimeter | No CSS stroke or uniform canvas contour |

The current renderer uses 8-bit displacement encoding and display-space color operations. Its precision and energy handling differ from a high-precision physically based renderer. Browser refraction is enabled on the verified Chromium path; Safari and Firefox receive the CSS material. A successful CSS parser test alone does not establish correct SVG backdrop rendering.

Scene adaptation normally uses a host-provided sampler. The showcase has an optional registered-DOM sampling experiment where supported. Neither mechanism means that arbitrary application DOM is automatically captured or understood. Consumers need meaningful scene metadata, a supported registered source, or conservative defaults.

## 14. Verification and remaining work

Review the same surface over flat white, gray, dark, color, dense text, and a hard light/dark split. Inspect resting, hover, press, release, cancellation, keyboard focus, and accessibility states. Repeat at fractional DPR and zoom. Enlarged screenshots help diagnose pixels but must be paired with normal-size viewing.

Current automated coverage checks optical height/normal consistency, symmetry, identity-medium refraction, Fresnel endpoints, fractional raster sizing, protected text, uniform transmission, tone-range validity, focus ownership, lifecycle, and browser interaction. Passing those checks establishes specific behavior; it does not score native resemblance. [Verification record](VERIFICATION.md)

The next substantive priorities are:

1. A stable, readable recipe for text-heavy panels that does not inherit the demonstration lens's low diffusion.
2. Matched native captures with device, OS build, material variant, content, scale, and accessibility settings recorded.
3. Measurements of tint, adaptation, and interrupted motion against those captures.
4. A shared shape/compositor model before claiming native-style unions or full morphing.
5. Physical-device Safari and assistive-technology validation, plus active frame-time measurements on mobile hardware.

Do not expand those into another simultaneous visual rewrite. Preserve the accepted material appearance, change one layer or behavior at a time, and retain a comparison that explains the result.

## 15. Detailed studies and implementation map

- [Apple material evidence](research/APPLE-MATERIAL.md): public design statements, API semantics, version distinctions, and reference-video observations.
- [Optical foundation](research/OPTICS.md): geometry derivations, physical limits, original inconsistencies, and sampling analysis.
- [Rendering parity investigation](research/RENDERING-PARITY.md): browser architecture, capture protocol, and original implementation debt.
- [Research history](RESEARCH.md): initial brief and chronological experiments. Earlier proposals are historical, not all current behavior.
- [Integration guide](INTEGRATION.md): lifecycle, framework ownership, and CSS token responsibilities.
- [`lib/optics.js`](../lib/optics.js): geometry, refraction, Fresnel, and appearance selection.
- [`lib/glass.js`](../lib/glass.js): filters, transmission, localized reflection, adaptation, and input lighting.
- [`lib/profile.js`](../lib/profile.js): central optical profile.
- [`lib/glass.css`](../lib/glass.css): material composition, accessibility treatments, and control styles.

The supplied WWDC25 transcript remains the source for the detailed foundational design behaviors summarized here. Public Apple documentation establishes API and design intent; the geometry, shader construction, parameter values, and browser diagnoses are our own implementation research.

The subsequent [web implementation reference study](WEB-REFERENCE-STUDY.md)
compares liquid-glass-react, Liquid Glass Studio and Liqui Design, and records
the optical decisions for the separate chat application experiment.

## 16. Four application reference studies

The subsequent `/studies/` page tests whether one reusable material can support
four distinct content contexts. These are visual studies of third-party work,
not new evidence about Apple's private implementation. The
[recreation guide](REFERENCE-RECREATIONS.md) records credits, working APIs,
original asset provenance and browser limitations.

- [Rener Aljustyo's music player](https://liquidglassdesign.com/gallery/music-player-liquid-glass)
  separates a transparent center from a broad refracting shoulder. This informed
  the `media` recipe: low diffusion and tint, directional reflection and small
  RGB-separated sampling. The transport stays ordinary sharp HTML within one lens.
- [Shamnad's “Tab Bar UI”](https://liquidglassdesign.com/gallery/liquid-glass-tab-bar-ui)
  actually presents an Ask AI input capsule with a detached close button. It
  informed the darker `ink` recipe and compact shared-control geometry. A clear
  reading hierarchy matters more than maximizing transparency in every context.
- [GHJ's phone presentation](https://liquidglassdesign.com/gallery/phone-presentation)
  uses circular controls over red foliage and blue sky. The `lens` recipe keeps
  this backdrop visible and bends color at the shoulder, while semantic white
  controls remain sharp. The implementation's settings are local previews.
- [Alexi Ermakov's notifications](https://liquidglassdesign.com/gallery/notifications)
  combine date groups, aligned transaction values, quiet cards and selective
  status color. The `notice` recipe protects text more than the media lens.
  Filtering uses one flat indicator within a shared lens, avoiding glass-on-glass.

The engineering result is explicit presets plus independent controllers for
native audio, segmented selection, toggles and dismissal. Optional dispersion
now uses different RGB backdrop offsets rather than a painted spectral border.
Its values remain artistic pixel displacements, not measured spectral optics.
Canvas reflection and SVG refraction share geometry; blur and tint remain
independently adjustable. The source designs' artwork is not redistributed:
the studies use original generated images, procedural backgrounds and synthesized
audio. Safari/Firefox retain the CSS fallback. No native parity conclusion follows
from the visual references or these browser demonstrations.

## 17. Tinted actions, light composition, and follow-on studies

The user identified a rectangular blue focus outline inside the dark Ask AI
capsule. The material itself was accepted; the input decoration broke its
geometry. Inspection found a CSS cascade problem: the later site-wide
`input:focus-visible` rule overrode the original component's resting `outline:0`.
The fix is a specific `.liquid-command input:focus-visible` reset paired with a
visible neutral outline on `.liquid-command:has(input:focus-visible)`. Focus is
preserved, but belongs to the compound control. The light textarea composer uses
the same rule. Forced-colors mode uses the system Highlight color. This is an
interaction-layer correction; the successful refraction profile was not changed.

### Two more references

[Enrico's glass green button](https://liquidglassdesign.com/gallery/glass-green-button)
shows a pale, desaturated green body, dark green text, a concentrated upper
highlight and a mint lower edge. The supporting action is visually quieter.
Our study places a green Send capsule beside a plain Edit action on a matte
sheet. The green is a translucent gradient above the shared material, not a
solid green replacement for it. A small local highlight and shadow describe its
edge. This is an authored tint recipe; it does not claim spectral absorption or
Apple's adaptive color mapping. Reduced-transparency and increased-contrast
settings replace its custom translucent gradient with an opaque pale green.

[Em's ChatGPT composition](https://liquidglassdesign.com/gallery/chatgpt-liquid-glass)
uses a light blue environment, a broad translucent composer and a blue Search
action. Its most useful lesson is scale separation: the outer surface can be
large and quiet while one smaller action carries saturated color. Our composer
uses the existing `composer` profile with 4px diffusion, 9px requested peak
movement and 0.24 base tint. Attachment and Search controls are thin foreground
fills with restrained highlights; they do not initiate another backdrop-filter
pass inside the parent. The textarea remains sharp and editable. Submission and
attachments are local previews, not a connected ChatGPT service.

Both source images were inspected. They remain external references, linked and
credited in the page; their artwork was not included in the package.

### Three original experiments

1. **Photo editing:** the existing crimson photograph is the changing content
   layer. Natural/Mono/Warm treatments and brightness modify that image only.
   A dark shared toolbar protects the labels, and Compare temporarily bypasses
   the adjustments. Filtering a parent containing both image and controls would
   also filter the text; keeping them as siblings avoids that mistake.
2. **Focus on paper:** a pale background intentionally offers few refraction
   cues. Rounded geometry, localized reflection and a restrained contact shadow
   carry the form; increasing blur cannot invent missing background detail.
   The countdown is a separate reusable controller. It computes remaining time
   from a wall-clock deadline, pauses explicitly, and clears its interval and
   listeners on teardown. The timer output does not announce every second.
3. **Map navigation:** an original SVG supplies dense lines, blocks and labels.
   A more protective panel makes the destination readable. Mode selection changes
   the visible route and estimate together. At narrow widths the map fits above
   the card so its destination remains visible instead of being cropped away.
   Routes are fictional; there is no geolocation or external map service.

### What to carry forward

- Keep the optical renderer stable when the defect is focus, hierarchy or layout.
- Use one glass surface for each compound control and ordinary fills for children.
- Tune transmission to context: clear media, protected text, selective primary tint.
- Document what is CSS art direction versus actual refracted backdrop sampling.
- Derive visual states from working controls, then verify keyboard behavior,
  reduced preferences, narrow layouts and teardown. A beautiful resting image
  alone does not establish a reusable component.

## 18. Correction: a focus outline is not an optical edge

Review of the light composer showed that the full-surface focus outline added
in section 17 doubled the renderer's own silhouette. Its action buttons also
had CSS inset highlights and drop shadows. Those decorations were removed,
rather than retuned. Text entry now uses its caret; action buttons retain
keyboard focus and forced-colors mode retains its system indicator.

The green action's CSS bevel and mint glow also made its body look diffuse.
Its current fill is darker and quieter, with no CSS box shadow. Directional
outer-shoulder absorption, an inner reflection and a mint bounce are now painted
using the existing renderer's distance/normal field. The treatment is opt-in;
other material profiles retain their existing defaults. This preserves a single
source for the glass geometry instead of layering hand-authored CSS boxes over it.

Browser inspection explicitly checks the focused composer, attachment control,
Search action and resting Send action for `box-shadow: none` and the absence
of extra normal-mode outlines/borders. The correction concerns these compositions;
it does not claim that every unrelated stylesheet in the project is shadow-free.

## 19. Current text-entry invariant

Both the dark Ask AI capsule and the light composer must remain free of custom
CSS outlines, borders and box shadows at rest and while typing. The remaining
Ask AI `:has(input:focus-visible)` perimeter was removed after review; moving a
rectangular focus border to a capsule was not a sufficient correction. Do not
reintroduce that rule. Optical reflection defines the shape, the caret marks
text-entry focus, and individual action buttons retain keyboard indicators.

At the user's request, the composer's send arrow is a true circular lens using
the same directional lighting as the tinted Send action, adapted to blue. Its
width and height are equal, and its native submit semantics remain intact.
