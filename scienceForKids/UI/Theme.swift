import SwiftUI

enum Theme {
    static let space = Color(red: 0.016, green: 0.022, blue: 0.06)
    static let deep = Color(red: 0.05, green: 0.06, blue: 0.16)
    static let gold = Color(red: 1.0, green: 0.76, blue: 0.33)
    static let ember = Color(red: 1.0, green: 0.45, blue: 0.24)
    static let sky = Color(red: 0.42, green: 0.8, blue: 1.0)
    static let violet = Color(red: 0.62, green: 0.5, blue: 1.0)
    static let mint = Color(red: 0.45, green: 0.95, blue: 0.82)
    static let rose = Color(red: 1.0, green: 0.4, blue: 0.55)
    static let secondaryText = Color.white.opacity(0.66)

    static let sunGradient = LinearGradient(colors: [gold, ember], startPoint: .topLeading, endPoint: .bottomTrailing)
}

extension Font {
    static func rounded(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
        .system(size: size, weight: weight, design: .rounded)
    }
}

/// Frosted panel used for everything that floats above the 3D scene.
struct GlassPanel: ViewModifier {
    var cornerRadius: CGFloat = 26
    var padding: CGFloat = 16

    func body(content: Content) -> some View {
        content
            .padding(padding)
            .background {
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .fill(.ultraThinMaterial)
                    .overlay(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous).fill(Theme.deep.opacity(0.45)))
                    .overlay(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous).strokeBorder(.white.opacity(0.13), lineWidth: 1))
            }
            .environment(\.colorScheme, .dark)
    }
}

extension View {
    func glassPanel(cornerRadius: CGFloat = 26, padding: CGFloat = 16) -> some View {
        modifier(GlassPanel(cornerRadius: cornerRadius, padding: padding))
    }
}

/// Round frosted icon button (back, play/pause …). 44pt touch target.
struct CircleButton: View {
    let symbol: String
    var label: String
    var prominent = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(prominent ? Color.black : Color.white)
                .frame(width: 44, height: 44)
                .background {
                    if prominent {
                        Circle().fill(Theme.sunGradient)
                    } else {
                        Circle().fill(.ultraThinMaterial)
                            .overlay(Circle().fill(Theme.deep.opacity(0.4)))
                            .overlay(Circle().strokeBorder(.white.opacity(0.14), lineWidth: 1))
                    }
                }
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

struct PillButtonStyle: ButtonStyle {
    var filled = true

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.rounded(16, .bold))
            .foregroundStyle(filled ? Color.black : Color.white)
            .padding(.horizontal, 20)
            .frame(height: 46)
            .background {
                if filled {
                    Capsule().fill(Theme.sunGradient)
                } else {
                    Capsule().fill(.white.opacity(0.12))
                        .overlay(Capsule().strokeBorder(.white.opacity(0.16), lineWidth: 1))
                }
            }
            .opacity(configuration.isPressed ? 0.75 : 1)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

/// A shaded ball drawn in SwiftUI, used wherever a planet appears outside the 3D scene.
struct PlanetOrb: View {
    let color: Color
    var glow = false

    var body: some View {
        Circle()
            .fill(
                RadialGradient(colors: [color.opacity(1), color.opacity(0.75), color.opacity(0.22)],
                               center: UnitPoint(x: 0.32, y: 0.3), startRadius: 0, endRadius: 30)
            )
            .overlay(
                Circle().fill(
                    RadialGradient(colors: [.white.opacity(0.55), .clear],
                                   center: UnitPoint(x: 0.3, y: 0.26), startRadius: 0, endRadius: 9)
                )
            )
            .shadow(color: glow ? color.opacity(0.8) : .clear, radius: glow ? 8 : 0)
    }
}

/// Deterministic pseudo-random numbers so star fields look the same every launch.
struct SeededGenerator {
    private var state: UInt64
    init(seed: UInt64) { state = seed &* 6364136223846793005 &+ 1442695040888963407 }
    mutating func next() -> Double {
        state = state &* 6364136223846793005 &+ 1442695040888963407
        return Double((state >> 33) & 0xFFFFFF) / Double(0xFFFFFF)
    }
}

/// Deep-space backdrop: soft nebula colour with gently twinkling stars.
struct SpaceBackground: View {
    private struct Star {
        var x, y, size, phase, speed: Double
    }

    private let stars: [Star] = {
        var generator = SeededGenerator(seed: 42)
        return (0..<150).map { _ in
            Star(x: generator.next(), y: generator.next(), size: 0.5 + pow(generator.next(), 3) * 2.2,
                 phase: generator.next() * 6.28, speed: 0.4 + generator.next() * 1.2)
        }
    }()

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            Theme.space
            RadialGradient(colors: [Color(red: 0.2, green: 0.14, blue: 0.45).opacity(0.75), .clear],
                           center: UnitPoint(x: 0.9, y: 0.05), startRadius: 0, endRadius: 460)
            RadialGradient(colors: [Color(red: 0.75, green: 0.32, blue: 0.16).opacity(0.38), .clear],
                           center: UnitPoint(x: 0.05, y: 0.3), startRadius: 0, endRadius: 380)
            RadialGradient(colors: [Color(red: 0.08, green: 0.3, blue: 0.5).opacity(0.5), .clear],
                           center: UnitPoint(x: 0.7, y: 0.95), startRadius: 0, endRadius: 420)
            TimelineView(.animation(minimumInterval: 1.0 / 12.0, paused: reduceMotion)) { timeline in
                Canvas { context, size in
                    let t = timeline.date.timeIntervalSinceReferenceDate
                    for star in stars {
                        let twinkle = 0.55 + 0.45 * sin(t * star.speed + star.phase)
                        let rect = CGRect(x: star.x * size.width, y: star.y * size.height, width: star.size, height: star.size)
                        context.fill(Path(ellipseIn: rect), with: .color(.white.opacity(0.25 + 0.7 * twinkle)))
                    }
                }
            }
        }
        .ignoresSafeArea()
    }
}
