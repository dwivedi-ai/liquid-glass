# Liquid Glass: web implementation reference study

This study records the source-code findings behind the separate chat application
experiment. It supplements the [main research](LIQUID-GLASS-DESIGN-RESEARCH.md).
Repository branches and websites were inspected on 16 November 2026; their
implementations can change. The comparisons below describe inspected code, not
a measured visual ranking or a claim of exact Apple rendering parity.

## 1. Three references, three useful roles

| Reference | Rendering architecture | Most useful lesson | Integration boundary |
| --- | --- | --- | --- |
| [rdev/liquid-glass-react](https://github.com/rdev/liquid-glass-react) | CSS backdrop filtering, SVG displacement and CSS reflection layers | Real background displacement can remain separate from semantic React content | Browser-specific SVG backdrop support; styling and motion are approximations |
| [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio) | WebGL2/WebGPU scene with background, two blur passes and a material pass | Shared shape geometry can coordinate refraction, glare, diffusion and merging | It owns image/video background textures; it is not arbitrary live-DOM capture |
| [Liqui Design](https://liqui.design), linked by [Liquid Glass Design](https://liquidglassdesign.com/) | React/Base UI primitives above a canvas-generated SVG displacement kernel | Scale optics by component, cache optical resources, and keep one surface per control group | Refraction is Chromium-only in its supported implementation; other browsers receive frost |

Liquid Glass Design is a reference gallery. Its linked Liqui library is the
implementation. Gallery screenshots and generated style prompts are visual
inspiration, not evidence about Apple's private shaders or accessibility
behavior.

## 2. What the React reference actually does

The rdev component keeps foreground children above a separate backdrop span.
That span applies CSS blur/saturation and an SVG filter. Its SVG filter samples
a displacement image, displaces RGB channels at slightly different strengths,
isolates them with color matrices and recombines them. Two masked gradient
layers, inset shadows and blend modes supply apparent reflective edges.
Pointer position changes their gradients and the component's transform.
[Component source](https://github.com/rdev/liquid-glass-react/blob/master/src/index.tsx)

Its procedural “shader” mode computes a displacement image in JavaScript using
a 2D canvas. It does not mean that the whole component is rendered by a live
WebGL fragment shader. Its default blur is approximately 6px; its `overLight`
setting explicitly increases blur, adds dimming and strengthens shadow.
Adaptation therefore depends on author configuration rather than automatic
native scene interpretation.
[Map generation](https://github.com/rdev/liquid-glass-react/blob/master/src/shader-utils.ts)

The useful separation is background optics versus sharp foreground. Its masked
edge layers also demonstrate that an edge need not be a uniform CSS stroke.
We should not adopt its strong shadows, saturated hover overlays or transform
amplitudes without reviewing them against the restrained app composition.

## 3. What Studio contributes

Studio renders a background texture, blurs it in two separable passes and gives
the final material shader both sharp and blurred textures. It can choose which
to sample by distance from the glass edge. This prevents blur from destroying
all the detail that makes refraction visible.
[Pass setup](https://github.com/iyinchao/liquid-glass-studio/blob/main/src/App.tsx)

Its shape field combines a circle and rounded rectangle with a smooth union.
The corner function supports a superellipse exponent. Gradients of the field
supply directions for refraction and glare. Because the effects use a common
field, the connecting neck between merging objects can behave as one surface.
Overlapping two independent CSS capsules would not achieve this.
[Shape functions](https://github.com/iyinchao/liquid-glass-studio/blob/main/src/shaders/lib/sdf.glsl)

The final shader uses a Snell-inspired edge profile, RGB sampling offsets,
distance-based reflection weighting and angle-controlled glare. Some highlight
colors derive from the sampled backdrop and are adjusted in LCH space. The
final reflection weighting is an authored edge-distance curve; it is not a
complete physical Fresnel solution or spectral renderer. Its intermediate
rendering stages are useful debugging tools: inspect the shape, normals,
refraction and lighting independently before evaluating their sum.
[Material shader](https://github.com/iyinchao/liquid-glass-studio/blob/main/src/shaders/fragment-main.glsl)

The essential constraint is the source texture. Studio can freely sample the
images/video it owns. It does not supply a general solution for obtaining the
browser's arbitrary composited DOM as a GPU texture. Its README still lists UI
content inside the shape as unfinished. Use it as a material reference, not
as proof that switching the app to WebGPU will automatically solve integration.
[Project status](https://github.com/iyinchao/liquid-glass-studio/blob/main/README.md)

## 4. Liqui's optical construction

Liqui computes a 128-entry profile lookup table from a height function. Its
`squircle` profile uses a fourth-root shoulder; its `convex` profile uses a
circular shoulder. Surface slope supplies an incident angle, refractive index
1.5 supplies a Snell-style bend, and remaining height supplies lateral travel.
The resulting displacement magnitude is normalized and multiplied by an
explicit refraction strength. This is an authored optical model, not recovered
Apple constants.

The map and reflection image share a signed-distance field. Where supported,
the field matches CSS `corner-shape: squircle`; capsules and discs retain
circular ends. A shape's CSS clip and its displacement geometry must agree,
otherwise the corner will show a seam regardless of the quality of its shading.

Its reflection layer is deliberately much narrower than its refracting bezel:
roughly a one-pixel directional highlight, a small diffuse falloff and shade on
edges facing away from the light. The classic finish lights both ends of a
light axis. The prism finish uses one diagonal key light, a darker opposite rim
and an optional hairline. We should treat the hairline as optional, because the
user has repeatedly rejected continuous outlined glass.
[Kernel and lighting implementation](https://github.com/leefanv/liqui-design/blob/main/packages/glass/src/LiquiGlass.tsx)

### Composition and decoding

Liqui uses these layers:

1. A stable CSS backdrop blur/saturation plane.
2. A displacement-only backdrop plane.
3. An adjustable tint gradient.
4. A generated reflection image.
5. Semantic, undistorted foreground content.

Its source documents a Chromium issue: while `feImage` decodes, a combined
filter chain can temporarily fail, including its base blur. Separate planes
leave a readable base surface visible while refraction becomes ready. It
hoists filters into a persistent SVG registry, caches geometry images and
prewarms reflection images to reduce reopening delays.
[Layer implementation](https://github.com/leefanv/liqui-design/blob/main/packages/glass/src/glass.css),
[Filter registry](https://github.com/leefanv/liqui-design/blob/main/packages/glass/src/filterRegistry.ts)

The registry's least-recently-used eviction is not an explicit active-reference
count. Do not copy that strategy blindly into an application with many active
surfaces. Likewise its raster-resolution decisions should not replace our
fractional-DPR checks: a thin specular feature needs sufficient sampling.

### Tone, scale and component ownership

Liqui protects contrast with a gentle nonlinear shadow lift and highlight
rolloff, then adds an independently adjustable tint. Its geometry parameters
scale per component: the inspected input uses refraction scale 60 and bezel
12px; toolbar 70/15px; menu 120/20px. These are SVG displacement scales, not
literal thicknesses. With a full-range displacement map, peak movement is
approximately half the configured scale.
[Input](https://github.com/leefanv/liqui-design/blob/main/apps/www/registry/liqui/ui/input.tsx),
[Toolbar](https://github.com/leefanv/liqui-design/blob/main/apps/www/registry/liqui/ui/toolbar.tsx),
[Menu](https://github.com/leefanv/liqui-design/blob/main/apps/www/registry/liqui/ui/menu.tsx)

Controls inside a toolbar are flat overlays on the toolbar's one optical
surface. Inputs are transparent semantic controls inside a surface wrapper.
Menu items inherit concentric corners; popups are positioned clear of their
triggers. This avoids a second lens sampling the first lens's tint and rim.

“Clear” is overloaded in web libraries. Liqui's `material="clear"` rendering
tier disables backdrop filtering; its `frost` control is the separate density
dial. Neither name should be silently equated with Apple's native Clear
material contract.

## 5. Why our previous material can lose its glass cues

These are numerical implementation findings, not a claim that a single
parameter explains every screenshot:

- Sampling the existing `surfaceAt()` with its current small-surface profile
  yields only about **1.55px peak displacement** at a 6px bevel. The large-surface
  profile's fourth-root shoulder reaches about **5.18px** at an 8px bevel. The refractive-gain
  value 3.2 is not itself a pixel displacement and can sound stronger than the
  resulting effect looks.
- At default clarity 0.7 and zero declared detail, small light Regular maps the
  background into approximately **0.6825–0.99**. That raises black to about
  174/255 before reflection. It protects foreground text but suppresses much
  of the source contrast needed to see bending.
- Diffusion and reflection cannot compensate for weak visible displacement.
  Increasing their strength can instead create a frosted panel or an inflated
  glossy button.

The lesson is to make actual displacement, diffusion and tone protection
independently inspectable. Do not hide all three behind an ambiguous “clarity”
control while tuning a new material.

## 6. Decisions for the separate chat experiment

These are starting hypotheses to validate in-browser, not Apple specifications:

- Use one shared shape field for the clip, displacement and reflection.
- Begin with a wider 10–18px refracting shoulder on substantial controls, but
  confine the brightest reflection to approximately 0.6–1.2px with a short soft
  falloff. A wide refracting region does not require a wide painted highlight.
- Expose actual peak displacement. Start around 5–8px for small controls and
  9–14px for the composer, then inspect text and straight lines moving behind
  them. Liqui's much stronger displacement is a reference, not a target.
- Keep a decode-safe base surface. Use modest diffusion for navigation; add
  protection where editable text or menus require it. Avoid a uniformly pale
  tone floor that erases the background.
- Use one coherent light direction with restrained secondary reflection. Avoid
  stacking a generated specular image and a second CSS bevel on the same edge.
- Reserve dispersion for a subtle optional enhancement. Three-channel
  displacement costs more, and colored fringes on every control are distracting.
- Keep conversations in the content layer. Apply glass to floating navigation,
  sidebar, composer and contextual controls; use flat foreground affordances
  inside each shared surface.
- Verify flat light, flat dark, colored edges and scrolling text. An untextured
  background cannot reveal refraction; directional reflection and restrained
  depth cues must carry the shape there.
- Preserve keyboard focus, reduced-motion and reduced-transparency behavior.
  Full Chromium refraction does not establish Safari/iOS fidelity.

## 7. Reuse and evidence limits

Liqui's repository and glass package carry the MIT license, copyright 2026
Fan Li. If code is copied or substantially adapted, preserve its copyright and
license notice. Following source review, `lib/surface-optics.js` now adapts Liqui's
actual profile lookup and shape-field functions. Its source header pins the
upstream revision and lists our changes. The exact MIT notice is retained in
`docs/licenses/liqui-design-MIT.txt`. The compositor, reflection painter and chat
app are maintained here. See [the application material API](APPLICATION-MATERIAL.md).
[License](https://github.com/leefanv/liqui-design/blob/main/packages/glass/LICENSE)

All three are independent web recreations. None establishes exact native
parity. The app must be evaluated against controlled native references before
claiming a specific iOS match. Browser screenshots establish the appearance of
our web implementation, not Apple's internal material behavior.
