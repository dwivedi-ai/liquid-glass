# Optical foundation and implementation audit

Research date: 16 November 2026. This document audits the original `lib/optics.js`, `lib/glass.js`, and glass stylesheet before the current refinement. It recommends a model; it does not claim that the recommended changes have already been implemented. Apple-specific design and release claims belong in the companion Apple research. The target is the latest Liquid Glass behavior selected for this project, including stronger diffusion and more defined specular edges.

## 1. What physics can and cannot give us

The material should have internally coherent geometry, refraction, and reflection, then add explicitly named interface behaviors for readability. A physically plausible lens is a useful foundation. A literal glass simulation is not the product requirement: it can produce dark total-internal-reflection bands, unreadable distorted text, multiple reflections, and excessive visual activity.

Three evidence classes must stay separate:

1. **Established optics:** Snell refraction, angular Fresnel reflection, optical-path absorption, and geometric normals.
2. **Our approximation:** a rounded rectangular height field, an orthographic camera, screen-space backdrop sampling, a virtual studio environment, and controlled transmission blur.
3. **Interface design:** background-aware tone mapping, contrast protection, contact illumination, spring motion, and accessibility overrides. These are not predictions of ordinary glass physics.

Apple's public descriptions do not reveal its private shaders or all material parameters. A match therefore needs reference captures and perceptual measurements, not a claim that using the same words proves parity.

### Why the blank background matters

For a constant background image `B(x,y)=c`, any coordinate warp returns the same color: `B(x+dx,y+dy)=c`. Increasing refraction cannot define a transparent object on that image. A spatially uniform reflected environment also cannot create a highlight pattern. In the ideal lossless, uniformly illuminated limiting case, a transparent object can lose most of its visible identity.

Our deliberate UI environment must therefore contain a dim neutral field and broad bright sources, even when the page itself is blank. Reflection of that environment defines curvature. A restrained contour and elevation shadow provide additional layer separation. This is why adding more blur or displacement to a blank page often has no useful effect, and why adding a giant shadow creates a plastic badge rather than a delicate lens.

The recommended appearance hierarchy is: a clean silhouette, a narrow moving specular region, a softly defined opposite edge, coherent transmitted content, and a quiet external shadow. The page's content supplies color; the virtual environment supplies the readable shape.

## 2. One surface must generate both normals and optical depth

The audited implementation computes a rounded-rectangle signed distance `d`, positive inside, and an outward planar unit direction `g=(gx,gy)`. Its quartic shoulder is a useful artistic profile:

```text
t = clamp(d / b, 0, 1)
f(t) = [1 - (1-t)^4]^(1/4)
h(d) = H f(t)
f'(t) = (1-t)^3 / f(t)^3
slope = (H/b) f'(t)
n = normalize(gx*slope, gy*slope, 1)
```

Here `b` is the bevel width and `H` is the lens height. Because `g=-∇d`, this agrees with the height-field normal `normalize(-∂h/∂x,-∂h/∂y,1)`. These equations are our derivative of the chosen profile, not an Apple formula.

**Current inconsistency:** the code uses `H=2.2b` for ray travel but `H/b=0.55` for normals. Those values describe different surfaces. This factor-of-four difference can be an intentional refractive amplification, but must not be hidden inside a supposedly physical height field.

**Boundary problem:** `t` is clamped to `0.001` before calculating both the profile and its slope. At `b=9`, the nominal silhouette already has approximately `4.98px` of optical height and `5.25px` of displacement. That is a numerical shortcut creating a finite jump at the edge.

Recommended implementation:

- Let height reach zero at `d=0`; outside the shape, return zero contribution.
- Regularize the singular derivative separately. Either cap slope or evaluate the derivative at a small positive `t`. Keep this explicitly separate from height.
- Start with `H≈0.55b` to retain the existing shoulder normals. If the resulting distortion is too quiet, use a documented `refractionGain` after physical ray displacement. Tune it against captures rather than pretending it changes glass thickness.
- A small optional base thickness can be physically meaningful, but requires explicit side-wall geometry. Do not accidentally introduce it with an epsilon clamp.
- A different shoulder profile is acceptable if it better matches the target. Test continuity at both the silhouette and the flat interior; avoid an arbitrary bump that makes a second rim.

