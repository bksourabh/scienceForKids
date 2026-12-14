import SwiftUI

/// Lesson 4 — Earth's magnetic field: compasses, the solar wind and auroras.
struct MagneticFieldLessonView: View {
    @StateObject private var controller = StageController(stage: MagneticFieldStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var showLines = true
    @State private var compassLatitude = 35.0
    @State private var shieldOn = true
    @State private var storm = 0.3

    private var stage: MagneticFieldStage { controller.stage as! MagneticFieldStage }

    var body: some View {
        LessonScaffold(lesson: .magnet, controller: controller, step: $step, arSubject: "Earth and its magnetic field") {
            widget
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: showLines) { _, _ in applyField() }
        .onChange(of: shieldOn) { _, value in stage.shieldOn = value }
        .onChange(of: compassLatitude, initial: true) { _, value in stage.compassLatitude = value }
        .onChange(of: storm, initial: true) { _, value in stage.storm = Float(value) }
        .onAppear { controller.verticalBias = 0.2 }
    }

    // MARK: Widget

    @ViewBuilder
    private var widget: some View {
        switch step {
        case 0, 1:
            VStack(spacing: 10) {
                HStack(spacing: 8) {
                    StatTile(label: "Made by", value: "Liquid iron core", symbol: "flame.fill", tint: Theme.ember)
                    StatTile(label: "Reaches", value: "65,000 km +", symbol: "arrow.up.right", tint: Theme.sky)
                }
                switchRow("Show field lines", symbol: "scribble.variable", isOn: $showLines, tint: Theme.sky)
            }
        case 2:
            VStack(spacing: 10) {
                HStack(spacing: 8) {
                    StatTile(label: "Compass at", value: latitudeText, symbol: "location.north.fill", tint: Theme.rose)
                    StatTile(label: dip >= 0 ? "Red end tips down" : "Red end tips up",
                             value: String(format: "%.0f°", abs(dip)), symbol: "angle", tint: Theme.sky)
                }
                VStack(spacing: 2) {
                    Slider(value: $compassLatitude, in: -75...75)
                        .tint(Theme.rose)
                        .accessibilityLabel("Compass latitude")
                        .accessibilityValue(latitudeText)
                    scale(["South", "Equator", "North"])
                }
            }
        case 3:
            VStack(spacing: 10) {
                HStack(spacing: 8) {
                    StatTile(label: "Solar wind", value: "400 km/s", symbol: "wind", tint: Theme.gold)
                    StatTile(label: "Earth is", value: shieldOn ? "Protected" : "Exposed",
                             symbol: shieldOn ? "checkmark.shield.fill" : "exclamationmark.triangle.fill",
                             tint: shieldOn ? Theme.mint : Theme.rose)
                }
                switchRow("Magnetic shield", symbol: "shield.lefthalf.filled", isOn: $shieldOn, tint: Theme.violet)
            }
        default:
            VStack(spacing: 10) {
                HStack(spacing: 8) {
                    StatTile(label: "Solar wind", value: String(format: "%.0f km/s", 350 + 450 * storm), symbol: "wind", tint: Theme.gold)
                    StatTile(label: "Auroras", value: storm < 0.35 ? "Gentle glow" : storm < 0.7 ? "Bright" : "Dazzling!",
                             symbol: "sparkles", tint: Theme.mint)
                }
                VStack(spacing: 2) {
                    Slider(value: $storm, in: 0...1)
                        .tint(Theme.mint)
                        .accessibilityLabel("How stormy the Sun is")
                        .accessibilityValue(storm < 0.35 ? "Quiet" : storm < 0.7 ? "Active" : "Storm")
                    scale(["Quiet Sun", "Solar storm"])
                }
            }
        }
    }

    private var dip: Double {
        // Read after the stage has moved the compass.
        _ = compassLatitude
        return stage.compassDip
    }

    private var latitudeText: String {
        let rounded = compassLatitude.rounded()
        if rounded == 0 { return "Equator" }
        return String(format: "%.0f°%@", abs(rounded), rounded > 0 ? "N" : "S")
    }

    private func scale(_ labels: [String]) -> some View {
        HStack {
            ForEach(labels, id: \.self) { label in
                Text(label)
                if label != labels.last { Spacer(minLength: 0) }
            }
        }
        .font(.rounded(10.5, .semibold))
        .foregroundStyle(Theme.secondaryText)
    }

    private func switchRow(_ title: String, symbol: String, isOn: Binding<Bool>, tint: Color) -> some View {
        Toggle(isOn: isOn) {
            Label(title, systemImage: symbol)
                .font(.rounded(15, .bold))
        }
        .tint(tint)
        .padding(.horizontal, 12)
        .frame(minHeight: 44)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(.white.opacity(0.07)))
    }

    // MARK: Steps

    private func applyField() {
        switch step {
        case 0, 1: stage.fieldStyle = showLines ? .dipole : .hidden
        case 2: stage.fieldStyle = .dipole
        default: stage.fieldStyle = .windswept
        }
    }

    private func configure(step: Int) {
        applyField()
        stage.showCompass = step == 2
        stage.isSpinning = step != 2
        stage.showWind = step >= 3
        stage.showAurora = step == 4
        stage.showShieldOutline = step == 3
        stage.shieldOn = step == 3 ? shieldOn : true
        switch step {
        case 0:
            controller.follow(nil, distance: stage.defaultPose.distance)
            controller.setPose(yaw: stage.defaultPose.yaw, pitch: stage.defaultPose.pitch)
        case 1:
            controller.follow(nil, distance: 1.7)
            controller.setPose(yaw: 0.25, pitch: 0.12)
        case 2:
            controller.follow(nil, distance: 0.95)
            controller.setPose(yaw: -0.6, pitch: 0.2)
        case 3:
            controller.follow(stage.windFocus, distance: 2.5)
            controller.setPose(yaw: 0.6, pitch: 0.32)
        default:
            controller.follow(nil, distance: 1.15)
            controller.setPose(yaw: 0.75, pitch: 0.6)
        }
    }
}
