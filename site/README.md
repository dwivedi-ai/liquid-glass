# Showcase

The studies page and the chat concept. They are consumers of `../lib`, not part
of the published package, and are served as-is with no build step:

```sh
npm run dev   # http://localhost:4340/site/
```

## The nine studies

Open **[localhost:4340/](http://localhost:4340/site/)** after `npm run dev`.
The studies are now the homepage; `/studies/` redirects here and preserves section
anchors and renderer options. The original landing page has been retired.

- A transparent music player with two original audio tracks, seeking, shuffle and repeat.
- A compact dark command bar with native text entry and attachment metadata.
- Round controls and a Focus capsule over original photographic artwork.
- Notifications with keyboard-operated filtering, unread selection, dismissal and restore.
- A green Send action and light blue composer from the two new gallery references.
- Original photo-adjustment, focus-countdown and illustrated-route studies.

All nine use the same `createSurfaces` renderer and shared component styles.
The `media`, `ink`, `lens` and `notice` profiles separate shoulder refraction,
diffusion, tint and reflection. Media/lens profiles add bounded RGB dispersion.
The renderer caches repeated geometry and defers optical maps for offscreen
elements. Individual handles support configuration and complete teardown.

```js
import { createSurfaces } from '@ankit/liquid-glass/surface';
import { createPlayer, createToggle, createSegmented,
  createDismissibleList } from '@ankit/liquid-glass/components';
import '@ankit/liquid-glass/surface.css';
import '@ankit/liquid-glass/components.css';

const surfaces = createSurfaces();
const control = createToggle(document.querySelector('#rotation'), {
  onChange(pressed) { console.log('Rotation lock:', pressed); },
});
// Owning view teardown: control.destroy(); surfaces.destroy();
```

```html
<button id="rotation" class="liquid-circle" data-surface="lens"
        data-surface-appearance="dark" aria-label="Rotation lock"
        aria-pressed="false">↻</button>
```

See [reference recreations and integration](../docs/research/reference-recreations.md)
for source credits, component markup and artwork/audio provenance. These are
functional local studies; the command bar has no connected AI service and
device controls do not change operating-system settings. The npm package ships
the library, declarations, documentation and retained license notices. The
showcase artwork/audio remains in this repository's `studies/` directory.

## Chat concept

Open **[localhost:4340/site/chat/](http://localhost:4340/site/chat/)** after `npm run dev`.
The independent ChatGPT-style concept includes a floating sidebar, navigation,
composer, contextual menus, searchable local history, temporary conversations,
attachment metadata and mobile navigation. The top-right appearance control
offers light/dark/system appearance and three canvas treatments. Replies are
clearly labeled local samples; no model API, file upload or microphone recording
is connected.

The app uses the experimental `createSurfaces` renderer. Its normalized optical
profile and shape math are adapted from **Liqui Design**, with its MIT notice
retained. Reflection, composition, component tuning and the framework-independent
lifecycle are maintained here. It exposes actual peak displacement in pixels,
separates tint from refraction, and gives each control group one optical surface.
The original `createGlass` renderer remains available for comparison.

Read the [comparative study](../docs/research/web-reference-study.md) and
[application material API](../docs/guide/surfaces.md). Chromium refracts through the backdrop filter; Firefox refracts surfaces with
a declared backdrop by mirroring it; other engines receive CSS frost. Native iOS parity remains unmeasured.
`node tests/run.mjs chat` runs its UI flows and live-DOM optical comparisons.
