# Could be helpful

Practical lessons from building and refining the Liquid glass studies.

These are working notes for future interface projects, not an agent skill or a
claim of native iOS parity. They describe what helped in this project, what the
user rejected, and what to inspect before reaching for another visual tweak.
The central lesson: geometry, transmitted content, reflected light and response
to input need to describe the same object.

## Learn to separate the causes of a visual problem

A bright line around a capsule might be a CSS border, an inset shadow, a keyboard
outline, the reflection canvas, or a refracted feature from the backdrop. Those
require different fixes. Inspect the focused element and its parent, then toggle
individual optical layers in DevTools. Check computed styles before changing
material parameters.

Our input looked wrong with a rectangular focus ring. Moving the ring onto the
whole glass capsule still looked wrong. The accepted treatment uses the native
text caret without an extra normal-mode perimeter on the Ask AI or blue composer.
Buttons still have keyboard focus indicators, and forced-colors mode keeps its
system indicator. This is a project decision, not a general reason to remove
focus indicators from every interface.

| Visible symptom | Inspect first | What helped here |
| --- | --- | --- |
| Double or outlined edge | Border, outline, shadow and reflection separately | Give the material one optical edge; remove the duplicated CSS perimeter |
| Milky, flattened glass | Tint and diffusion independently | Preserve transmitted detail while keeping foreground readable |
| Inflated plastic button | Broad inset lighting and uniform highlights | Derive directional reflection and absorption from the shape |
| Dark rectangular haze | Shadow owner, clipping and layer bounds | Remove the offending painted shadow; do not compensate with more blur |
| Rough or broken shoulder | Raster resolution, clip, radius and filter bounds | Make geometry agree before changing the color |
| Feedback starts in the center | Initial pointer event and stored coordinates | Read the contact point on pointerdown, before any pointermove |
| Parent and child both flash | Event bubbling as well as CSS selectors | Assign the event to its nearest optical surface |

Inspect foreground stacking separately from glass. The notification direction
arrows were mostly hidden behind their coin icons by a negative z-index. Giving
them a small, fully visible foreground badge fixed the problem without changing
the material. Moving the dismiss control inside the card, with space reserved in
the header, also made its ownership clear instead of leaving a floating × beside
the notification.

## Build the optical surface before decorating the component

The useful decomposition was a backdrop, a refractive shoulder, diffusion, tint,
reflection and a separate sharp foreground. This made it possible to adjust
legibility without treating more blur as the answer to everything.

The rounded CSS clip and the optical distance/normal field need to agree. A
reflection painted for a different radius exposes a seam. A full-contour stroke
defines the same edge everywhere; directional lighting can define only the
illuminated portions and leave quieter arcs elsewhere.

For the green action, a directional darker edge, inner reflection and mint bounce
gave useful definition. Those are material lighting parameters in
`studies/experiments.js`, implemented by `lib/surface.js`. They are not inset
box-shadow recipes. The blue circular Send reuses that approach with its own
size and cool color values. Matching the mechanism mattered more than copying
all the numbers.

Keep optical displacement independent from tint and reflection. Turning off a
displacement layer should reveal which content was actually bent. Our browser
fixture compares rendered pixels with displacement on and off: it expects a
change at the shoulder while the flat interior stays stable. That gives evidence
of refraction; a convincing gradient alone does not.

On a uniform background there is little content to refract. Form has to remain
readable through restrained directional reflection and shading. Adding texture
to the background can hide a weak material, so inspect paper, darkness, media
and text separately.

## Treat a control as a sequence of states

An idle screenshot is only one state. Look at pointer entry, hover, first contact,
hold, release, drag-out, cancellation, keyboard activation and disabled state.
Also inspect what happens when focus moves or the window loses focus.

This refinement made several concrete changes:

- **Contact is immediate.** Pointerdown positions the light at the actual touch
  point. It no longer depends on an earlier mouse movement, which touch input
  may never provide.
- **Each lens owns its feedback.** The nearest optical surface handles the
  event. Pressing the circular Send illuminates that lens, without pressing the
  entire composer. Direct-child CSS selectors keep its optical layers separate.
- **Hover preserves the material.** Optical action buttons no longer inherit
  the opacity fade of ordinary icon buttons. Their reflection responds while
  their transmission remains present.
- **Press and release have different timing.** Glass button compression starts
  over 85 ms, then returns using the component's existing 180–220 ms transition.
  Circular controls and the small Send lens compress to 96%; the green action
  uses 97%. These are authored choices for this library, not Apple constants.
