import SwiftUI

struct HomeView: View {
    @State private var path: [Route] = HomeView.launchPath()

    /// Lets UI tests and screenshots open a screen directly:
    /// `-startRoute explorer|ar|orbit|rotation|seasons` (optionally `-startStep 2`, `-startBody saturn`).
    private static func launchPath() -> [Route] {
        switch UserDefaults.standard.string(forKey: "startRoute") {
        case "explorer": [.explorer(.virtual)]
        case "ar": [.explorer(.ar)]
        case let name?: Lesson(rawValue: name).map { [.lesson($0)] } ?? []
        case nil: []
        }
    }

    var body: some View {
        NavigationStack(path: $path) {
            ZStack {
                SpaceBackground()
                ScrollView {
                    VStack(alignment: .leading, spacing: 26) {
                        header
                        HStack(spacing: 14) {
                            ModeCard(title: "AR Mode", caption: "Put the planets in your room",
                                     symbol: "arkit", colors: [Theme.gold, Theme.ember]) {
                                path.append(.explorer(.ar))
                            }
                            ModeCard(title: "3D Explorer", caption: "Fly around the solar system",
                                     symbol: "rotate.3d", colors: [Theme.sky, Theme.violet]) {
                                path.append(.explorer(.virtual))
                            }
                        }
                        lessons
                        Text("Sizes and distances are squeezed so everything fits. Planet imagery: Solar System Scope, CC BY 4.0.")
                            .font(.rounded(12))
                            .foregroundStyle(.white.opacity(0.45))
                            .frame(maxWidth: .infinity, alignment: .center)
                            .multilineTextAlignment(.center)
                            .padding(.top, 4)
                    }
                    .padding(.horizontal, 20)
                    .padding(.bottom, 28)
                    .frame(maxWidth: 640)
                    .frame(maxWidth: .infinity)
                }
                .scrollIndicators(.hidden)
            }
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: Route.self) { route in
                Group {
                    switch route {
                    case .explorer(let mode): ExplorerView(mode: mode)
                    case .lesson(.orbit): OrbitLessonView()
                    case .lesson(.rotation): RotationLessonView()
                    case .lesson(.seasons): SeasonsLessonView()
                    }
                }
                .toolbar(.hidden, for: .navigationBar)
            }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 0) {
            OrreryArt()
                .frame(height: 230)
                .padding(.horizontal, -20)
                .accessibilityHidden(true)
            Text("Solar Explorer")
                .font(.rounded(38, .heavy))
                .foregroundStyle(.white)
            Text("See the Sun and planets up close, then discover why we have days, nights and seasons.")
                .font(.rounded(16, .medium))
                .foregroundStyle(Theme.secondaryText)
                .padding(.top, 6)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var lessons: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Learn")
                .font(.rounded(24, .bold))
                .foregroundStyle(.white)
            ForEach(Lesson.allCases) { lesson in
                Button {
                    path.append(.lesson(lesson))
                } label: {
                    LessonRow(lesson: lesson)
                }
                .buttonStyle(PressableStyle())
            }
        }
    }
}

private struct PressableStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.spring(duration: 0.25), value: configuration.isPressed)
    }
}

private struct ModeCard: View {
    let title: String
    let caption: String
    let symbol: String
    let colors: [Color]
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 8) {
                Image(systemName: symbol)
                    .font(.system(size: 26, weight: .semibold))
                    .foregroundStyle(.black.opacity(0.8))
                    .frame(width: 52, height: 52)
                    .background(Circle().fill(.white.opacity(0.35)))
                Spacer(minLength: 10)
                Text(title)
                    .font(.rounded(20, .heavy))
                    .foregroundStyle(.black.opacity(0.88))
                Text(caption)
                    .font(.rounded(13, .semibold))
                    .foregroundStyle(.black.opacity(0.62))
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(16)
            .frame(maxWidth: .infinity, minHeight: 168, alignment: .leading)
            .background {
                RoundedRectangle(cornerRadius: 28, style: .continuous)
                    .fill(LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing))
                    .overlay(alignment: .topTrailing) {
                        Circle().fill(.white.opacity(0.18)).frame(width: 130, height: 130).offset(x: 45, y: -50)
                    }
                    .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
                    .shadow(color: colors[1].opacity(0.4), radius: 18, y: 8)
            }
        }
        .buttonStyle(PressableStyle())
    }
}

private struct LessonRow: View {
    let lesson: Lesson

