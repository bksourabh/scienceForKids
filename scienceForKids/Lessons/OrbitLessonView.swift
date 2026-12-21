import SwiftUI

/// Topic 1 — Earth's revolution around the Sun.
struct OrbitLessonView: View {
    @StateObject private var controller = StageController(stage: EarthOrbitStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var isPlaying = true

    private var stage: EarthOrbitStage { controller.stage as! EarthOrbitStage }

    var body: some View {
        LessonScaffold(lesson: .orbit, controller: controller, step: $step, arSubject: "the Sun and Earth") {
            TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                widget(day: stage.dayOfYear)
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: isPlaying) { _, value in stage.isPlaying = value }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func widget(day: Double) -> some View {
        VStack(spacing: 10) {
            HStack(spacing: 8) {
                StatTile(label: "Date", value: Astronomy.dateString(dayOfYear: day), symbol: "calendar", tint: Theme.sky)
                StatTile(label: "Travelled this year",
                         value: String(format: "%.0f million km", (day - 1) / Astronomy.daysPerYear * Astronomy.orbitCircumferenceKm / 1_000_000),
                         symbol: "point.topleft.down.to.point.bottomright.curvepath", tint: Theme.mint)
                if step == 3 {
                    StatTile(label: "From Sun",
                             value: String(format: "%.1f M km", Astronomy.sunDistanceMillionKm(dayOfYear: day)),
                             symbol: "sun.max.fill")
                }
            }
            HStack(spacing: 12) {
                PlayButton(isPlaying: $isPlaying)
                VStack(spacing: 2) {
                    Slider(value: Binding(get: { min(day, 365) }, set: { stage.dayOfYear = $0 }), in: 1...365)
                        .tint(Theme.sky)
                        .accessibilityLabel("Day of the year")
                        .accessibilityValue(Astronomy.dateString(dayOfYear: day))
                    HStack {
                        ForEach(["Jan", "Apr", "Jul", "Oct", "Dec"], id: \.self) { month in
                            Text(month)
                            if month != "Dec" { Spacer(minLength: 0) }
                        }
                    }
                    .font(.rounded(10.5, .semibold))
                    .foregroundStyle(Theme.secondaryText)
                }
            }
        }
    }

    private func configure(step: Int) {
        stage.showDistanceMarkers = step == 3
        stage.showAxis = true
        switch step {
        case 0:
            stage.daysPerSecond = 18
            controller.follow(nil, distance: stage.defaultPose.distance)
            controller.setPose(yaw: stage.defaultPose.yaw, pitch: stage.defaultPose.pitch)
        case 1:
            stage.daysPerSecond = 24
            controller.follow(nil, distance: 2.5)
            controller.setPose(yaw: 0, pitch: 1.2)
        case 2:
            stage.daysPerSecond = 18
            controller.follow(nil, distance: 2.3)
            controller.setPose(yaw: 0.8, pitch: 0.35)
        case 3:
            stage.daysPerSecond = 18
            controller.follow(nil, distance: 2.5)
            controller.setPose(yaw: 0, pitch: 1.15)
        default:
            stage.daysPerSecond = 9
            controller.follow(stage.earth.root, distance: 0.55)
            controller.setPose(yaw: 0.2, pitch: 0.3)
        }
    }
}
