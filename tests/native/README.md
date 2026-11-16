# Native Liquid Glass reference fixture

This is capture tooling for comparison with the web library. It is not another product or a claim of parity. **The source has not been compiled or run here: the current Linux environment has neither Swift nor Xcode/iOS frameworks. No native screenshots have been fabricated.**

## Run on a Mac with Xcode

1. Use Xcode with an iOS 27 SDK and an iOS 27 simulator runtime or physical device. Create a new **iOS App**, interface SwiftUI, language Swift. Disable optional storage/testing scaffolds if offered.
2. Remove the generated `App` and `ContentView` source files from the target. Add [`LiquidGlassReferenceApp.swift`](./LiquidGlassReferenceApp.swift). There must be exactly one `@main` entry point.
3. Set deployment target to iOS 27 for current comparisons. The fixture's glass APIs are available from iOS 26, so a separate iOS 26 target/run can be used for a historical comparison; keep those capture directories distinct.
4. Run and confirm each backdrop and specimen renders. Any compiler or runtime issue must be fixed before treating the fixture as validated. It is deliberately a source-only fixture, without a generated Xcode project tied to a developer's signing identity.

The fixture uses Apple's [`glassEffect`](https://developer.apple.com/documentation/swiftui/view/glasseffect(_:in:)), [`GlassEffectContainer`](https://developer.apple.com/documentation/swiftui/glasseffectcontainer), [`glassEffectID`](https://developer.apple.com/documentation/swiftui/view/glasseffectid(_:in:)), and [`matchedGeometry` transition](https://developer.apple.com/documentation/swiftui/glasseffecttransition/matchedgeometry). It does not approximate those material effects with custom drawing. The custom menu's layout and animation invocation are fixture code; they are not Apple's system menu implementation.

## Geometry and scenes

One specimen appears at a time, centered horizontally and at 40% of the available safe-area content height. The toolbar's base geometry is **520 × 60 points**, with a capsule boundary, horizontal padding 24 points, and 17-point medium system labels/icons. The standalone capsule is **160 × 52 points**, with a 17-point semibold label. These are deliberately specified comparison fixtures, not assertions about the dimensions of every iOS toolbar.

All samples are uniformly scaled by `min(1, (availableWidth - 32) / 520)`. Thus widths of at least 552 points show the full-size toolbar; a narrow portrait iPhone shows a proportional specimen. The sidecar records base geometry, fit factor, rendered geometry, display scale, and safe-area viewport dimensions. Match both fit factor and pixel density in the web fixture. A scaled SwiftUI effect need not be optically identical to a smaller control laid out directly at its final size; use full-size iPad/landscape captures for primary optics calibration, and treat scaled-phone captures as a separate configuration.

Backgrounds are white, sRGB component 0.5 gray, black, repeated 12-point monospaced black text on white, and a vertical white/black split. The gray value describes encoded sRGB components, **not relative luminance 0.5**. Dense text wraps with available width; reproduce its actual line layout for pixel comparisons or compare regions statistically. The split boundary crosses each centered specimen.

The `toolbar` specimen is a custom HStack on native glass, not a system `ToolbarItem` placement. This intentionally controls its geometry. `customMenu` is a 160×52 trigger that changes into a 280×176 panel (three 48-point rows plus 16-point padding on both sides). `nativeMenu` invokes SwiftUI's system `Menu` presentation. Its menu placement, metrics, typography, shadows, and transition are controlled by the operating system; its popup does not inherit the fixture's 520-wide specimen scale in a guaranteed way.

Do not equate the custom panel with a UIKit `UIMenu`/context-menu presentation. A system menu can include platform layout, anchoring, selection tracking, dismissal behavior, and material policies beyond `glassEffect`. This SwiftUI fixture does not instantiate UIKit menu APIs directly. Capture the system menu as a behavioral reference and the custom panel as the controlled material reference; do not score their differing geometry as a renderer defect.

## Static capture recipe

1. In device Settings, choose and record the system appearance and Liquid Glass appearance slider position. Also record Reduce Transparency, Increase Contrast, Reduce Motion, Bold Text, text size, display zoom, and any per-app accessibility override. The public environments recorded by the fixture do not reveal every system setting, notably the glass slider position.
2. Choose a backdrop, specimen, optional orange tint, and interaction flag. Use a distinct run label, such as `ios27-build-device-white-toolbar-light-default-001`. Enter the exact OS build and device identifier plus manual settings in the notes field. Do not assume a generic `iPhone` model string is enough.
3. Hide controls, let the material settle, and take a lossless PNG. The invisible 44-point top-left button restores the controls. No control overlay should intersect the specimen or its shadow. Do not crop the shadow tails when creating the analysis crop.
4. Restore controls and export JSON with **Export JSON → Save JSON sidecar**. Add the image filename and capture UTC time to the notes, then export again. Export time is not image capture time. Rename each saved sidecar to match its image; exports intentionally reuse a temporary filename in the app.
5. Repeat all five scenes for light/dark appearance, default/clearer/tinted system appearance, tint on/off, and the relevant accessibility settings. Change one variable at a time. A small baseline matrix can use all scenes at the default setting before expanding the sweep.

