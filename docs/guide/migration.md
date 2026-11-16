# Two renderers, one package: which import to use

The package contains two independent renderers. Nothing about the older one
changes in this release; this page records what is supported and how to move.

| Import | What you get | Status |
| --- | --- | --- |
| `@ankit/liquid-glass/surface` + `/surface.css` | `createSurfaces`, the renderer behind the nine studies and the chat concept | **Active.** New work goes here. |
| `@ankit/liquid-glass/components` + `/components.css`, `/icons` | Native-control behavior and geometry used with `createSurfaces` | **Active.** |
| `@ankit/liquid-glass` + `/style.css` | `createGlass`, `Glass`, `createGlassMenu`, `createGlassRange`, `createGlassSwitch`, `createDOMBackdrop` | **Legacy, frozen.** Still the root entry so existing imports keep working. |
| `@ankit/liquid-glass/legacy` + `/legacy.css` | Exactly the same modules as the root entry | **Legacy, frozen.** A name that will keep meaning `createGlass`. |
| `@ankit/liquid-glass/optics` | Math helpers of the legacy renderer | Legacy. |

## What was decided

- **The root import is not repointed.** `import { createGlass } from '@ankit/liquid-glass'`
  behaves exactly as in 0.6.6. Changing what that import renders would break
  consumers without any error, so it will only happen in a major version.
- **The root entry also re-exports `createSurfaces` and `SURFACE_PRESETS`.**
  This is additive. It lets an application adopt the active renderer without
  changing its import path first.
- **`/legacy` and `/legacy.css` are new aliases** of the root entry and `/style.css`.
  If you intend to stay on `createGlass`, import from `/legacy` now; that path is
  the one a future major will keep.
- **Planned for 1.0 (not done here):** the root entry becomes the active
  renderer and `createGlass` remains only under `/legacy`.

`tests/types/` compiles a consumer of every export, both against the repository
and against the packed tarball (`npm run test:package`), so the map above is a
checked contract rather than a description.

## The renderers are not interchangeable

They use different stylesheets, attributes and handles. Do not mount both on one
element, and do not pass a `createGlass` handle to code expecting a surface handle.

| Legacy (`createGlass`) | Active (`createSurfaces`) | Notes |
| --- | --- | --- |
| `data-glass="regular"` | `data-surface="control"` (or another kind) | Kinds are material recipes: `control`, `composer`, `sidebar`, `panel`, `media`, `ink`, `lens`, `notice`. |
| `glass.mount(el, Glass.regular.tinted(…))` | `surfaces.mount(el, { kind, appearance, material })` | No descriptor object; `material` overrides numeric recipe fields. Color comes from your CSS (`--surface-fill`). |
| `glass.scan()` returns handles | `surfaces.scan()` returns nothing | Use `mount(el)` when you need the handle; mounting twice returns the same handle. |
| `handle.configure({ appearance, size, clarity })` | `handle.configure({ kind, appearance, material })` | Nested `material.lighting` merges field by field. |
| `sampleBackdrop` / `setBackdropSampler` | host context contract (see the surface API notes) | Neither renderer can read arbitrary page pixels. |
| `glass.setClarity()`, `setPreferences()` | — | The active renderer follows the OS media queries only. |
| `createGlassMenu`, `createGlassRange`, `createGlassSwitch` | — | No direct equivalents; they keep working with `createGlass`. |
| `handle.setPresence()`, `reveal()`, `setLight()` | — | Pointer lighting is built in. |
| `.lg-button`, `.lg-field`, `.lg-menu`, `.lg-range` | `.liquid-*` classes in `components.css` | Different geometry; restyle rather than rename. |

Both renderers enhance Chromium with SVG backdrop displacement and fall back to
CSS diffusion elsewhere. Neither claims native iOS parity.
