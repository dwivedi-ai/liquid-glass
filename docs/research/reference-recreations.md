# Reference recreations and original studies

The homepage at `/` (with `/studies/` redirecting here) uses one public material renderer and reusable vanilla
component controllers to reinterpret six designs selected by the user, alongside
three original explorations. These
are working DOM interfaces, not screenshots placed inside decorative frames.
They demonstrate a browser material; they do not establish native iOS parity.

## References and what we learned

| Study | Credited reference | Observation carried into the implementation |
| --- | --- | --- |
| Music | [Music Player Liquid Glass — Rener Aljustyo](https://liquidglassdesign.com/gallery/music-player-liquid-glass), [original Dribbble shot](https://dribbble.com/shots/26523984-Music-Player-Liquid-Glass) | A broad curved shoulder can carry the lensing while the center transmits the cobalt scene. Artwork, title and transport remain sharp and belong to one shared panel. |
| Ask AI | [Liquid Glass Tab Bar UI — Shamnad](https://liquidglassdesign.com/gallery/liquid-glass-tab-bar-ui) | The gallery image actually depicts a compact Ask AI input and a separate circular close control. A dark center and directional highlight are more useful here than a large milky card. |
| Controls | [Phone Presentation — GHJ](https://liquidglassdesign.com/gallery/phone-presentation) | Round controls and the Focus capsule pick up red leaves and blue sky. White glyphs and generous spacing make their purpose legible without separate glass around each glyph. |
| Notifications | [Notifications — Alexi Ermakov](https://liquidglassdesign.com/gallery/notifications) | Dated groups, aligned values and restrained status color do the information work. The lens sits around each notification; a single plain selection indicator moves within the filter bar. |

The gallery pages are visual references, not evidence that their artwork is
licensed for redistribution. Their screenshots, photographs, album covers and
commercial music are not bundled here. The layouts are independent code
recreations with the source designers credited. MIT code reuse is separately
identified below; an open-source library's license does not automatically cover
every design shown in a gallery.

## What the studies actually do

- **Music:** plays two original 48-second tracks with native audio. Play/pause,
  previous/next, shuffle, repeat and seeking operate on the audio element.
  Metadata and progress come from playback. Playback begins only after a user
  gesture; failures produce a status message. “Move the light” changes the scene
  position behind the panel.
- **Ask AI:** accepts text and reports it locally. The file picker displays a
  selected filename without uploading its contents. Close/reopen changes the
  visible interface and restores focus. The voice button explicitly reports a
  preview; it does not record. No model or AI service is connected.
- **Controls:** rotation and notification buttons toggle local state. Focus,
  mirroring and layout open native dialogs with selectable local previews.
  They do not change operating-system settings or connect to external displays.
- **Notifications:** category and unread filters combine; notices can be
  dismissed individually or all visible notices cleared. Reset restores the
  sample data. Removed cards release their material resources. All transactions
  are demo content; no wallet or account is connected.

## Shared material

The studies import `createSurfaces()` from `lib/surface.js`; there is no separate
shader copy in each composition. `media`, `ink`, `lens` and `notice` are public
presets alongside `control`, `composer`, `sidebar` and `panel`.

The material separates backdrop diffusion, shoulder displacement, tint,
directional reflection and sharp foreground content. Media and round lenses
add small RGB-separated displacement. Text-heavy notifications use more
diffusion. The dark command bar uses a stronger tint. A uniform perimeter
stroke is not used as the resting optical silhouette.

See [Application material](../guide/surfaces.md) for exact defaults,
configuration, geometry budgets and lifecycle. Each preset is an authored
recipe, not a measured Apple parameter. Light/dark appearance is supplied by
the application, not read automatically from arbitrary DOM pixels.

## Component integration

Use a bundler's package imports as shown below. In a buildless site, copy `lib/`,
use relative JavaScript imports, and add stylesheet links to `surface.css` and
`components.css`. Example backgrounds and audio live under `studies/assets/` in
the source repository; they are not required by the library npm package.

```js
import { createSurfaces } from '@ankit/liquid-glass/surface';
import {
  createPlayer, createSegmented, createToggle, createDismissibleList,
} from '@ankit/liquid-glass/components';
import '@ankit/liquid-glass/surface.css';
import '@ankit/liquid-glass/components.css';

const surfaces = createSurfaces(); // scans existing [data-surface] descendants
```

Components require no framework. The application supplies the HTML, labels,
content, layout and callbacks. The material supplies decorative child layers.
Do not add `data-surface` to every button inside a shared glass group.

### Native audio player

The only required player child is `audio[data-player-audio]`. Use the following
hooks for its optional UI. The full responsive structure and SVG controls are
in [`index.html`](../../site/index.html), with tracks configured in
[`studies/studies.js`](../../site/studies/studies.js).

| Hook | Element / behavior |
| --- | --- |
| `data-player-play` | Button; play/pause label and `aria-pressed` reflect playback |
| `data-player-prev`, `data-player-next` | Buttons; previous/next track, preserving paused state |
| `data-player-shuffle`, `data-player-repeat` | Toggle buttons with `aria-pressed` |
| `data-player-seek` | Range input; duration, value, disabled state and accessible time text |
| `data-player-title`, `data-player-artist` | Text containers |
| `data-player-art` | Image; source and alternative text follow the track |
| `data-player-current`, `data-player-duration` | Time text containers |
| `data-player-play-icon`, `data-player-pause-icon` | Optional spans switched by component CSS |

```html
<section id="player" class="liquid-player" data-surface="media"
         data-surface-appearance="dark" aria-label="Music player">
  <img class="liquid-player-art" data-player-art alt="">
  <div class="liquid-player-body">
    <h2 class="liquid-player-title" data-player-title></h2>
    <p class="liquid-player-artist" data-player-artist></p>
    <div class="liquid-player-timeline">
      <span data-player-current>0:00</span>
      <input data-player-seek type="range" aria-label="Track position">
      <span data-player-duration>0:00</span>
    </div>
    <button class="liquid-action" data-player-play aria-label="Play">
      <span data-player-play-icon aria-hidden="true">▶</span>
      <span data-player-pause-icon aria-hidden="true">Ⅱ</span>
    </button>
  </div>
  <audio data-player-audio preload="metadata"></audio>
</section>
```

```js
const player = createPlayer(document.querySelector('#player'), {
  tracks: [{
    id: 'my-track', title: 'My track', artist: 'My artist',
    src: '/audio/my-track.mp3', art: '/images/my-cover.webp',
  }],
  onError(error) { console.warn('Playback failed', error); },
});
// player.play() resolves a boolean; rejected audio promises are handled.
// player.pause() pauses; player.destroy() pauses and releases event listeners.
```

Supply your own licensed audio/image URLs. There is no synthetic progress timer:
the range follows actual duration and `timeupdate` events. On previous, playback
restarts the current track if more than three seconds have elapsed; otherwise
it selects the preceding track. Ended tracks advance unless repeat is enabled.

### Shared segmented selector

```html
<div id="categories" class="liquid-segments" data-surface="ink"
     data-surface-appearance="dark" role="group" aria-label="Category">
  <span class="liquid-segment-indicator" aria-hidden="true"></span>
  <button data-value="all" aria-pressed="true">All</button>
  <button data-value="transactions" aria-pressed="false">Transactions</button>
  <button data-value="alerts" aria-pressed="false">Alerts</button>
</div>
```

```js
const categories = createSegmented(document.querySelector('#categories'), {
  onChange(value) { /* Filter your content, then refresh visible surfaces. */ },
});
categories.select('alerts');
console.log(categories.value);
```

Buttons use roving `tabindex`, `aria-pressed`, arrow keys and Home/End. Disabled
buttons are skipped; horizontal arrows respect text direction. The controller
positions the existing indicator through `--segment-x` and `--segment-width` and
observes resizes. This is a button group, not an ARIA tablist with missing panels.

### Toggle controls

```html
<button id="mute" class="liquid-circle" data-surface="lens"
        data-surface-appearance="dark" aria-label="Mute notifications"
        aria-pressed="false">Mute</button>
```

```js
const mute = createToggle(document.querySelector('#mute'), {
  onChange(pressed) { /* Apply the state in your application. */ },
});
mute.set(true);
console.log(mute.pressed);
```

Use a native button. The controller observes disabled state and manages the
pressed attribute; it does not implement the meaning of “mute” for your app.

### Dismissible notifications

```html
<div id="notices">
  <article class="liquid-notice" data-surface="notice"
           data-surface-appearance="dark" data-notice-id="download-1">
    <p>Your download is ready.</p>
    <button class="liquid-action" data-dismiss aria-label="Dismiss download notice">×</button>
  </article>
</div>
```

```js
const notices = createDismissibleList(document.querySelector('#notices'), {
  onDismiss(id, element) {
    surfaces.unmount(element); // dispose optical resources after removal
    // Also remove id from your application state.
  },
});
// Programmatic dismissal, e.g. Clear all:
// await notices.dismiss(element);
```

Dismissal animates before removing the element, respects reduced motion, and
keeps keyboard focus in the remaining list when possible. Filtering belongs to
the application: set `hidden` on cards and call `surfaces.refresh()` after showing
them. For replacement, unmount old cards, replace their HTML, then call `scan()`.

On application teardown call each controller's `destroy()` and finally
`surfaces.destroy()`. Destroying a dismissible list cancels pending animations
without completing removals; destroying a player pauses audio. The studies
preserve their state when the browser stores the page in its back/forward cache.

## Assets and code provenance

| Asset | Origin and location |
| --- | --- |
| Cobalt liquid-metal wallpaper | Original image generated for this project with the built-in image generation tool: `studies/assets/cobalt-flow.png`. Also used as the first track cover. |
| Crimson leaves / blue sky wallpaper | Original generated photographic-style image: `studies/assets/crimson-canopy.png`. Also used as the second track cover. It is not the reference photograph. |
| Image generation record | Exact prompts retained in [`studies/assets/generation-notes.json`](../../site/studies/assets/generation-notes.json). Generated images contain no baked-in UI. |
| Woven backdrop | Original deterministic grayscale canvas pattern in `drawWeave()` in `studies/studies.js`. |
| Dune backdrop | Original inline SVG paths, gradients and procedural grain in `index.html`. |
| “Blue Hour” / “Afterglow” | Original sine-pad chords and arpeggiated tones under the demo artist name “Liquid Sessions.” [`scripts/make-study-audio.mjs`](../../scripts/make-study-audio.mjs) generates 48-second, 22,050Hz mono PCM WAV masters in `/tmp`; ffmpeg/libmp3lame encoded the bundled MP3s at 96 kbps. No sampled recordings or commercial songs. |

`lib/surface-optics.js` adapts the profile lookup and shape field from
[Liqui Design, revision 13ca7af](https://github.com/leefanv/liqui-design/blob/13ca7af2c7212dbaba0420ecf381dbc8b6397c0e/packages/glass/src/LiquiGlass.tsx),
MIT ©2026 Fan Li. The [license notice](../licenses/liqui-design-MIT.txt) is retained.
The DOM compositor, reflection painter, component controllers and study code are
maintained here. The [web reference study](web-reference-study.md) explains the
additional inspiration from rdev/liquid-glass-react and iyinchao/liquid-glass-studio
without describing inspiration as copied source.

## Browser and accessibility boundaries

The SVG backdrop-refraction path is gated to Chromium. Safari and Firefox receive
CSS blur, tint and canvas reflection; they do not receive equivalent lensing.
Use `/studies/?renderer=css` to inspect the fallback. An accepted CSS declaration
does not prove a browser renders the SVG backdrop correctly.

Reduced transparency makes fills opaque; increased contrast adds separation;
forced colors removes optical decoration. Reduced motion stops pointer-driven
lighting, CSS press/selection transitions and notification dismissal animation.
Native input/audio/dialog semantics and keyboard focus remain the responsibility
of the component and host, not the decorative lens.

The RGB split is a restrained screen-space approximation. There is no full
wavelength transport, physical caustic solution, shared-shape union, automatic
scene luminance analysis or device-motion lighting. Large illustrated backdrops
make refraction easy to see; visual similarity over them does not prove matching
behavior over arbitrary text or flat backgrounds. Native parity requires matched
captures and measurements, not a claim based on these gallery images.

## Additional references and original studies (v0.6)

The page now contains nine studies: the original four, two additional requested
references, and three original explorations. The original four sections above
remain the integration guide for those compositions.

| Study | Source | Implementation |
| --- | --- | --- |
| 05 — Green Send | [Enrico / glass green button](https://liquidglassdesign.com/gallery/glass-green-button) | Translucent green action, matte supporting action, local Send/Edit/Reset states. |
| 06 — Light composer | [Em / ChatGPT – Liquid Glass](https://liquidglassdesign.com/gallery/chatgpt-liquid-glass) | Blue environment, light composer, Search toggle and local attachment metadata. |
| 07 — Photo adjustments | Original composition using our generated crimson image | Image-only grayscale/warmth/brightness; Compare and Reset; shared dark toolbar. |
| 08 — Focus timer | Original composition | Light surface on paper; pause/resume/reset and selectable duration. |
| 09 — Route card | Original SVG map and fictional route data | Walk/Cycle/Drive update route geometry and estimate; start/end local preview. |

Source screenshots are not bundled. These studies reuse the existing material
profiles. Their scene code is in `studies/experiments.js`; reusable geometry is in
`lib/components.css`. The local scene handlers do not send a note, call an AI,
upload a file, access location or start real navigation.

### Compound input focus

`.liquid-command input:focus-visible` and `.liquid-composer textarea:focus-visible`
remove only the inner focus rectangle. Both text-entry surfaces use their native caret without an extra full-surface
outline. Do not restore a `:has(...:focus-visible)` perimeter around either form. Its action buttons retain keyboard focus indicators, and forced-colors
mode uses the system Highlight color.

### Tinted action and light composer

```html
<button class="liquid-tinted-action" data-surface="control"
        data-surface-appearance="light">Send</button>
<form class="liquid-composer" data-surface="composer"
      data-surface-appearance="light">
  <textarea aria-label="Message" placeholder="Message ChatGPT"></textarea>
  <div class="composer-actions">
    <button class="liquid-action composer-attach" type="button"
            aria-label="Attach a file">+</button>
    <button class="liquid-inline-action" type="button"
            aria-pressed="true">Search</button>
    <button type="submit" class="liquid-action composer-send"
            aria-label="Submit message">↑</button>
  </div>
</form>
```

The app supplies tint and submission behavior. The green study's fill is scoped to `.green-stage .liquid-tinted-action` in
`studies/studies.css`, including an opaque override for reduced transparency and
increased contrast. Edge shading and the inner/bounce reflections are computed
from surface normals by `material.lighting`, configured in `studies/experiments.js`.
The composer, its actions, and the green button have no CSS box shadows.
It is artistic tinting, not a new physical volume model. Inner actions use fills,
not additional `data-surface` instances.

### Countdown controller

```html
<div class="liquid-timer" data-surface="control" data-surface-appearance="light">
  <output data-countdown-output role="timer" aria-label="Time remaining"></output>
  <button data-countdown-toggle aria-label="Start timer">Start / pause</button>
  <button data-countdown-reset>Reset</button>
</div>
```

```js
import { createCountdown } from '@ankit/liquid-glass/components';
const timer = createCountdown(element, {
  duration: 300, // positive seconds
  onComplete() { status.textContent = 'Session complete'; },
});
// timer.start(), timer.pause(), timer.reset(60)
// timer.remaining (whole seconds), timer.running (boolean)
// Owning view teardown:
timer.destroy();
```

Remaining time comes from a deadline rather than counting interval callbacks.
Hidden tabs catch up when visible. Reset stops the timer. Completion fires once,
and teardown clears scheduling without firing completion. The helper updates
`data-running`, `--countdown-progress`, the output and the toggle's accessible
label/pressed state. An `onComplete` callback can update a separate polite status;
the timer output itself should not be an assertive live region.

### Other reusable geometry

- `liquid-editor`, `liquid-adjustment`, `liquid-range`: a glass toolbar and native
  range layout. Use `createSegmented` for treatment selection.
- `liquid-route-card`, `route-estimate`, `route-start`: destination/card geometry.
  App data and SVG routes stay outside the controller library.
- Existing `liquid-segments` remains a flat selection overlay. Do not add a
  second glass surface to a selector already placed inside a glass card.

See research section 17 for the design conclusions and their limitations.

### Circular send refinement (v0.6.2)

The blue composer's submit action is explicitly a 44px circle with its own
`control` surface and the tinted-action directional lighting, in a cool blue
palette. This follows the requested design exception for the primary action;
the attachment and Search actions remain flat. Parent material state selectors
are scoped to direct optical children so a parent cannot prematurely activate
an unready nested lens. No CSS box shadow is added to the circular action.

The dark Ask AI capsule also has no custom focus perimeter or box shadow.
Normal text-entry focus uses the caret; buttons keep keyboard focus indicators
and forced-colors mode keeps its system indicator.
