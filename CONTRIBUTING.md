# Contributing

## Setup

```sh
npm ci            # tooling only; the library has no runtime dependencies
npm run dev       # preview server: http://localhost:4340/site/
```

Node 20 or later. Browser suites need Chrome or Chromium (`CHROME_BIN`
overrides discovery).

## Commands

| Command | What it does |
| --- | --- |
| `npm run verify` | Everything below except the engine matrix and benchmark, in order |
| `npm run check` | Syntax of every module |
| `npm run check:links` | Relative links in every Markdown file |
| `npm run typecheck` | Strict TypeScript consumer of every package export |
| `npm test` | Unit tests |
| `npm run build` | Static export of the showcase into `dist/` |
| `npm run test:package` | Pack, install into an empty consumer, import and type-check |
| `npm run test:browser` | Active suites: surface, studies, chat, morph, context, a11y |
| `npm run test:legacy` | `createGlass` suites, reported separately |
| `npm run test:engines` | Real Firefox and WebKitGTK; an engine that is not installed is reported as unavailable |
| `npm run bench` | Benchmark; add `-- --mobile --cpu=4` for a throttled run |
| `npm run pack` | Write the package tarball into `site/assets/` |

The browser launcher (`tests/run.mjs`) owns its server, ports and scratch
profile. Logs and failure screenshots go to `test-results/`.

## Where things go

- `lib/` is the product. Nothing in it may import from `site/`, `tests/` or
  `scripts/`. Every public module has a hand-written `.d.ts` next to it and an
  entry in `package.json` `exports`; add a type fixture under `tests/types/`.
- `site/` consumes `lib/` by relative URL and has no build step.
- User-facing documentation goes in `docs/guide/`; measurements and status in
  `docs/development/`; exploratory notes in `docs/research/`.

## Changing the material

The nine studies are the accepted visual baseline. A change to rendering needs:

1. The concrete defect or goal, stated first.
2. Before and after captures from a real browser, saved under `docs/evidence/`.
3. A regression check that fails without the change.
4. A per-surface comparison against the previous renderer. A whole-page pixel
   percentage is not enough: it once hid a missing rim highlight.

Rules the material keeps: no extra perimeter stroke on inputs or capsules, no
painted box-shadow bevels, no broad glows, no opaque hover pills, no blur-only
substitute for refraction, sharp foreground, visible focus for keyboard users.

Do not present web test results as evidence of iOS parity, and do not add
constants described as Apple's unless they come from a controlled native
capture (`tests/native/README.md`).

## Commits and releases

Small, reviewable commits that say what was wrong and how it was verified.
Record user-visible changes in `CHANGELOG.md`. The package is private: do not
publish to a registry or deploy the site.
