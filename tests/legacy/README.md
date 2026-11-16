# Legacy renderer suites

Browser checks for the older `createGlass` renderer (`lib/glass.js`, `glass.css`,
`menu.js`/`menu.css`, `range.js`/`range.css`). It is still the package's root
export, so it keeps its own coverage, reported separately from the active
`createSurfaces` suites.

## Running

```sh
npm run test:legacy                      # node tests/run.mjs --legacy
node tests/run.mjs legacy-menu           # one suite
VERBOSE=1 node tests/run.mjs --legacy    # stream every check line
```

The launcher owns a static server on a free port and a scratch headless Chrome,
and passes `SITE_URL` (origin, no trailing slash), `CDP_PORT` and `QA_DIR` to each
suite. Logs and screenshots land in `QA_DIR` (default `./test-results`). A suite
also runs standalone with those three variables set.

| Suite | File | Page | Covers |
| --- | --- | --- | --- |
| `legacy-material` | `material.browser.mjs` | `tests/fixtures/material.html`, `tests/fixtures/legacy-controls.html` | raster density per DPR, text protection, tone curves, uniform transmission, CSS zoom, range and field focus rings |
| `legacy-menu` | `menu.browser.mjs` | `tests/fixtures/legacy-stage.html` (fixture injected by the test) | `createGlassMenu` motion, placement, appearance, focus, keyboard, zoom, teardown |
| `legacy-range` | `range.browser.mjs` | `tests/fixtures/legacy-stage.html` (fixture injected by the test) | `createGlassRange` thumb, keyboard and pointer adjustment, preferences, teardown |

The fixtures load only `lib/glass.css`, which `@import`s `menu.css` and
`range.css`. The menu suite and the last part of the material suite turn on
CDP focus emulation, because a headless page is otherwise unfocused and `:focus`
and `:focus-visible` never match.

## Reading the output

Every suite ends with one line: `N … checks passed, K known failures, R retired.`

- `✓` the check ran and passed.
- `KNOWN FAILURE:` the check ran and failed because of a defect in `lib/`. It is
  evaluated on every run, and the suite fails with `UNEXPECTED PASS` once the
  defect is fixed, so the marker must then be turned back into a normal check.
- `RETIRED (landing page removed):` the check targeted landing-page application
  UI that no longer exists. It is not run.

## Known failures

- **`legacy-material`: slider keyboard focus is on its thumb.** With a
  keyboard-focused range (`input:focus-visible`, `data-lg-range-keyboard` set),
  the thumb's computed `outline-style` is `none`, so there is no visible focus
  indicator at all. `lib/range.css:71`
  (`.lg-range[data-lg-range]:has(input:focus-visible) > .lg-range-thumb { outline: none }`,
  specificity 0,4,1) outranks the keyboard cue at `lib/range.css:74`
  (`.lg-range[data-lg-range][data-lg-range-keyboard] > .lg-range-thumb`,
  specificity 0,4,0). The check originally asserted only `outline-width > 0`,
  which Chrome reports as `3px` even when the style is `none`; it now also
  requires a non-`none` style. The no-track-outline half of the original check
  still passes and is reported as its own check.

## Retired checks

- **`legacy-material`: shared material clarity control updates its output.**
  `#material-clarity` and `#clarity-value` were landing-page controls wired in
  `app.js`, not library API.

## Retired suite

`landing.browser.mjs` (`legacy-landing`) drove the original landing page, whose
HTML was deleted; `index.html` is now the studies page. The markup cannot be
recovered, so the suite is kept for history only. The launcher refuses to run it
and never reports it as passing.

## Types

`types.ts` is a TypeScript consumer of the legacy API surface declared in
`lib/index.d.ts`. It is compiled, not executed.
