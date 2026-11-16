# Performance record

`npm run bench` runs `tests/fixtures/bench.html` in the owned scratch Chrome.
Raw results: [`perf/`](../perf/). Every number below is **headless Chrome 157 on
the development desktop (8 logical cores)**. The "mobile viewport" runs use a
390 × 844 @3x viewport with DevTools 4× CPU throttling; that is a slowed
desktop, **not a phone**. No real phone, tablet or battery measurement exists.

## Before and after the tile change (commit "Build displacement from shared tiles")

| Desktop, CPU ×1 | Before | After |
| --- | --- | --- |
| Mount 20 distinct surfaces | 343 ms | 108 ms |
| Mount 100 distinct (59 visible) | 934 ms | 298 ms |
| Longest task, 100 distinct | 1103 ms | 442 ms |
| Frame p50 while resizing 6 of 20 surfaces | 92 ms | 34 ms |
| Frame p95 during pointer light, 100 surfaces | 134 ms | 29 ms |
| 40 mount/unmount rounds | 936 ms | 682 ms |
| JS heap after all scenarios and GC | 28.2 MB | 1.1 MB |
| Filters left after teardown | 0 | 0 |

| Mobile viewport, CPU ×4 | Before | After |
| --- | --- | --- |
| Mount 20 distinct (12 visible) | 1207 ms | 515 ms |
| Longest task | 1456 ms | 752 ms |
| Frame p50 while resizing 6 surfaces | 743 ms | 275 ms |
| Scroll frame p95, 20 distinct | 131 ms | 54 ms |
| 40 mount/unmount rounds | 5787 ms | 3237 ms |

## What is and is not a budget

- Idle surfaces run no animation loop. Geometry changes move SVG primitives and
  repaint the perimeter band of the reflection canvas; pointer light repaints
  that band once per frame.
- Still above one frame: animating the size of several surfaces at once
  (34 ms p50 for six on desktop). One surface, as in the menu morph, held
  16.7 ms p50 / 17 ms p95 on desktop.
- Mounting many surfaces is still a long task (442 ms for 59 on desktop). It is
  not chunked or moved off the main thread.
- Headless Chrome composites in software here; absolute scroll numbers will
  differ on a GPU. Compare before/after, not against a 60 Hz target.

## To measure a real device

Serve the repository on your network (`npm run dev` binds to localhost; use a
tunnel or `adb reverse tcp:4340 tcp:4340` for Android), open
`/tests/fixtures/bench.html` on the device, press **Run benchmark**, then
**Copy JSON** and save it under `docs/perf/` with the device model, OS and
browser version in the filename. The JSON records the user agent, device pixel
ratio, viewport and core count. Until such a file exists, mobile performance is
unmeasured.