Original-model diagnostic, using a `240×60px` capsule and `b=9px`:

| Distance inside edge | Height used for travel | Slope used for normal | Derivative of that height |
|---:|---:|---:|---:|
| 0px | 4.978px | 34.515 | 138.058 at the clamped sample |
| 0.1px | 9.053px | 5.564 | 22.255 |
| 0.5px | 13.313px | 1.524 | 6.097 |
| 1px | 15.502px | 0.805 | 3.220 |
| 2px | 17.668px | 0.364 | 1.457 |
| 4px | 19.311px | 0.102 | 0.407 |
| 9px | 19.800px | 0 | 0 |

At the exact clamped boundary the actual implemented height derivative is not the tabulated analytic derivative; the table exposes the inconsistent underlying coefficients. Finite-difference checks should sample the unclamped interior.

## 3. Refraction: define the receiving plane

Snell's law relates incidence and transmission angles through the index ratio. For normalized incoming direction `i`, a normal `n` pointing toward the incident medium, and `eta=ni/nt`:

```text
c = -dot(n, i)
q = 1 - eta²*(1-c²)
t = eta*i + (eta*c - sqrt(q))*n
```

Negative `q` means total internal reflection. At a lossless interface, Fresnel reflection and transmission divide the incident energy. Air-to-glass `nt≈1.5` is a sensible starting point, not evidence of Apple's selected index. These are established dielectric optics. [PBRT: Specular reflection and transmission](https://www.pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission).

For our orthographic camera `i=(0,0,-1)`, top surface height `h`, and a receiving plane at `z=0`:

```text
travel = h / (-t.z)
offset = t.xy * travel
samplePosition = screenPosition + offset
```

The existing vector refraction equation is sound under this convention. The primary problem is its inconsistent surface height, not the sign of Snell's law.

### Is a second refraction mandatory?

Not for finding the lateral point where a ray reaches a backdrop coincident with the flat rear face: the endpoint is already determined. A second interface becomes necessary when propagating through an air gap below the lens, or when accurately computing the slab's total reflection and transmission. For a gap `G`, refract the internal ray through the rear face and add `G*tExit.xy/(-tExit.z)`.

The two-interface model needs an explicit total-internal-reflection branch. Steep front normals can produce an internal angle above the glass-air critical angle. A UI implementation may cap or soften this behavior to avoid a thick black rim, but must name that deviation.

