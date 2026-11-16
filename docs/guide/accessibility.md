# Accessibility matrix

Recorded 17 November 2026. Automated checks live in `tests/a11y.browser.mjs`
(16 checks, Chrome 157) and in the morph, studies and engine suites.

**No assistive technology was run.** There is no VoiceOver, NVDA, JAWS, TalkBack,
Orca, switch-control or real touch-device result in this repository. The
accessibility tree was inspected through Chrome's DevTools protocol, which shows
what a screen reader is given, not what it announces.

| Area | Method actually used | Result |
| --- | --- | --- |
| Accessible names | Every focusable control on `/` checked for a name | 74 of 74 named |
| Keyboard reachability | Real Tab key events through the whole page | 74 of 74 reached once, in DOM order |
| Keyboard focus indicator | Computed outline of each focused control | 72 show an outline. `#ask-input` and `#blue-message` show the caret only: the accepted decision that text entry gets no extra perimeter in normal mode |
| Forced colors | `forced-colors: active` emulation | All 22 surfaces hide optical layers and keep a 1 px system border; focused composer gets a `Highlight` outline |
| Increased contrast | `prefers-contrast: more` emulation | Every surface: solid outline, opaque fill |
| Reduced transparency | `prefers-reduced-transparency` emulation | No backdrop filter remains, including ready displacement layers |
| Reduced motion | `prefers-reduced-motion` emulation | No press compression (studies suite); morph menu applies its end state in the same task |
| Zoom | 640 CSS px at 2× (200%) | No horizontal scrolling |
| Large text | Root font size 200% | No page overflow, no clipped glass surface |
| Focus restoration | Real keys | Dialog close returns to its opener; dismissing a notice focuses the next notice; morph Escape returns to the trigger |
| Menu semantics | Chrome accessibility tree | Open morph: named `menu`, four `menuitem`s, trigger `expanded` |
| Decorative layers | DOM | Every `.surface-optics` is `aria-hidden` |
| Target size | Bounding boxes and hit testing | No control inside a glass surface under 24 × 24 px; notice dismiss has a 44 px hit area |
| Firefox, WebKitGTK | Real pointer and key input | Toggle, press light, dialog keys, morph keys pass (see browser-support.md) |

## Defects fixed in this pass

- **Legacy range thumb had no keyboard focus ring** (`lib/range.css`): a
  suppression rule outranked the keyboard cue.
- **Morph trigger lost focus on Escape**: it was re-hidden during closing, so
  focus fell to `<body>`.
- **Circular Send had no boundary in forced colors**: nested glass buttons reset
  `border`, removing the system border the mode depends on.
- **Notice dismiss hit area was 36 px**: now 44 px through an invisible inset,
  with the glyph and layout unchanged and the control still inside its card.

## Remaining constraints

- Text entry relies on the caret for focus. Its discoverability with real
  assistive technology and for low-vision users is **unassessed**; do not
  change the treatment without that assessment.
- Several controls are between 24 and 44 px on one axis: segmented buttons
  (32–39 px tall), seek and exposure sliders (26–28 px), small scene buttons and
  "View component" (84 × 22, isolated, so it meets the WCAG 2.5.8 spacing
  exception). They meet the 24 px minimum, not the 44 px touch guideline.
- Foreground contrast depends on what is behind the glass. The context contract
  improves it when the host supplies context; measured numbers are in
  `evidence/context-report.json`. A dark-authored large surface over bright
  media measured 2.2:1 even with context. No contrast certification is claimed.
- The morph menu has one level, no checkbox/radio items and no announced
  selection state beyond the host's own status text.
- Where backdrop blur does not render (headless Firefox here), page text shows
  through the open morph menu.
