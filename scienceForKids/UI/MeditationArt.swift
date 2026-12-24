import SwiftUI

/// Picture for the Spiritual Science topic: someone sitting in meditation, and the path of light
/// from their forehead up to the Supreme Soul. The website's copy is `meditationArt` in docs/js/ui/art.js.
struct MeditationArt: View {
    private struct Soul {
        var angle, reach, size, phase: Double
    }

    private static let souls: [Soul] = {
        var generator = SeededGenerator(seed: 108)
        return (0..<46).map { _ in
            Soul(angle: generator.next() * 2 * .pi, reach: 0.25 + 0.75 * generator.next().squareRoot(),
                 size: 0.6 + generator.next() * 1.1, phase: generator.next() * 6.28)
        }
    }()

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { timeline in
            Canvas { context, size in
                let t = timeline.date.timeIntervalSinceReferenceDate
                let unit = min(size.height / 190, size.width / 300)
                let ground = size.height * 0.94

                func disc(_ centre: CGPoint, _ radius: Double, _ shading: GraphicsContext.Shading) {
                    context.fill(Path(ellipseIn: CGRect(x: centre.x - radius, y: centre.y - radius, width: radius * 2, height: radius * 2)), with: shading)
                }
                func star(_ centre: CGPoint, _ radius: Double, _ colour: Color) {
                    disc(centre, radius * 5, .radialGradient(Gradient(colors: [colour.opacity(0.7), colour.opacity(0.2), colour.opacity(0)]),
                                                             center: centre, startRadius: 0, endRadius: radius * 5))
                    for i in 0..<4 {
                        let angle = Double(i) * .pi / 4, reach = radius * (i % 2 == 1 ? 2 : 3.6)
                        var ray = Path()
                        ray.move(to: CGPoint(x: centre.x - cos(angle) * reach, y: centre.y - sin(angle) * reach))
                        ray.addLine(to: CGPoint(x: centre.x + cos(angle) * reach, y: centre.y + sin(angle) * reach))
                        context.stroke(ray, with: .color(.white.opacity(0.85)), style: StrokeStyle(lineWidth: max(1, radius * 0.28), lineCap: .round))
                    }
                    disc(centre, radius, .color(.white))
                }

                // The golden red light of the home of souls, top right, with the Supreme Soul at its heart.
                let home = CGPoint(x: size.width / 2 + min(size.width * 0.3, 190 * unit), y: size.height * 0.2)
                let glow = 150 * unit, squash = min(1, home.y / glow)
                var light = context
                light.translateBy(x: home.x, y: home.y)
                light.scaleBy(x: 1, y: squash)
                let warm = Gradient(stops: [.init(color: Color(red: 1, green: 0.77, blue: 0.36).opacity(0.6), location: 0),
                                            .init(color: Color(red: 1, green: 0.43, blue: 0.18).opacity(0.3), location: 0.35),
                                            .init(color: Color(red: 0.82, green: 0.16, blue: 0.08).opacity(0), location: 1)])
                light.fill(Path(ellipseIn: CGRect(x: -glow, y: -glow, width: glow * 2, height: glow * 2)),
                           with: .radialGradient(warm, center: .zero, startRadius: 0, endRadius: glow))
                for soul in MeditationArt.souls {
                    let twinkle = 0.35 + 0.4 * (0.5 + 0.5 * sin(t * 0.9 + soul.phase))
                    let centre = CGPoint(x: home.x + cos(soul.angle) * soul.reach * 86 * unit,
                                         y: home.y + sin(soul.angle) * soul.reach * 52 * unit + 16 * unit)
                    disc(centre, soul.size * unit, .color(Color(red: 1, green: 0.91, blue: 0.75).opacity(twinkle)))
                }
                star(home, 5.2 * unit * (1 + 0.06 * sin(t * 1.3)), Color(red: 1, green: 0.89, blue: 0.66))

                // The meditator: head, body and crossed legs, in white.
                let scale = 0.92 * unit, figure = size.width / 2 - min(size.width * 0.16, 96 * unit)
                let aura = CGPoint(x: figure, y: ground - 58 * scale)
                disc(aura, 92 * scale, .radialGradient(Gradient(colors: [Color(red: 1, green: 0.94, blue: 0.8).opacity(0.3), .clear]),
                                                       center: aura, startRadius: 0, endRadius: 92 * scale))
                func oval(_ x: Double, _ y: Double, _ rx: Double, _ ry: Double, _ colour: Color) {
                    context.fill(Path(ellipseIn: CGRect(x: figure + (x - rx) * scale, y: ground - (y + ry) * scale,
                                                        width: rx * 2 * scale, height: ry * 2 * scale)), with: .color(colour))
                }
                let white = Color(red: 0.96, green: 0.96, blue: 0.98), shade = Color(red: 0.9, green: 0.91, blue: 0.95)
                let skin = Color(red: 0.79, green: 0.57, blue: 0.45)
                oval(0, 6, 62, 9, Color(red: 0.35, green: 0.33, blue: 0.75).opacity(0.9))   // cushion
                oval(0, 19, 54, 15, Color(red: 0.85, green: 0.86, blue: 0.9))               // crossed legs
                oval(-31, 17, 23, 12, Color(red: 0.93, green: 0.93, blue: 0.96))
                oval(31, 17, 23, 12, Color(red: 0.93, green: 0.93, blue: 0.96))
                oval(0, 58, 27, 37, white)                                                   // body
                oval(0, 86, 35, 12, white)                                                   // shoulders
                oval(-33, 60, 9, 27, shade)                                                  // arms
                oval(33, 60, 9, 27, shade)
                oval(0, 30, 13, 7, skin)                                                     // hands
                oval(0, 100, 7, 8, skin)                                                     // neck
                oval(0, 116, 17, 19, Color(red: 0.83, green: 0.61, blue: 0.48))             // head
                var hair = Path()
                hair.addArc(center: .zero, radius: 1, startAngle: .degrees(180), endAngle: .degrees(360), clockwise: false)
                hair.closeSubpath()
                let hairShape = hair.applying(CGAffineTransform(translationX: figure, y: ground - 121 * scale).scaledBy(x: 18 * scale, y: 17 * scale))
                context.fill(hairShape, with: .color(Color(red: 0.14, green: 0.1, blue: 0.09)))

                // The soul's way up, and a spark of light travelling along it.
                let from = CGPoint(x: figure, y: ground - 119 * scale), bend = CGPoint(x: figure + 30 * unit, y: home.y - 30 * unit)
                func along(_ u: Double) -> CGPoint {
                    CGPoint(x: (1 - u) * (1 - u) * from.x + 2 * u * (1 - u) * bend.x + u * u * home.x,
                            y: (1 - u) * (1 - u) * from.y + 2 * u * (1 - u) * bend.y + u * u * home.y)
                }
                for i in 1..<26 {
                    let fade = 0.16 + 0.34 * (0.5 + 0.5 * sin(Double(i) * 0.9 - t * 2))
                    disc(along(Double(i) / 26), 1.15 * unit, .color(Color(red: 1, green: 0.96, blue: 0.86).opacity(fade)))
                }
                let u = (t / 7).truncatingRemainder(dividingBy: 1)
                star(along(u * u * (3 - 2 * u)), 1.9 * unit, .white)
                star(from, 1.7 * unit, .white)
            }
        }
    }
}