- **The release belongs to its pointer.** A different pointer cannot release
  a held lens. Cancellation and pointer exit clear it; exit restores the ambient
  light position. Window blur and hidden-page transitions also clear feedback.
- **Keyboard input has the same visual vocabulary.** Space/Enter on native
  buttons produces centered light and compression without synthesizing clicks.
  Native activation still owns the action. Typing a space in a field must not
  trigger button feedback.
- **Reduced motion changes the response.** It removes elastic compression and
  animated transitions while leaving immediate light feedback available.

Accessibility overrides need to win the real CSS cascade. During this pass the
chat regression check caught a reduced-transparency rule that lost to the more
specific ready-state selector. The base blur stopped, but the displacement
layer remained enabled. Matching the direct-child selector structure fixed it.
Check every optical layer; inspecting only the first blur layer missed this.

Keep feedback small enough that content remains stable. A glass button can
compress as one object; its label does not need a separate delayed animation.
Changing the resting opacity, adding a hover pill and animating the label all at
once makes it harder to understand what was touched.

## Keep composition and reuse separate

The reusable material belongs in `lib/surface.js` and `lib/surface.css`.
Component geometry and native behavior belong in `lib/components.*`. Scene art,
local preview text and reference-specific material choices belong in `studies/`.
This separation lets a photographic control and a paper timer use the same
renderer without forcing them to use the same tint or thickness.

Start with one optical parent for a related set of controls. Foreground icons,
selected states and text can remain ordinary HTML. Repeated glass-on-glass
layers obscure ownership and compound filtering. The circular Send inside the
blue composer is an explicit user-requested exception; keep it small and give
it independent interaction ownership.

Use real controls before refining their appearance: an audio element for
playback, native ranges for seeking, buttons for actions, a form for submission.
The countdown uses a deadline rather than assuming every timer callback arrives
on time. A convincing control is much easier to assess when it actually works.

## Spend rendering work where it changes the result

Geometry maps can be cached across matching surfaces. Changing light does not
require rebuilding displacement. The current interaction code coalesces dirty
reflection paints into one animation frame and discards queued work when its
surface unmounts. Offscreen geometry is deferred by the renderer.

Lifecycle is part of a reusable material. Remove observers, listeners, filters
and owned decorations on teardown; restore styles and attributes the renderer
replaced. A demo that looks correct once can still leak work when an app opens
and closes the same view repeatedly.

Browser paths need explicit checks. This renderer enhances Chromium with SVG
backdrop displacement; its CSS path uses diffusion without that refraction.
Keep both usable and describe the difference honestly. The same API does not
establish the same optical output across engines.

## A review loop that was useful

1. Reproduce the complaint at the same size, background and interaction state.
2. Identify the responsible layer or event before editing it.
3. Change one cause, then compare the same frame and state again.
4. Check a contrasting background and a narrow layout.
5. Exercise keyboard input, cancellation and reduced motion.
6. Run functional checks and inspect screenshots before declaring success.

Use a scratch browser profile. Reload the document when checking changed CSS or
JavaScript: moving to a new hash on the same page can leave the existing code
running. Capture focused and held states deliberately; an ordinary click helper
often releases the button before the screenshot.

When moving a page, check document-relative URLs separately from module-relative
and stylesheet-relative URLs. Promoting the studies to `/` required updating
markup paths and resolving audio from `import.meta.url`; the CSS artwork URLs
could stay relative to their stylesheet. Verify the static export too, including
download links and redirect query/hash preservation.

## Record decisions so they survive the next pass

Save accepted outcomes beside rejected approaches. “Remove the border” was not
enough context: we needed to record that replacing an input rectangle with a
capsule ring was also rejected. Keep historical research, but put current
decisions first so an old experiment is not mistaken for the present direction.

Study reference implementations at the level of mechanism. A visual gallery
reference, copied code and original scene artwork are different forms of reuse.
The adapted Liqui geometry keeps its MIT notice; the gallery studies name their
designers; original assets have their own provenance. Credits make that history
understandable without pretending that attribution replaces license terms.

For future work, begin with the accepted material and isolate a specific
failure. Perfection is not demonstrated by adding more layers or calling the
result native. It is demonstrated by the same control remaining coherent across
backgrounds, states, sizes and input methods.

## Related project notes

- [Liquid Glass Design Research](design-research.md): material model,
  prior research and current design decisions.
- [Reference recreations](reference-recreations.md): credits and component recipes.
- [Verification](../development/verification.md): recorded checks and their scope.
- [Surface implementation](../../lib/surface.js) and
  [component styles](../../lib/components.css): the current mechanisms discussed here.
