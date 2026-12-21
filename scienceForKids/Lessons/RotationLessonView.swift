import SwiftUI

/// Topic 2 — Earth's rotation on its axis, and why the Sun rises in the east.
struct RotationLessonView: View {
    @StateObject private var controller = StageController(stage: EarthRotationStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var isPlaying = true

    private var stage: EarthRotationStage { controller.stage as! EarthRotationStage }

    var body: some View {
        LessonScaffold(lesson: .rotation, controller: controller, step: $step, arSubject: "the spinning Earth") {
            TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                widget(hours: stage.hours)
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: isPlaying) { _, value in stage.isPlaying = value }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func widget(hours: Double) -> some View {
        VStack(spacing: 10) {
            SkyView(latitude: stage.observer.latitude, declination: stage.declination, hours: hours)
                .frame(height: 118)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(.white.opacity(0.14), lineWidth: 1))
            HStack(spacing: 12) {
                PlayButton(isPlaying: $isPlaying)
                VStack(spacing: 2) {
                    Slider(value: Binding(get: { hours }, set: { stage.hours = min($0, 23.99) }), in: 0...24)
                        .tint(Theme.gold)
                        .accessibilityLabel("Time of day at the pin")
                        .accessibilityValue(Astronomy.clockString(hours: hours))
                    HStack {
                        ForEach(["Midnight", "6 AM", "Noon", "6 PM", "Midnight "], id: \.self) { label in
                            Text(label)
                            if label != "Midnight " { Spacer(minLength: 0) }
                        }
                    }
                    .font(.rounded(10.5, .semibold))
                    .foregroundStyle(Theme.secondaryText)
                }
            }
        }
    }

    private func configure(step: Int) {
        stage.showDayNightLabels = step == 1
        stage.showCompass = step >= 2
        stage.showSpinArrow = true
        let base = stage.defaultPose
        switch step {
        case 0:
            stage.hoursPerSecond = 1.6
            controller.setPose(yaw: base.yaw, pitch: base.pitch, distance: base.distance)
        case 1:
            stage.hoursPerSecond = 1.6
            controller.setPose(yaw: 0, pitch: 0.2, distance: 1.6)
        case 2:
            stage.hoursPerSecond = 1.6
            controller.setPose(yaw: -0.2, pitch: 1.25, distance: 1.6)
        case 3:
            // Stand on the morning side of Earth and watch the pin come into the light.
            stage.hoursPerSecond = 0.8
            stage.hours = 4.2
            controller.setPose(yaw: -2.5, pitch: 0.42, distance: 1.5)
        default:
            stage.hoursPerSecond = 0.8
            stage.hours = 15.5
            controller.setPose(yaw: -0.45, pitch: 0.42, distance: 1.5)
        }
    }
}

/// What the person at the pin would see: looking south, east on the left, west on the right.
struct SkyView: View {
    let latitude: Double
    let declination: Double
    let hours: Double

    private static let stars: [(x: Double, y: Double, size: Double)] = {
        var generator = SeededGenerator(seed: 7)
        return (0..<45).map { _ in (generator.next(), generator.next() * 0.72, 0.6 + generator.next() * 1.3) }
    }()

    private var hourAngle: Double { (hours - 12) / 24 * 2 * .pi }

    private var caption: String {
        let altitude = Astronomy.sunPosition(latitude: latitude, declination: declination, hourAngle: hourAngle).altitude * 180 / .pi
        switch hours {
        case _ where abs(altitude) < 7 && hours < 12: return "Sunrise in the east"
        case _ where abs(altitude) < 7: return "Sunset in the west"
        case _ where altitude < 0: return "Night"
        case ..<11: return "Morning"
        case ..<13: return "Midday: Sun at its highest"
        default: return "Afternoon"
        }
    }

