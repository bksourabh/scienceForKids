import SwiftUI

/// Page for one science topic: its lessons and quiz, plus AR and the 3D explorer where it has them,
/// or the guided meditation and its chapters.
struct TopicView: View {
    let topic: ScienceTopic
    @Binding var path: [Route]
    @Environment(\.dismiss) private var dismiss
    @AppStorage private var bestScore: Int

    init(topic: ScienceTopic, path: Binding<[Route]>) {
        self.topic = topic
        _path = path
        _bestScore = AppStorage(wrappedValue: 0, topic.bestScoreKey)
    }

    var body: some View {
        ZStack(alignment: .topLeading) {
            SpaceBackground()
            ScrollView {
                VStack(alignment: .leading, spacing: 26) {
                    header
                    if topic.hasExplorer {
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
                    }
                    if topic.isMeditation {
                        meditation
                        journey
                    }
                    if !topic.lessons.isEmpty { lessons }
                    if topic.hasQuiz { quiz }
                    Text(topic.footnote)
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

            CircleButton(symbol: "chevron.left", label: "Back to topics") { dismiss() }
                .padding(.leading, 16)
                .padding(.top, 6)
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 0) {
            TopicArt(topic: topic)
                .frame(height: 230)
                .padding(.horizontal, -20)
                .accessibilityHidden(true)
            Text(topic.title)
                .font(.rounded(36, .heavy))
                .foregroundStyle(.white)
            Text(topic.introduction)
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
            ForEach(topic.lessons) { lesson in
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

extension TopicView {
    /// The big card that starts the guided meditation.
    private var meditation: some View {
        Button {
            path.append(.meditation(from: nil))
        } label: {
            HStack(spacing: 14) {
                Image(systemName: "sparkles")
                    .font(.system(size: 28, weight: .semibold))
                    .foregroundStyle(.black.opacity(0.8))
                    .frame(width: 62, height: 62)
                    .background(Circle().fill(.white.opacity(0.35)))
                VStack(alignment: .leading, spacing: 3) {
                    Text(Meditation.title)
                        .font(.rounded(21, .heavy))
                        .foregroundStyle(.black.opacity(0.88))
                    Text("\(Meditation.minutes) · \(Meditation.summary)")
                        .font(.rounded(13.5, .semibold))
                        .foregroundStyle(.black.opacity(0.62))
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 0)
                Image(systemName: "play.fill")
                    .font(.system(size: 16, weight: .bold))
                    .foregroundStyle(.black.opacity(0.7))
            }
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background {
                RoundedRectangle(cornerRadius: 28, style: .continuous)
                    .fill(LinearGradient(colors: [Color(red: 1, green: 0.89, blue: 0.64), Theme.gold, Theme.ember],
                                         startPoint: .topLeading, endPoint: .bottomTrailing))
                    .shadow(color: Theme.ember.opacity(0.4), radius: 18, y: 8)
            }
        }
        .buttonStyle(PressableStyle())
    }

    /// The chapters of the meditation; each one starts the film from there.
    private var journey: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("The journey")
                .font(.rounded(24, .bold))
                .foregroundStyle(.white)
            ForEach(Meditation.chapters) { chapter in
                Button {
                    path.append(.meditation(from: chapter.id))
                } label: {
                    ChapterRow(chapter: chapter)
                }
                .buttonStyle(PressableStyle())
            }
        }
    }

    private var quiz: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Test yourself")
                .font(.rounded(24, .bold))
                .foregroundStyle(.white)
            Button {
                path.append(.quiz(topic))
            } label: {
                HStack(spacing: 14) {
                    Image(systemName: "questionmark")
                        .font(.system(size: 28, weight: .heavy, design: .rounded))
                        .foregroundStyle(.black.opacity(0.8))
                        .frame(width: 62, height: 62)
                        .background(Circle().fill(.white.opacity(0.35)))
                    VStack(alignment: .leading, spacing: 3) {
                        Text(topic.quizTitle)
                            .font(.rounded(21, .heavy))
                            .foregroundStyle(.black.opacity(0.88))
                        Text("\(Quiz.roundLength) quick questions on what you have learned")
                            .font(.rounded(13.5, .semibold))
                            .foregroundStyle(.black.opacity(0.62))
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                        if bestScore > 0 {
                            Label("Best: \(bestScore) out of \(Quiz.roundLength)", systemImage: "trophy.fill")
                                .font(.rounded(12, .bold))
                                .foregroundStyle(.black.opacity(0.75))
                                .padding(.top, 2)
                        }
                    }
                    Spacer(minLength: 0)
                    Image(systemName: "play.fill")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(.black.opacity(0.7))
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background {
                    RoundedRectangle(cornerRadius: 28, style: .continuous)
                        .fill(LinearGradient(colors: topic.quizColors, startPoint: .topLeading, endPoint: .bottomTrailing))
                        .shadow(color: topic.quizColors[1].opacity(0.35), radius: 18, y: 8)
                }
            }
            .buttonStyle(PressableStyle())
        }
    }
}

struct PressableStyle: ButtonStyle {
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

private struct ChapterRow: View {
    let chapter: Meditation.Chapter

    /// The room, space, the white light and the golden red light each have their own colours.
    private var colors: [Color] {
        switch chapter.id {
        case "leave", "earth", "planets", "stars", "return": [Theme.violet, Color(red: 0.29, green: 0.25, blue: 0.69)]
        case "angels": [Color(red: 0.96, green: 0.97, blue: 1), Color(red: 0.68, green: 0.74, blue: 0.96)]
        case "home", "supreme": [Theme.gold, Color(red: 0.89, green: 0.28, blue: 0.16)]
        default: [Theme.sky, Color(red: 0.25, green: 0.4, blue: 0.95)]
        }
    }

    var body: some View {
        HStack(spacing: 14) {
            ZStack {
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .fill(LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing))
                Text("\(chapter.index + 1)")
                    .font(.rounded(24, .heavy))
                    .foregroundStyle(chapter.id == "angels" ? Color(red: 0.16, green: 0.19, blue: 0.41) : .white)
            }
            .frame(width: 62, height: 62)

            VStack(alignment: .leading, spacing: 3) {
                Text(chapter.title)
                    .font(.rounded(18, .bold))
                    .foregroundStyle(.white)
                    .multilineTextAlignment(.leading)
                Text(chapter.summary)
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
                Text("LESSON \(lesson.number)")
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

/// Animated miniature of the solar system for the landing and topic pages.
struct OrreryArt: View {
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

/// Animated spiral galaxy for the landing and topic pages.
struct GalaxyArt: View {
    private struct Star {
        var radius, angle, size: Double
        var tint: Int
    }

    private static let tints: [Color] = [Color(red: 0.72, green: 0.84, blue: 1), .white,
                                         Color(red: 1, green: 0.9, blue: 0.68), Color(red: 1, green: 0.5, blue: 0.7)]

    private let stars: [Star] = {
        var generator = SeededGenerator(seed: 99)
        return (0..<620).map { index in
            let t = pow(generator.next(), 0.8)
            if index % 5 == 0 {
                // Scattered disc stars between the arms.
                return Star(radius: generator.next(), angle: generator.next() * 2 * .pi, size: 0.6 + generator.next() * 0.9, tint: 2)
            }
            let arm = Double(index % 2) * .pi
            let scatter = (generator.next() + generator.next() + generator.next() - 1.5) * 0.42
            let pick = generator.next()
            return Star(radius: 0.08 + 0.92 * t, angle: arm + 4.6 * t.squareRoot() + scatter,
                        size: 0.7 + pow(generator.next(), 3) * 2.2, tint: pick < 0.08 ? 3 : pick < 0.7 ? 0 : 1)
        }
    }()

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { timeline in
            Canvas { context, size in
                let turn = timeline.date.timeIntervalSinceReferenceDate * 0.05
                let centre = CGPoint(x: size.width / 2, y: size.height * 0.52)
                let reach = size.width * 0.47
                let squash = 0.42, lean = -0.22

                func place(_ radius: Double, _ angle: Double) -> CGPoint {
                    let x = cos(angle) * radius * reach, y = sin(angle) * radius * reach * squash
                    return CGPoint(x: centre.x + x * cos(lean) - y * sin(lean), y: centre.y + x * sin(lean) + y * cos(lean))
                }

                let haze = reach * 1.05
                // Squash a round gradient so the haze fades out evenly in every direction.
                var flattened = context
                flattened.translateBy(x: centre.x, y: centre.y)
                flattened.rotate(by: .radians(lean))
                flattened.scaleBy(x: 1, y: 0.55)
                flattened.fill(Path(ellipseIn: CGRect(x: -haze, y: -haze, width: haze * 2, height: haze * 2)),
                               with: .radialGradient(Gradient(colors: [Theme.violet.opacity(0.42), Theme.sky.opacity(0.12), .clear]),
                                                     center: .zero, startRadius: 0, endRadius: haze))
                for star in stars {
                    let p = place(star.radius, star.angle - turn)
                    let fade = 1 - 0.55 * star.radius
                    context.fill(Path(ellipseIn: CGRect(x: p.x - star.size / 2, y: p.y - star.size / 2, width: star.size, height: star.size)),
                                 with: .color(GalaxyArt.tints[star.tint].opacity(fade)))
                }
                let core = reach * 0.3
                context.fill(Path(ellipseIn: CGRect(x: centre.x - core, y: centre.y - core, width: core * 2, height: core * 2)),
                             with: .radialGradient(Gradient(colors: [Color(red: 1, green: 0.96, blue: 0.84), Theme.gold.opacity(0.55), .clear]),
                                                   center: centre, startRadius: 0, endRadius: core))
            }
        }
    }
}

/// The picture that stands for a topic.
struct TopicArt: View {
    let topic: ScienceTopic

    var body: some View {
        switch topic {
        case .solarSystem: OrreryArt()
        case .universe: GalaxyArt()
        case .quantum: AtomArt()
        case .spiritual: MeditationArt()
        }
    }
}

/// Animated atom for the landing and topic pages: electrons circling a nucleus on three crossed rings.
struct AtomArt: View {
    private static let rings: [Double] = [0, .pi / 3, -.pi / 3]
    private static let nucleus: [(x: Double, y: Double, proton: Bool)] = [
        (0, 0, false), (-0.62, -0.42, true), (0.62, -0.42, false), (-0.7, 0.36, false), (0.7, 0.36, true), (0, -0.82, true), (0, 0.78, false),
    ]

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { timeline in
            Canvas { context, size in
                let t = timeline.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 3600)
                let centre = CGPoint(x: size.width / 2, y: size.height * 0.52)
                let reach = size.width * 0.44, squash = 0.34

                func place(_ lean: Double, _ angle: Double) -> CGPoint {
                    let x = cos(angle) * reach, y = sin(angle) * reach * squash
                    return CGPoint(x: centre.x + x * cos(lean) - y * sin(lean), y: centre.y + x * sin(lean) + y * cos(lean))
                }
                func disc(_ point: CGPoint, _ radius: Double) -> Path {
                    Path(ellipseIn: CGRect(x: point.x - radius, y: point.y - radius, width: radius * 2, height: radius * 2))
                }

                // Kept inside the picture, so its edge never shows as a straight line.
                let haze = min(reach * 0.75, centre.y, size.height - centre.y)
                context.fill(disc(centre, haze), with: .radialGradient(Gradient(colors: [Theme.sky.opacity(0.4), Theme.violet.opacity(0.14), .clear]),
                                                                       center: centre, startRadius: 0, endRadius: haze))
                for lean in AtomArt.rings {
                    var ring = context
                    ring.translateBy(x: centre.x, y: centre.y)
                    ring.rotate(by: .radians(lean))
                    ring.stroke(Path(ellipseIn: CGRect(x: -reach, y: -reach * squash, width: reach * 2, height: reach * squash * 2)),
                                with: .color(.white.opacity(0.2)), lineWidth: 1.2)
                }
                var electrons: [(lean: Double, angle: Double)] = []
                for (ring, lean) in AtomArt.rings.enumerated() {
                    for start in [0, Double.pi] {
                        electrons.append((lean, start + Double(ring) * 1.3 + t * (0.9 - Double(ring) * 0.17)))
                    }
                }
                func draw(_ electron: (lean: Double, angle: Double)) {
                    let point = place(electron.lean, electron.angle)
                    context.fill(disc(point, 15), with: .radialGradient(Gradient(colors: [Theme.sky.opacity(0.6), .clear]), center: point, startRadius: 0, endRadius: 15))
                    context.fill(disc(point, 4.5), with: .color(Color(red: 0.85, green: 0.95, blue: 1)))
                }
                // Electrons on the far side of their ring first, then the nucleus, then the near ones.
                for electron in electrons where sin(electron.angle) < 0 { draw(electron) }
                let ball = 11.0
                for part in AtomArt.nucleus {
                    let point = CGPoint(x: centre.x + part.x * ball * 1.25, y: centre.y + part.y * ball * 1.25)
                    let colour = part.proton ? Color(red: 0.95, green: 0.32, blue: 0.3) : Color(red: 0.62, green: 0.66, blue: 0.76)
                    context.fill(disc(point, ball), with: .radialGradient(Gradient(stops: [.init(color: .white, location: 0), .init(color: colour, location: 0.35),
                                                                                           .init(color: colour.opacity(0.55), location: 1)]),
                                                                          center: CGPoint(x: point.x - 3, y: point.y - 4), startRadius: 0, endRadius: ball * 1.3))
                }
                for electron in electrons where sin(electron.angle) >= 0 { draw(electron) }
            }
        }
    }
}