    var body: some View {
        HStack(spacing: 14) {
            ZStack {
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .fill(LinearGradient(colors: lesson.colors, startPoint: .topLeading, endPoint: .bottomTrailing))
                Image(systemName: lesson.symbol)
                    .font(.system(size: 26, weight: .semibold))
                    .foregroundStyle(.white)
            }
            .frame(width: 62, height: 62)

            VStack(alignment: .leading, spacing: 3) {
                Text("TOPIC \(lesson.number)")
                    .font(.rounded(11, .bold))
                    .kerning(0.8)
                    .foregroundStyle(lesson.colors[0])
                Text(lesson.title)
                    .font(.rounded(18, .bold))
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.leading)
                Text(lesson.summary)
                    .font(.rounded(13, .medium))
                    .foregroundStyle(Theme.secondaryText)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
            Image(systemName: "chevron.right")
                .font(.system(size: 14, weight: .bold))
                .foregroundStyle(.white.opacity(0.4))
        }
        .glassPanel(cornerRadius: 24, padding: 14)
    }
}

/// Animated miniature of the solar system for the home screen.
private struct OrreryArt: View {
    private let planets: [(orbit: Double, size: Double, period: Double, color: Color)] = [
        (0.2, 5, 5, Color(white: 0.75)),
        (0.32, 8, 9, Color(red: 0.95, green: 0.78, blue: 0.45)),
        (0.46, 9, 14, Theme.sky),
        (0.6, 7, 22, Color(red: 0.94, green: 0.42, blue: 0.26)),
        (0.8, 17, 44, Color(red: 0.9, green: 0.72, blue: 0.55)),
        (1.0, 14, 80, Color(red: 0.93, green: 0.82, blue: 0.58)),
    ]

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { timeline in
            Canvas { context, size in
                let t = timeline.date.timeIntervalSinceReferenceDate
                let centre = CGPoint(x: size.width / 2, y: size.height * 0.52)
                let maxRadius = size.width * 0.5
                let squash = 0.36

                func point(_ orbit: Double, _ angle: Double) -> CGPoint {
                    CGPoint(x: centre.x + cos(angle) * orbit * maxRadius,
                            y: centre.y + sin(angle) * orbit * maxRadius * squash)
                }

                for planet in planets {
                    let rect = CGRect(x: centre.x - planet.orbit * maxRadius, y: centre.y - planet.orbit * maxRadius * squash,
                                      width: planet.orbit * maxRadius * 2, height: planet.orbit * maxRadius * squash * 2)
                    context.stroke(Path(ellipseIn: rect), with: .color(.white.opacity(0.14)), lineWidth: 1)
                }

                func drawPlanet(_ planet: (orbit: Double, size: Double, period: Double, color: Color), angle: Double) {
                    let p = point(planet.orbit, angle)
                    let depth = 0.8 + 0.2 * sin(angle)
                    let s = planet.size * depth
                    let rect = CGRect(x: p.x - s, y: p.y - s, width: s * 2, height: s * 2)
                    let shading = Gradient(colors: [planet.color, planet.color.opacity(0.85), planet.color.opacity(0.25)])
                    // Lit from the Sun's side.
                    let towardSun = CGPoint(x: p.x + (centre.x - p.x) / max(abs(centre.x - p.x), 1) * s * 0.4, y: p.y - s * 0.2)
                    context.fill(Path(ellipseIn: rect),
                                 with: .radialGradient(shading, center: towardSun, startRadius: 0, endRadius: s * 1.7))
                }

                let angles = planets.enumerated().map { index, planet in
                    t * 2 * .pi / planet.period + Double(index) * 1.9
                }
                // Planets behind the Sun first, then the Sun, then those in front.
                for (index, planet) in planets.enumerated() where sin(angles[index]) < 0 {
                    drawPlanet(planet, angle: angles[index])
                }

                let pulse = 1 + 0.03 * sin(t * 1.4)
                let glowRadius = 78 * pulse
                context.fill(Path(ellipseIn: CGRect(x: centre.x - glowRadius, y: centre.y - glowRadius, width: glowRadius * 2, height: glowRadius * 2)),
                             with: .radialGradient(Gradient(colors: [Theme.gold.opacity(0.75), Theme.ember.opacity(0.28), .clear]),
                                                   center: centre, startRadius: 12, endRadius: glowRadius))
                let sunRadius = 27.0
                context.fill(Path(ellipseIn: CGRect(x: centre.x - sunRadius, y: centre.y - sunRadius, width: sunRadius * 2, height: sunRadius * 2)),
                             with: .radialGradient(Gradient(colors: [Color(red: 1, green: 0.97, blue: 0.8), Theme.gold, Theme.ember]),
                                                   center: CGPoint(x: centre.x - 6, y: centre.y - 7), startRadius: 0, endRadius: sunRadius * 1.25))

                for (index, planet) in planets.enumerated() where sin(angles[index]) >= 0 {
                    drawPlanet(planet, angle: angles[index])
                }
            }
        }
    }
}

#Preview {
    HomeView().preferredColorScheme(.dark)
}