    var body: some View {
        Canvas { context, size in
            let sun = Astronomy.sunPosition(latitude: latitude, declination: declination, hourAngle: hourAngle)
            let altitude = sun.altitude * 180 / .pi
            let horizonY = size.height * 0.8

            func place(azimuth: Double, altitude: Double) -> CGPoint {
                let x = (azimuth * 180 / .pi - 62) / (298 - 62) * size.width
                let y = horizonY - altitude / 78 * horizonY * 0.92
                return CGPoint(x: x, y: y)
            }

            // Sky colour follows the Sun's height.
            let day = smooth(altitude, from: -10, to: 10)
            let glow = exp(-pow(altitude / 9, 2))
            let top = blend(Color(red: 0.02, green: 0.03, blue: 0.12), Color(red: 0.16, green: 0.45, blue: 0.9), day)
            let mid = blend(Color(red: 0.05, green: 0.07, blue: 0.2), Color(red: 0.45, green: 0.72, blue: 0.98), day)
            let low = blend(blend(Color(red: 0.08, green: 0.1, blue: 0.26), Color(red: 0.72, green: 0.88, blue: 1.0), day),
                            Color(red: 1.0, green: 0.55, blue: 0.25), glow * 0.85)
            context.fill(Path(CGRect(origin: .zero, size: size)),
                         with: .linearGradient(Gradient(colors: [top, mid, low]),
                                               startPoint: .zero, endPoint: CGPoint(x: 0, y: horizonY)))

            for star in SkyView.stars {
                let rect = CGRect(x: star.x * size.width, y: star.y * size.height, width: star.size, height: star.size)
                context.fill(Path(ellipseIn: rect), with: .color(.white.opacity(0.85 * (1 - day))))
            }

            // Today's path of the Sun across the sky.
            var arc = Path()
            var started = false
            for i in 0...96 {
                let h = -Double.pi + 2 * Double.pi * Double(i) / 96
                let p = Astronomy.sunPosition(latitude: latitude, declination: declination, hourAngle: h)
                guard p.altitude > -0.02 else { started = false; continue }
                let point = place(azimuth: p.azimuth, altitude: p.altitude * 180 / .pi)
                if started { arc.addLine(to: point) } else { arc.move(to: point); started = true }
            }
            context.stroke(arc, with: .color(.white.opacity(0.45)), style: StrokeStyle(lineWidth: 1.5, lineCap: .round, dash: [2, 5]))

            // The Sun.
            let centre = place(azimuth: sun.azimuth, altitude: altitude)
            if altitude > -8 {
                let halo = 30.0
                context.fill(Path(ellipseIn: CGRect(x: centre.x - halo, y: centre.y - halo, width: halo * 2, height: halo * 2)),
                             with: .radialGradient(Gradient(colors: [Color(red: 1, green: 0.9, blue: 0.5).opacity(0.75), .clear]),
                                                   center: centre, startRadius: 4, endRadius: halo))
                let r = 9.5
                let warm = blend(Color(red: 1, green: 0.55, blue: 0.2), Color(red: 1, green: 0.96, blue: 0.75), smooth(altitude, from: 0, to: 25))
                context.fill(Path(ellipseIn: CGRect(x: centre.x - r, y: centre.y - r, width: r * 2, height: r * 2)), with: .color(warm))
            }

            // Ground with gentle hills.
            var ground = Path()
            ground.move(to: CGPoint(x: 0, y: size.height))
            ground.addLine(to: CGPoint(x: 0, y: horizonY))
            let hills = 48
            for i in 0...hills {
                let x = size.width * Double(i) / Double(hills)
                let wave = sin(Double(i) * 0.55) * 2.2 + sin(Double(i) * 0.21 + 1) * 3.0
                ground.addLine(to: CGPoint(x: x, y: horizonY + wave))
            }
            ground.addLine(to: CGPoint(x: size.width, y: size.height))
            ground.closeSubpath()
            let groundColor = blend(Color(red: 0.03, green: 0.05, blue: 0.1), Color(red: 0.12, green: 0.32, blue: 0.24), day)
            context.fill(ground, with: .color(groundColor))

            for (text, azimuth) in [("EAST", 90.0), ("SOUTH", 180.0), ("WEST", 270.0)] {
                let point = place(azimuth: azimuth * .pi / 180, altitude: 0)
                let label = Text(text).font(.rounded(10.5, .heavy)).foregroundStyle(.white.opacity(0.92))
                context.draw(label, at: CGPoint(x: point.x, y: horizonY + (size.height - horizonY) * 0.58))
            }
        }
        .overlay(alignment: .topLeading) {
            VStack(alignment: .leading, spacing: 0) {
                Text(Astronomy.clockString(hours: hours))
                    .font(.rounded(17, .heavy))
                    .monospacedDigit()
                Text(caption)
                    .font(.rounded(12, .semibold))
                    .opacity(0.9)
            }
            .foregroundStyle(.white)
            .shadow(color: .black.opacity(0.5), radius: 3)
            .padding(.horizontal, 10)
            .padding(.vertical, 7)
        }
        .accessibilityElement()
        .accessibilityLabel("Sky at the pin: \(Astronomy.clockString(hours: hours)), \(caption)")
    }

    private func smooth(_ value: Double, from: Double, to: Double) -> Double {
        let t = max(0, min(1, (value - from) / (to - from)))
        return t * t * (3 - 2 * t)
    }

    private func blend(_ a: Color, _ b: Color, _ t: Double) -> Color {
        let x = a.resolve(in: EnvironmentValues()), y = b.resolve(in: EnvironmentValues())
        let f = Float(max(0, min(1, t)))
        return Color(red: Double(x.red + (y.red - x.red) * f),
                     green: Double(x.green + (y.green - x.green) * f),
                     blue: Double(x.blue + (y.blue - x.blue) * f))
    }
}
