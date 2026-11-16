// Native reference capture fixture. Add this file to an otherwise empty iOS app.
// Uses public iOS 26 APIs; run on iOS 27 for the selected current material target.
// This source has not been compiled in the Linux research environment.
import SwiftUI
import UIKit
import Combine

@main
struct LiquidGlassReferenceApp: App {
    var body: some Scene { WindowGroup { ReferenceView() } }
}

private enum Backdrop: String, CaseIterable, Identifiable {
    case white, gray, black, denseText, split
    var id: String { rawValue }
}

private enum Specimen: String, CaseIterable, Identifiable {
    case toolbar, capsule, customMenu, nativeMenu
    var id: String { rawValue }
}

// Callback times help align a recorded interaction; they are NOT presentation
// timestamps of actual rendered pixels. The README describes the distinction.
@MainActor
private final class FrameTrace: NSObject, ObservableObject {
    @Published var recording = false
    @Published var marker = false
    private var link: CADisplayLink?
    private var start: CFTimeInterval = 0
    private(set) var anchorUTC = ""
    private(set) var anchorUptime: TimeInterval = 0
    private(set) var frames: [[String: Double]] = []

    func begin() {
        stop()
        frames = []
        anchorUTC = ISO8601DateFormatter().string(from: Date())
        anchorUptime = ProcessInfo.processInfo.systemUptime
        start = CACurrentMediaTime()
        recording = true
        marker = true
        let displayLink = CADisplayLink(target: self, selector: #selector(tick(_:)))
        displayLink.add(to: .main, forMode: .common)
        link = displayLink
    }

    func stop() {
        link?.invalidate()
        link = nil
        recording = false
        marker = false
    }

    @objc private func tick(_ sender: CADisplayLink) {
        frames.append([
            "index": Double(frames.count),
            "timestamp_seconds": sender.timestamp,
            "target_timestamp_seconds": sender.targetTimestamp,
            "duration_seconds": sender.duration,
            "elapsed_callback_seconds": CACurrentMediaTime() - start
        ])
        if CACurrentMediaTime() - start > 0.3 { marker = false }
        if CACurrentMediaTime() - start >= 10 { stop() }
    }
}

@MainActor
private struct ReferenceView: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.displayScale) private var displayScale
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.accessibilityContrast) private var contrast
    @Environment(\.dynamicTypeSize) private var dynamicType
    @StateObject private var trace = FrameTrace()
    @Namespace private var glassNamespace
    @State private var backdrop: Backdrop = .white
    @State private var specimen: Specimen = .toolbar
    @State private var controlsVisible = true
    @State private var expanded = false
    @State private var tinted = false
    @State private var interactive = true
    @State private var runLabel = "ios27-white-toolbar-01"
    @State private var manualSettings = "Record OS build, Liquid Glass slider position, Bold Text, Increase Contrast, and device model here."
    @State private var events: [[String: String]] = []
    @State private var exportURL: URL?
    @State private var exportSheet = false
    @State private var exportError = ""

    private var material: Glass {
        (tinted ? Glass.regular.tint(.orange) : Glass.regular).interactive(interactive)
    }

    var body: some View {
        GeometryReader { geometry in
            // Geometry is constructed at 520×60 logical points, then uniformly
            // scaled only when needed. Metadata records both geometry spaces.
            let fit = min(1.0, max(0.1, (geometry.size.width - 32) / 520))
            ZStack {
                backdropView.ignoresSafeArea()
                sample
                    .frame(width: 520, height: 280, alignment: .center)
                    .scaleEffect(fit)
                    .frame(width: 520 * fit, height: 280 * fit)
                    .position(x: geometry.size.width / 2, y: geometry.size.height * 0.4)

                VStack {
                    HStack {
                        Button { controlsVisible.toggle() } label: {
                            Image(systemName: "slider.horizontal.3")
                                .frame(width: 44, height: 44)
                                .opacity(controlsVisible ? 1 : 0.001)
                        }
                        .accessibilityLabel("Show or hide capture controls")
                        Spacer()
                        // A short magenta flash provides a visible movie anchor.
                        Rectangle().fill(trace.marker ? Color(red: 1, green: 0, blue: 1) : .clear)
                            .frame(width: 24, height: 24).accessibilityHidden(true)
                    }
                    Spacer()
                    if controlsVisible { controls(size: geometry.size, scale: fit) }
                }
                .padding(12)
            }
            .sheet(isPresented: $exportSheet) {
                VStack(spacing: 20) {
                    Text("Capture metadata").font(.headline)
                    if let exportURL { ShareLink("Save JSON sidecar", item: exportURL) }
                    Text("The export records state now. Capture images separately; record their filenames and timing in the sidecar notes.")
                    Button("Done") { exportSheet = false }
                }.padding(24)
            }
        }
        .onDisappear { trace.stop() }
    }

    @ViewBuilder private var backdropView: some View {
        switch backdrop {
        case .white: Color.white
        case .gray: Color(.sRGB, white: 0.5, opacity: 1)
        case .black: Color.black
        case .split:
            HStack(spacing: 0) { Color.white; Color.black }
        case .denseText:
            Color.white.overlay(alignment: .topLeading) {
                Text(Array(repeating: "0123456789 Glass bends light. Readable controls float above dense content. ABCDEFGHIJKLMNOPQRSTUVWXYZ", count: 100).joined(separator: "\n"))
                    .font(.system(size: 12, weight: .regular, design: .monospaced))
                    .foregroundStyle(.black)
                    .lineSpacing(2)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(8)
            }.clipped()
        }
    }

    @ViewBuilder private var sample: some View {
        switch specimen {
        case .toolbar:
            HStack(spacing: 0) {
                sampleButton("Home", icon: "house")
                Spacer(minLength: 0)
                sampleButton("Search", icon: "magnifyingglass")
                Spacer(minLength: 0)
                sampleButton("More", icon: "ellipsis")
            }
            .padding(.horizontal, 24)
            .frame(width: 520, height: 60)
            .glassEffect(material, in: .capsule)
        case .capsule:
            Button { log("capsule activated") } label: {
                Text("Liquid Glass").font(.system(size: 17, weight: .semibold))
                    .frame(width: 160, height: 52)
            }
            .buttonStyle(.plain)
            .glassEffect(material, in: .capsule)
        case .customMenu:
            GlassEffectContainer(spacing: 24) {
                VStack(spacing: 0) {
                    if expanded {
                        VStack(alignment: .leading, spacing: 0) {
                            ForEach(["Copy", "Duplicate", "Share"], id: \.self) { title in
                                Button {
                                    log("custom menu: " + title)
                                    withAnimation { expanded = false }
                                } label: {
                                    Text(title).frame(maxWidth: .infinity, alignment: .leading)
                                        .frame(height: 48)
                                }.buttonStyle(.plain)
                            }
                        }
                        .font(.system(size: 17))
                        .padding(16)
                        .frame(width: 280)
                        .glassEffect(material, in: .rect(cornerRadius: 28))
                        .glassEffectID("menu", in: glassNamespace)
                        .glassEffectTransition(.matchedGeometry)
                    } else {
                        Button {
                            log("custom menu opened")
                            withAnimation { expanded = true }
                        } label: {
                            Text("Custom menu").font(.system(size: 17, weight: .semibold))
                                .frame(width: 160, height: 52)
                        }
                        .buttonStyle(.plain)
                        .glassEffect(material, in: .capsule)
                        .glassEffectID("menu", in: glassNamespace)
                        .glassEffectTransition(.matchedGeometry)
                    }
                }
            }
        case .nativeMenu:
            Menu {
                ForEach(["Copy", "Duplicate", "Share"], id: \.self) { title in
                    Button(title) { log("system menu: " + title) }
                }
            } label: {
                Text("System menu").font(.system(size: 17, weight: .semibold))
                    .frame(width: 160, height: 52)
            }
            .buttonStyle(.plain)
            .glassEffect(material, in: .capsule)
        }
    }

    private func sampleButton(_ title: String, icon: String) -> some View {
        Button { log("toolbar: " + title) } label: {
            Label(title, systemImage: icon).font(.system(size: 17, weight: .medium))
                .frame(minHeight: 44)
        }.buttonStyle(.plain)
    }

    private func controls(size: CGSize, scale: CGFloat) -> some View {
        VStack(spacing: 8) {
            Picker("Backdrop", selection: $backdrop) {
                ForEach(Backdrop.allCases) { Text($0.rawValue).tag($0) }
            }.pickerStyle(.segmented)
            Picker("Specimen", selection: $specimen) {
                ForEach(Specimen.allCases) { Text($0.rawValue).tag($0) }
            }.pickerStyle(.menu)
            HStack {
                Toggle("Orange", isOn: $tinted)
                Toggle("Interactive", isOn: $interactive)
            }
            TextField("Run label", text: $runLabel).textFieldStyle(.roundedBorder)
            TextField("Manual settings / capture notes", text: $manualSettings, axis: .vertical)
                .textFieldStyle(.roundedBorder).lineLimit(2...3)
            HStack {
                Button(trace.recording ? "Stop trace" : "Trace 10 seconds") {
                    if trace.recording { trace.stop() } else {
                        events = []
                        trace.begin(); log("trace started"); controlsVisible = false
                    }
                }
                Button("Export JSON") { export(size: size, scale: scale) }
                Button("Hide") { controlsVisible = false }
            }
            Text(String(format: "Toolbar: %.1f × %.1f pt · fit %.4f · display %.1f×", 520 * scale, 60 * scale, scale, displayScale))
                .font(.caption.monospaced())
            if !exportError.isEmpty { Text(exportError).foregroundStyle(.red) }
        }
        .padding(12)
        .background(Color(white: 0.92), in: RoundedRectangle(cornerRadius: 12))
        .foregroundStyle(.black)
    }

    private func log(_ event: String) {
        events.append([
            "event": event,
            "utc": ISO8601DateFormatter().string(from: Date()),
            "monotonic_seconds": String(CACurrentMediaTime())
        ])
    }

    private func export(size: CGSize, scale: CGFloat) {
        let metadata: [String: Any] = [
            "fixture_schema": 1,
            "run_label": runLabel,
            "target": "iOS 27 / WWDC26 material; runtime build recorded below",
            "export_utc": ISO8601DateFormatter().string(from: Date()),
            "export_monotonic_seconds": CACurrentMediaTime(),
            "os_version": UIDevice.current.systemVersion,
            "os_description": ProcessInfo.processInfo.operatingSystemVersionString,
            "device_model_generic": UIDevice.current.model,
            "manual_settings_and_notes": manualSettings,
            "backdrop": backdrop.rawValue,
            "specimen": specimen.rawValue,
            "variant": "regular", "tint": tinted ? "system orange" : "none",
            "interactive": interactive, "custom_menu_expanded": expanded,
            "color_scheme": colorScheme == .dark ? "dark" : "light",
            "display_scale": displayScale,
            "dynamic_type": String(describing: dynamicType),
            "reduce_motion": reduceMotion,
            "reduce_transparency": reduceTransparency,
            "accessibility_contrast": String(describing: contrast),
            "viewport_points": ["width": size.width, "height": size.height],
            "sample_center_points": ["x": size.width / 2, "y": size.height * 0.4],
            "base_toolbar_points": ["width": 520, "height": 60],
            "base_capsule_points": ["width": 160, "height": 52],
            "fit_scale": scale,
            "rendered_toolbar_points": ["width": 520 * scale, "height": 60 * scale],
            "rendered_capsule_points": ["width": 160 * scale, "height": 52 * scale],
            "trace_anchor_utc": trace.anchorUTC,
            "trace_anchor_uptime_seconds": trace.anchorUptime,
            "display_link_callbacks": trace.frames,
            "events": events
        ]
        do {
            let data = try JSONSerialization.data(withJSONObject: metadata, options: [.prettyPrinted, .sortedKeys])
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("liquid-glass-reference.json")
            try data.write(to: url, options: .atomic)
            exportURL = url
            exportError = ""
            exportSheet = true
        } catch { exportError = error.localizedDescription }
    }
}
