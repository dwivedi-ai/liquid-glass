# Liquid Glass

Refractive glass surfaces for the web: framework-neutral, no runtime
dependencies, plain ES modules and CSS.

![Blue and silver bands bend around the glass music player while the album art and playback controls stay sharp.](docs/guide/images/media-player.webp)

A surface bends the content behind it at its shoulder, keeps its centre clear,
carries a directional rim highlight, and keeps its foreground sharp. Native
controls stay native: the library adds optics to your own semantic HTML.

> **Status: private, pre-1.0, unpublished.** The package is installed from a
> local tarball. This is an independent implementation of a glass material. It
> approximates Apple's publicly described design behaviour and does **not**
> claim pixel parity with iOS; native fidelity is unmeasured.

## Install

```sh
npm run pack                      # writes site/assets/ankit-liquid-glass-<version>.tgz
npm install /path/to/ankit-liquid-glass-0.8.0.tgz
```

Without a bundler, copy `lib/` and import the modules by relative URL.

## Quick start

```html
<div class="hero" data-surface-backdrop-root>
  <button data-surface="lens" aria-label="Mirror">…</button>
</div>
```

```js
import { createSurfaces } from '@ankit/liquid-glass/surface';
import '@ankit/liquid-glass/surface.css';

const surfaces = createSurfaces();      // mounts every [data-surface] in the document
const handle = surfaces.mount(element, { kind: 'panel' });

handle.configure({ material: { tint: 0.3 } });
surfaces.destroy();                      // when the owning view unmounts
```

Presets: `control`, `composer`, `sidebar`, `panel`, `media`, `ink`, `lens`,
`notice`. Every material value can be overridden per surface. The
[surfaces guide](docs/guide/surfaces.md) is the full contract: geometry,
validation, ownership, lifecycle and backdrop context.

### Two presets on the same photo

<p>
  <img src="docs/guide/images/lens-controls.webp" width="49%" alt="The lens preset bends red leaves around four circular buttons and a pill-shaped Focus control.">
  <img src="docs/guide/images/ink-editor.webp" width="49%" alt="The ink preset softens the leaves behind the photo editor’s filter options and brightness slider.">
</p>

The `lens` preset keeps the leaves visible through each control. The `ink`
preset diffuses the same photo so the editor’s labels stand out.

## Entry points

| Import | Purpose |
| --- | --- |
| `@ankit/liquid-glass/surface` + `/surface.css` | `createSurfaces`: the active renderer |
| `@ankit/liquid-glass/components` + `/components.css` | Player, segmented control, toggle, dismissible list, countdown |
| `@ankit/liquid-glass/morph` + `/morph.css` | `createMorphMenu`: a trigger that grows into its menu on one surface |
| `@ankit/liquid-glass/icons` | Icon set used by the components |
| `@ankit/liquid-glass/optics` | Pure optical helpers |
| `@ankit/liquid-glass`, `/legacy` + `/style.css` | `createGlass`: the older renderer ([legacy API](docs/guide/legacy-api.md), [migration](docs/guide/migration.md)) |

All entry points ship TypeScript declarations.

## Browser support

| Engine | Rendering |
| --- | --- |
| Chromium | Live refraction of whatever is behind the surface |
| Firefox | Refraction for surfaces with a declared backdrop (mirror renderer); otherwise tint, diffusion and rim light |
| WebKit | Local SVG refraction for declared ancestor CSS backgrounds. Other content uses the CSS fallback. Safari itself is untested |

Declaring a backdrop (`data-surface-backdrop-root` on the ancestor whose
background sits behind the glass) enables refraction in Firefox and WebKit. Details,
measurements and limits: [browser support](docs/guide/browser-support.md).

Reduced motion, reduced transparency, increased contrast and forced colors are
honoured; see [accessibility](docs/guide/accessibility.md).

## Documentation

- **Guides** — [surfaces](docs/guide/surfaces.md) ·
  [integration](docs/guide/integration.md) ·
  [browser support](docs/guide/browser-support.md) ·
  [accessibility](docs/guide/accessibility.md) ·
  [performance](docs/guide/performance.md) ·
  [migration](docs/guide/migration.md) ·
  [legacy API](docs/guide/legacy-api.md)
- **Development** — [verification and evidence](docs/development/verification.md) ·
  [status and open work](docs/development/handoff.md) ·
  [contributing](CONTRIBUTING.md) · [changelog](CHANGELOG.md)
- **Research** — [design decisions](docs/research/design-research.md) and the
  rest of [docs/research](docs/research/)

The full index is in [docs/README.md](docs/README.md).

## Repository layout

```
lib/        the library: the only source that ships in the package
site/       showcase: nine studies and a chat concept (not published)
examples/   minimal standalone pages
docs/       guides, development notes, research, evidence
tests/      unit tests, browser suites, real-engine matrix, type fixtures
scripts/    preview server, build, package and link checks, benchmark
```

## Development

```sh
npm ci
npm run dev       # http://localhost:4340/site/
npm run verify    # syntax, links, types, unit tests, build, package, browser suites
```

Browser suites need Chrome or Chromium and start their own server and scratch
profile. `npm run test:engines` drives real Firefox and WebKitGTK when they are
installed. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Known limits

- Native iOS fidelity, Safari, real phones and screen readers are unmeasured.
- Ancestor copies include only CSS backgrounds. Firefox also supports a live
  element and one optional scrolling overlay.
- Press and release motion follows Apple's described behaviour qualitatively;
  no device timings were measured.

## Credits

- **[Liqui Design](https://github.com/leefanv/liqui-design)** by Fan Li — MIT.
  `lib/surface-optics.js` adapts the profile lookup and shape-field functions from
  [this source revision](https://github.com/leefanv/liqui-design/blob/13ca7af2c7212dbaba0420ecf381dbc8b6397c0e/packages/glass/src/LiquiGlass.tsx).
  The [copyright and license](docs/licenses/liqui-design-MIT.txt) ship with the
  package. Our changes are documented in the source header.
- **[rdev/liquid-glass-react](https://github.com/rdev/liquid-glass-react)** —
  reference for live-DOM displacement, foreground separation and pointer lighting;
  no implementation copied in this revision.
- **[Liquid Glass Studio](https://github.com/iyinchao/liquid-glass-studio)** —
  reference for shared geometry, separate transmission/lighting and optical-stage
  debugging. Its GPU renderer is not bundled here.
- **[Liquid Glass Design](https://liquidglassdesign.com/)** — visual references
  and discovery of Liqui. Gallery artwork is not redistributed in the app.
- **[Apple HIG](https://developer.apple.com/design/human-interface-guidelines/materials)**
  — functional-layer hierarchy, material use and accessibility principles.
- The OpenAI mark comes from **[Simple Icons 11.0.0](https://github.com/simple-icons/simple-icons/blob/11.0.0/icons/openai.svg)**
  (CC0). This is an independent interface concept, not an official OpenAI or
  Apple product. The wallpaper and other interface icons are original SVGs.

## License

No license has been granted for this repository's own code: it is private and
all rights are reserved. Third-party code keeps its own license; notices are in
[docs/licenses](docs/licenses/).