PBRT's thin-dielectric model accounts for multiple reflections between parallel interfaces; its rough dielectric model couples reflection and transmission. A lossless parallel slab with equal single-face reflectance `R` has total reflectance `2R/(1+R)` when the internal series is included. Thus a single-interface `4%` reflectance and a complete slab's approximately `7.7%` are different models. Use one consistently; do not silently stack them. [PBRT: Dielectric BSDF](https://www.pbr-book.org/4ed/Reflection_Models/Dielectric_BSDF).

## 4. Reflection and specular light should describe an environment

The current expression `(1-nz)^3` is an edge accent, not a Fresnel equation. It is zero at normal incidence and uses an arbitrary exponent. Schlick's inexpensive approximation supplies the missing baseline:

```text
F0 = ((nt-ni)/(nt+ni))²
F = F0 + (1-F0)*(1-clamp(dot(n,v),0,1))^5
```

For air and index `1.5`, `F0=0.04`. Schlick is an approximation; exact dielectric Fresnel is appropriate as a numerical oracle. [Schlick, An Inexpensive BRDF Model for Physically-based Rendering](https://onlinelibrary.wiley.com/doi/10.1111/1467-8659.1330233).

### Recommended inexpensive environment model

For outgoing view `v=(0,0,1)`, evaluate the reflected environment direction:

```text
r = 2*dot(n,v)*n - v
E(r) = neutralEnvironment + softPanelA(r) + softPanelB(r)
```

Use a dominant broad upper-side source and a weaker opposing source. Avoid painting an equally bright white outline around the full silhouette. The actual panel sizes, placement, and exposure are design parameters to be fitted, not physical constants.

A finite rectangular source can be represented by a plane with center `C`, unit axes `u,w`, normal `a`, and half extents `U,W`. From surface point `P`, intersect the reflected ray with the plane:

```text
lambda = dot(C-P,a) / dot(r,a)
Q = P + lambda*r - C
panelCoordinates = (dot(Q,u), dot(Q,w))
```

Accept only `lambda>0` and coordinates inside the panel; use a small smooth transition around its boundary. This makes the source finite and gives its reflection a shape. A far-field angular panel is cheaper and sufficient for small controls. A spherical Gaussian `amplitude*exp(sharpness*(dot(r,direction)-1))` is another efficient option, but should be called an environment-lobe approximation, not a literal rectangular area emitter.

If using a direct-light specular lobe instead, its half-vector must be `normalize(lightDirection+viewDirection)`. The current normalized `(s.x,s.y,1.5)` can be treated as an authored half-vector, but `s` then does not directly represent a physical light position. Giving parameters their real meanings makes future motion and device tilt predictable.

### Composition

Use the conceptual baseline in linear light:

```text
Cphysical = (1-F)*Tpath*Ctransmitted + F*Cenvironment
Cui = readabilityAdjustment(Cphysical, context)
```

Do not present a white-alpha highlight plus a dark-alpha edge as an energy-conserving renderer. That overlay approach can still approximate the target, but its exposure and contour strength should be explicit artistic controls. Keep the small central reflection; clipping all reflection to an arbitrary five-pixel edge erases one of the cues that the object has a continuous surface.

The virtual environment can be brighter than display white before tone mapping. Its exposure should be controlled so a narrow highlight reads clearly without becoming a broad opaque border. Never compensate for a weak light environment by making the external shadow stronger.

## 5. Diffusion, roughness, and the broken-text rim

Microscopic roughness redistributes reflected and transmitted rays over directions. Pixel-space Gaussian blur is an image approximation, not a full rough dielectric model. Walter and colleagues developed and measured microfacet transmission models for rough glass; PBRT describes normal distributions and visibility terms. [Walter et al., Microfacet Models for Refraction through Rough Surfaces](https://doi.org/10.2312/EGWR/EGSR07/195-206), [PBRT: Roughness using microfacet theory](https://www.pbr-book.org/4ed/Reflection_Models/Roughness_Using_Microfacet_Theory).

The important practical distinction is **transmission diffusion versus reflection sharpness**. A material can deliberately preserve a fine specular definition while diffusing the content behind it. Blurring the whole component sacrifices both its silhouette and its readable labels.

The audited SVG filter combines a heavily softened, tone-adjusted center with a raw refracted rim. Dense dark text moving under that sharp band becomes disconnected black fragments. The supplied screenshots are consistent with this mechanism, although final attribution requires isolated render comparisons.

Recommended changes:

- Give transmitted rim content a small nonzero scattering floor. Retain less blur at the rim than at the center, but avoid a binary transition to perfectly sharp text.
- Keep the highlight canvas sharp and separate from that transmission blur.
- Use complementary masks whose weights sum to one. Inspect a constant-gray fixture for seams; a transition must not create an extra luminous or dark ring.
- Let diffusion and tone compression increase with material extent. Do not simulate larger thickness solely by increasing the drop shadow.
- Measure filtering with narrow line and checkerboard fixtures. Verify that a one-pixel text stroke cannot survive as a high-contrast orphan where nearby strokes disappear.
- Treat readability adaptation as a distinct layer. Gaussian blur alone does not guarantee contrast against arbitrary content.

A full stochastic microfacet renderer is not justified for every toolbar pixel. Deterministic layered filtering, with physical normal/reflection cues and stable context adaptation, is a better implementation target for this browser library.

## 6. Tint should affect transmission once

For homogeneous absorption, path transmission follows `Tchannel=exp(-sigmaChannel*pathLength)`. It equals one at zero path length, remains in `[0,1]`, and multiplies over consecutive segments. This describes absorption, not the added light from scattering. [PBRT: Transmittance](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance).

To offer a designer-facing tint, derive absorption coefficients from a desired reference transmission `Tref` at reference length `Lref`: `sigma=-ln(max(Tref,epsilon))/Lref`. Longer paths then become more saturated/darker in a predictable way. Preserve neutral surface reflections for ordinary colored dielectric glass; tinting the reflection as strongly as the transmitted image suggests a different material.

For the current UI, a simpler luminance-aware color mapping may match the target better than literal absorption, particularly on dark backdrops. Name it `tintMapping` rather than claiming it is Beer absorption.

The audited stylesheet applies tint on both `.lg-optic` and `.lg-lens`, at approximately `60%` and `76%`. If these behave as two ordinary same-color alpha overlays, combined coverage is `1-(1-.60)*(1-.76)=.904`: over 90%. Backdrop compositing can alter the exact output, so isolate the layers to verify it, but this is a strong candidate for the opaque tinted-button appearance. Prefer one tint operation in the transmission pipeline, with separately controlled reflection and accessibility opacity.

## 7. Shadows and caustics are different signals

External shadow communicates elevation and content separation. The dark edge inside the material communicates surface orientation and local contrast. These should not accidentally stack into three dark rims through canvas shading, CSS inset shadow, and CSS drop shadow.

A useful UI shadow has a compact low-opacity contact component and a restrained soft component. Make its strength depend on measured content interference, not simply the page's light/dark label. Validate on flat light, flat dark, dense text, and vivid media independently. The light-background halo in the supplied captures should first be attacked by reducing duplicated contour/shadow contributions and correcting coverage; adding blur is not a reliable fix.

A caustic is redistributed illumination arriving at another surface, rather than the image seen through a refractive camera ray. Its appearance also depends on the receiving surface. Jensen's work models this transport with directional photon information. [Jensen, Rendering Caustics on Non-Lambertian Surfaces](https://graphics.stanford.edu/~henrik/papers/gi96/).

Do not multiply backdrop brightness by the Jacobian determinant of the camera's image warp and call it a physical caustic: that confuses image magnification with irradiance concentration. A real caustic approximation would trace flux from a defined virtual light through the lens to a receiver, accumulate energy with filtering, and account for coverage and absorption. For this UI, a quiet authored spill can suffice, but should be labelled an ambient-light cue. Spectral dispersion, rainbow fringes, photon mapping, and full internal multi-bounce rendering are lower priorities than correct edges and readability.

## 8. Motion must preserve optical relationships

Kawabe, Maruya, and Nishida found that dynamic image deformation can communicate a transparent liquid even without highlights or caustic cues; the temporal structure matters. This supports coherent interaction-driven deformation. It does not imply that a toolbar should continuously wobble like water. [Perceptual transparency from image deformation](https://pmc.ncbi.nlm.nih.gov/articles/PMC4547276/).

The current press scales the rendered component, but the cached surface normals and ray map do not change. That creates a responsive button, yet it does not fully couple material shape and light. A stronger model uses one bounded interaction state to drive:

- a small shape deformation or height change;
- the corresponding normal/refraction update;
- contact-centered illumination and specular response;
- smoothly settling restoration.

Keep deformation small enough that labels remain stable. A damped spring is a useful controller; it is not a claim of full fluid mechanics. Use elapsed time, not frame count, so 60Hz and 120Hz interaction settles consistently.

The current fixed-size contact gradient mainly fades. To portray light spreading, expand its spatial envelope while reducing amplitude, and optionally delay the response of nearby surfaces by distance. Bound the energy and terminate the animation. Reduced motion should remove elastic shape motion; a short stable brightness response can still communicate activation. Do not animate diffuse backdrop noise or trigger permanent render loops after the interaction settles.

## 9. Pixel geometry is part of the optical model

The lower-edge stair steps may be a rasterization mismatch rather than a failure of Snell's law. The audited build uses integer `offsetWidth/offsetHeight`, while the CSS border box may be fractional. It also caps the map scale at device pixel ratio two. A cached bitmap can therefore disagree with the clipping silhouette.

Use `ResizeObserver` border-box measurements where available; they retain fractional layout dimensions without following the temporary press transform. Allocate integer map dimensions, then sample with the actual mapping:

```text
x = (pixelX + 0.5) * cssWidth / mapWidth
y = (pixelY + 0.5) * cssHeight / mapHeight
```

Do not assume `mapWidth/cssWidth` still equals the requested scale after rounding or a pixel-budget reduction. Apply the same coordinate convention to displacement, coverage, specular paint, and clipping. Evaluate coverage in physical pixel units, ideally by analytic or small multisample coverage at the silhouette. Preserve premultiplied-alpha consistency so dark transparent texels do not bleed into a bright edge.

The existing neutral-byte fix is correct and should be retained: the component transfer `slope=255/254`, `intercept=-1/254` maps byte `128` exactly to normalized `0.5`. A naive `128/255` decode would bias displacement. `sRGB` filter interpolation is intentional for data-encoded displacement; do not confuse that with the preferred linear-light domain for reflection/transmission arithmetic.

Blur kernels and displaced source samples need a defined support region. Audit the filter bounds and clipping independently. Render a lens adjacent to high-contrast content just outside its box to distinguish sampling cutoff from actual material contour. Padding must provide source support without painting an external rectangular halo.

## 10. Implementation order and verification

### P0: fix the causes of the reported artifacts

1. Make geometric height and normals coherent; remove the artificial nonzero boundary height.
2. Align fractional geometry, map texel centers, alpha coverage, and CSS clipping.
3. Add a small rim diffusion floor while preserving sharp specular paint.
4. Remove duplicated contour and tint operations after isolated layer comparisons.
5. Replace edge-only fake Fresnel with a controlled reflection environment and correct angular baseline.

### P1: strengthen material behavior

1. Drive refraction, highlight, and contact response from a common state.
2. Make transmission diffusion and shadow separation adapt independently.
3. Keep tint in transmission and reflection mostly neutral.
4. Fit a small set of material tokens across light, dark, media, and text fixtures rather than tuning each screenshot separately.

### P2: only when reference comparisons justify the cost

Explicit rear-interface propagation, gap-dependent parallax, more accurate rough-transmission kernels, subtle receiver spill, and optical updates during larger morphs. Full spectral rendering and fluid simulation are not prerequisites for a convincing interface.

| Test | Expected invariant or observation |
|---|---|
| Height boundary and interior | Zero height at an unthickened silhouette; finite nonnegative height; flat center |
| Normal finite differences | Away from singular/capped regions, `nx/nz≈-dh/dx`, `ny/nz≈-dh/dy`; begin with relative tolerance `1e-3` |
| Refraction direction | Unit transmitted vector; numerical Snell angle equality; no NaNs; explicit TIR handling |
| Identity medium | At index ratio one, displacement and interface reflection vanish |
| Fresnel endpoints | At index 1.5: normal `0.04`, grazing approaches `1`; stays bounded |
| Exact Fresnel comparison | Sample angles and record Schlick error rather than asserting it is exact |
| Energy bookkeeping | At a lossless single interface, reflected plus transmitted weights equal one before UI adjustments |
| Constant backdrop | Warping alone preserves a uniform input; masks add no unintended bands |
| Symmetry | Opposite capsule sides have equal/opposite refraction; corner rotations agree |
| Fractional rasterization | Check widths ending `.25/.5/.75px`, DPR `1/1.25/1.5/2/3`, and browser zoom |
| Content under the rim | Narrow strokes and scrolling text remain softly integrated, without isolated black chunks |
| Layer isolation | Transmission, reflection, contour, shadow, and tint can each be inspected independently |
| Interaction | Optical response is tied to deformation; no discontinuity at release; consistent settling across refresh rates |
| Accessibility | Reduced motion ends elasticity; reduced transparency increases reliable obscuration; contrast mode preserves boundaries and labels |

Numerical tests establish that the model is coherent; they do not establish iOS parity. The final acceptance step needs native reference captures of the same class of control on matched backgrounds, comparing silhouette, edge luminance profiles, transmission contrast, tint response, interaction timing, and adaptation. Record platform/version, scale, accessibility settings, and capture conditions. Until that comparison exists, call the result a measured browser approximation with explicit capabilities rather than proven exact parity.

## 11. Follow-up diagnosis: the constructed inner patch

**16 November 2026.** The follow-up screenshot `/tmp/codex-clipboard-VaO9UH.png` shows a large lens with a visibly different inner transmission region. Inspection of the then-current filter graph identifies three mechanisms to isolate. This is a diagnosis and proposed design correction, not a claim of completed implementation or verified visual parity.

First, complementary masks conserve their combined weights but do not guarantee a uniform-looking material. The current graph is effectively:

```text
A = Tcenter(blur17(displace(source)))
B = Trim(blur3.8(displace(source)))
C = m*A + (1-m)*B
m = smoothstep(0.8,11,distanceInside)
```

Its spatial derivative contains an extra term `(A-B)*gradient(m)`. Wherever the blur or tone branches differ, this produces a contour tied to the mask's approximately ten-pixel transition, rather than to an actual feature in the backdrop. Smoothstep removes a mathematical discontinuity; it does not remove that visible inner material boundary. Widening the mask only spreads the same problem. Adding several weighted blur scales can reduce differences between adjacent scales, but still requires evidence that spatially varying diffusion is wanted at all.

Second, the displacement image covers only the element's rectangle, while subsequent large blurs consume the padded filter region. Outside that image, undefined pixels are transparent black, not the neutral displacement value. This can create spurious negative displacement in the padding; the subsequent blur then mixes those samples back into the visible lens. Third, the fixed `24px` padding is only about `1.4` standard deviations for a `17px` blur, leaving meaningful kernel support beyond the filter's bounds. The SVG specification defines undefined pixels as transparent black and filter/subregion bounds as hard clips. [W3C Filter Effects: filter primitives and subregions](https://www.w3.org/TR/filter-effects-1/#FilterPrimitiveSubRegion), [displacement mapping](https://www.w3.org/TR/filter-effects-1/#feDisplacementMapElement).

The preferred correction is **one coherent transmission layer**:

```text
expanded backdrop source
  -> one controlled source-scattering blur
  -> geometric displacement, output restricted to the element rectangle
  -> one adaptive tone mapping
  -> final rounded silhouette clip
```

Keep the sharp reflected-light canvas separate. Refraction then bends the already softened surrounding image, and no later blur pulls invalid displacement padding into the lens. Reserve source support of at least `3*maximumBlur + maximumDisplacement`, with explicit matching primitive regions. Three standard deviations is a practical truncated-kernel support choice, not an exact mathematical bound. If blur parameters can increase dynamically, reserve for their maximum or update bounds alongside them.

This architectural change removes the artificial inner-boundary term; it does not by itself calibrate the material. A uniform `17px` scatter combined with a high light-tone floor can still look milky. Fit blur and tone independently against references, preserving visible broad color structure and limiting contrast compression to what foreground legibility requires. Do not restore a nearly sharp rim merely to make a heavily frosted center seem more glasslike.

Verification should isolate a uniform-color field, a smooth gradient, a sharp line entering from each side, and moving large typography. Compare equal settings with the light canvas and external shadow disabled. A contour that stays fixed inside the shape implicates material composition; a directional halo that changes with source padding implicates sampling support. Restore reflection and shadow only after transmission is clean.