Simulator commands, run on the Mac after selecting the intended booted device:

```sh
xcrun simctl list devices booted
xcrun simctl status_bar booted override --time '9:41' --batteryState charged --batteryLevel 100
xcrun simctl io booted screenshot --type=png white-toolbar.png
xcrun simctl spawn booted sw_vers
xcodebuild -version
```

Save the command outputs with the run. The status-bar override stabilizes decoration; it does not set capture time. `sw_vers` output should be checked against the simulator runtime shown in Xcode, not blindly assumed to identify the target runtime build. Record the device's Settings → General → About version/build when using physical hardware. Clear the simulator override afterward with `xcrun simctl status_bar booted clear`.

## Motion capture and timestamps

Start screen recording **before** pressing **Trace 10 seconds**. Trace start hides the controls and flashes a 24-point magenta marker at the top right for roughly 0.3 seconds. Perform the interaction during that ten-second interval: press/release the capsule, open/close the custom menu, or open/choose from the system menu. After recording, restore controls and export JSON. Each new trace replaces the previous frame callback list; export before starting the next run.

```sh
xcrun simctl io booted recordVideo --codec=h264 interaction.mov
# Perform the interaction, then stop recording with Ctrl-C.
ffprobe -v error -select_streams v:0 -show_entries frame=best_effort_timestamp_time,pkt_duration_time -of csv interaction.mov > interaction-frames.csv
```

Keep the original movie. Its frame presentation timestamps are the timestamps of the encoded reference frames. Never assume a constant 60 fps without probing the recording; an adaptive-refresh device or screen recorder may deliver a different cadence.

The JSON includes `CADisplayLink` callback timestamps, target timestamps, callback durations, an uptime/UTC anchor, and activation events. **These callbacks are not proof that a particular rendered frame was presented at that instant.** Align the movie to the visible marker and interaction events, then express compared frames as elapsed time from the first visible marker frame. Preserve uncertainty of at least one recorded-frame interval; do not claim sub-frame synchronization. The simple fixture logs activations rather than raw touch-down samples; use the visible first response for press-motion alignment.

## Sidecar checklist and analysis boundaries

Keep each PNG/movie with its JSON, Xcode/runtime build information, exact simulator/device identifier, capture method, and frame-timestamp CSV where relevant. Record color profile and original pixel dimensions before resampling; screen recordings are typically compressed and are unsuitable for calibrating single-pixel static edge intensity.

The fixture records its safe-area viewport, not the full screenshot's global coordinate transform. Locate the specimen in the original image and record the crop origin separately; include safe-area/status-bar offsets when translating points to screenshot pixels. Separate foreground, interior material, boundary, and exterior shadow masks during comparisons. Any screenshot showing the controls or export sheet must be excluded from the reference set.

## Web side of the comparison (`createSurfaces`)

[`web-fixture.html`](./web-fixture.html) mirrors this app for the active renderer: the same five scenes, the 520 × 60 toolbar, the 160 × 52 capsule and the 160 × 52 → 280 × 176 custom menu (using `createMorphMenu`), the same 40% vertical placement and the same fit factor. CSS pixels stand for points.

```sh
node scripts/capture-web-reference.mjs                       # 1024 × 768 @2x
node scripts/capture-web-reference.mjs --device=iphone-portrait   # 402 × 874 @3x, fit < 1
```

This writes, under `tests/native/captures/web/<device>/` (git-ignored, reproducible):

- a PNG and a JSON sidecar per scene × specimen × appearance (renderer, geometry, resolved material, device pixel ratio, resolved font, user agent);
- for the custom menu, the settled open state and a screencast frame sequence with elapsed milliseconds from the `open()` call;
- `manifests/<id>.json`, one fixture per still or motion sequence, in the format of `scripts/compare-reference.mjs`, with every native `reference` set to `null`.

Running the comparison on any of these manifests exits **2** with `comparisonStatus: "incomplete"` and `nativeReferenceAvailable: false`. That is the intended result until native captures exist.

To complete a comparison on a Mac: capture the same scene/specimen natively as described above, set the web device size to the native sidecar's safe-area viewport and display scale, re-run the web capture, put the native PNG path in the manifest's `reference`, fill `osBuild`, `device`, `captureMethod` and `source`, add rim/center region masks, then run `node scripts/compare-reference.mjs <manifest> --out report.json --diff-dir diffs`. Calibrate material parameters only against differences such a report measures.

Known mismatches to account for before reading any number: the web capture uses the system font available to headless Chrome (recorded in the sidecar), not San Francisco; the web layout is laid out at its final size, while the native fixture scales a full-size specimen when the fit factor is below 1; screencast frames are downscaled and suitable for timing and shape only.

Current status (17 November 2026): **native build, runtime validation and native captures are still pending; no Mac, Xcode, simulator or iOS device was available.** The Swift source remains uncompiled. The web fixture and capture pipeline above run and are verified in Chrome 157 only. No native parity figure exists, and no Apple material constant has been inferred.
