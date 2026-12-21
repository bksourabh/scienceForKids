import RealityKit
import UIKit

/// Our solar system from its birth to its far-off ending: how long a star and its planets last.
@MainActor
final class SolarLifeStage: Stage {
    /// Other kinds of star to put in the Sun's place.
    enum Kind: String, CaseIterable, Identifiable {
        case redDwarf, sunLike, blueGiant
        var id: String { rawValue }

        var radius: Float {
            switch self {
            case .redDwarf: 0.04
            case .sunLike: 0.075
            case .blueGiant: 0.115
            }
        }

        var colour: SIMD3<Float> {
            switch self {
            case .redDwarf: SIMD3(1, 0.4, 0.22)
            case .sunLike: SolarLifeStage.yellow
            case .blueGiant: SIMD3(0.6, 0.75, 1)
            }
        }

        /// The point in the story the planets are shown at. A giant blue star dies while its planets are still forming.
        var moment: Float { self == .blueGiant ? 0.085 : Float(SolarLifeStage.today) }
    }

    /// The part of its life the solar system is in.
    enum Phase: Int {
        case cloud, forming, young, today, warming, dry, swelling, giant, shedding, dwarf
    }

    /// Where "today" is on the timeline.
    nonisolated static let today = 0.33
    /// When Earth has become too hot for oceans.
    nonisolated static let dry = 0.45

    /// 0 = a cloud of gas and dust, 1 = a white dwarf long after the Sun has stopped shining.
    /// Not to scale: the short beginning and ending are stretched out.
    var time: Double = SolarLifeStage.today { didSet { apply() } }
    /// Show this steady star with its planets instead of the timeline.
    var showcase: Kind? { didSet { apply() } }
    var isPlaying = false
    /// Playback runs from `playFrom` to `playUntil`, waits a moment and starts again.
    var playFrom: Double = 0
    var playUntil: Double = 1
    /// How long one run from `playFrom` to `playUntil` takes.
    var playSeconds: Double = 32

    nonisolated private static let ember = SIMD3<Float>(1, 0.45, 0.22)
    nonisolated private static let yellow = SIMD3<Float>(1, 0.82, 0.42)
    nonisolated private static let gold = SIMD3<Float>(1, 0.86, 0.5)
    nonisolated private static let orange = SIMD3<Float>(1, 0.42, 0.2)
    nonisolated private static let white = SIMD3<Float>(0.85, 0.92, 1)

    private typealias Mark = (time: Float, radius: Float, colour: SIMD3<Float>)

    /// The Sun's life as marks; between two marks it blends from one to the next.
    /// Sizes are squeezed to fit: the real red giant will be more than 200 times wider than today's Sun, not three.
    nonisolated private static let marks: [Mark] = [
        (0.02, 0, ember), (0.08, 0.05, ember), (0.12, 0.068, yellow), (0.33, 0.075, yellow), (0.56, 0.09, gold),
        (0.70, 0.215, orange), (0.74, 0.215, orange), (0.80, 0.016, white), (1, 0.012, white),
    ]

    /// The age of the solar system in years at a point on the timeline.
    nonisolated static func age(at time: Double) -> Double {
        let ages: [(time: Double, years: Double)] = [
            (0, 0), (0.12, 0.1e9), (0.33, 4.6e9), (0.45, 5.6e9), (0.56, 10e9), (0.70, 12.2e9), (0.80, 12.4e9), (1, 20e9),
        ]
        guard time > 0 else { return 0 }
        for i in 1..<ages.count where time <= ages[i].time {
            let a = ages[i - 1], b = ages[i]
            return a.years + (b.years - a.years) * (time - a.time) / (b.time - a.time)
        }
        return ages[ages.count - 1].years
    }

    nonisolated static func phase(at time: Double) -> Phase {
        let ends: [Double] = [0.04, 0.12, 0.30, 0.36, 0.45, 0.56, 0.685, 0.745, 0.80]
        return Phase(rawValue: ends.firstIndex { time < $0 } ?? ends.count) ?? .dwarf
    }

    @MainActor private struct Cloud {
        let node = Entity()
        var blobs: [(sprite: ModelEntity, home: SIMD3<Float>, size: Float)] = []
    }

    private struct Planet {
        let arm: Entity
        let nodes: [BodyNode]
        let line: ModelEntity
        let label: Entity
        /// Today's distance from the Sun and the planet's own size.
        let orbit: Float
        let radius: Float
        /// Swallowed by the red giant.
        let doomed: Bool
        /// When it starts to gather from the disc.
        let born: Float
        var angle: Float
        var distance: Float
    }

    private var disc = Cloud()
    private var shell = Cloud()
    private var planets: [Planet] = []
    private var earthIndex = 0
    private let ball: ModelEntity
    private let halo: ModelEntity
    private let spark: ModelEntity
    private var sunLabel: Entity?
    private var dwarfLabel: Entity?

    private var radius: Float = 0
    private var colour = SolarLifeStage.yellow
    /// The point in the story the planets are drawn at; eases to a new place when the star is swapped.
    private var moment = Float(SolarLifeStage.today)
    private var clock: Float = 0
    private var hold: Float = 0

    override init() {
        ball = ModelEntity(mesh: BodyNode.sphere, materials: [SceneAssets.starMaterial(tint: SolarLifeStage.yellow)])
        halo = SceneAssets.glowSprite(size: 1, color: UIColor(SolarLifeStage.yellow), strength: 0.5, falloff: 2)
        spark = SceneAssets.glowSprite(size: 1, color: UIColor(SolarLifeStage.white), strength: 1, falloff: 3, core: 1)
        super.init()
        defaultPose = CameraPose(yaw: 0.55, pitch: 0.5, distance: 2.3)
        distanceRange = 0.3...4.5
        arScale = 0.45
        arLift = 0.35

        var generator = SeededGenerator(seed: 73)
        func random() -> Float { Float(generator.next()) }
        func gauss() -> Float {
            let u = max(random(), 1e-6), v = random()
            return (-2 * log(u)).squareRoot() * cos(2 * .pi * v)
        }
        func onSphere() -> SIMD3<Float> {
            let z = random() * 2 - 1, angle = random() * 2 * .pi
            let flat = (1 - z * z).squareRoot()
            return SIMD3(flat * cos(angle), z, flat * sin(angle))
        }
        func blob(_ group: inout Cloud, at home: SIMD3<Float>, size: Float, colour: SIMD3<Float>,
                  strength: Float, falloff: Float = 1.8) {
            let sprite = SceneAssets.glowSprite(size: size, color: UIColor(colour), strength: strength, falloff: falloff)
            group.node.addChild(sprite)
            group.blobs.append((sprite, home, size))
            billboards.append(sprite)
        }

        // The cloud everything is born from. It starts as a ball and settles into a flat, spinning disc:
        // warm and dusty near the middle, cold and blue far out.
        let warm: [SIMD3<Float>] = [SIMD3(1, 0.62, 0.3), SIMD3(1, 0.48, 0.28), SIMD3(0.95, 0.72, 0.45)]
        let cold: [SIMD3<Float>] = [SIMD3(0.55, 0.6, 1), SIMD3(0.7, 0.55, 0.95), SIMD3(0.45, 0.7, 1)]
        for _ in 0..<64 {
            let x = gauss() * 0.34, y = gauss() * 0.24, z = gauss() * 0.34
            let far = (x * x + z * z).squareRoot() > 0.36
            let colour = (far ? cold : warm)[Int(random() * 2.99)]
            blob(&disc, at: SIMD3(x, y, z), size: 0.24 + 0.26 * random(), colour: colour, strength: 0.17 + 0.12 * random())
        }

        // What the Sun puffs off at the end: a planetary nebula.
        for _ in 0..<44 {
            blob(&shell, at: onSphere() * 0.3, size: 0.27, colour: SIMD3(0.3, 0.95, 0.8), strength: 0.1)
        }
        for _ in 0..<50 {
            blob(&shell, at: onSphere() * 0.46, size: 0.26, colour: SIMD3(1, 0.4, 0.3), strength: 0.075)
        }

        for group in [disc, shell] { root.addChild(group.node) }

        // The Sun: a churning ball, a halo of its own colour, and a spark for the tiny white dwarf.
        root.addChild(ball)
        for sprite in [halo, spark] {
            root.addChild(sprite)
            billboards.append(sprite)
        }

        // The planets, at the same sizes and distances as in the solar system explorer.
        let earth = CelestialBody.earth
        let bareEarth = CelestialBody(
            id: "bareEarth", name: earth.name, kind: earth.kind, tagline: earth.tagline, story: earth.story,
            texture: "2k_mercury", nightTexture: nil, cloudTexture: nil,
            radius: earth.radius, orbitRadius: earth.orbitRadius, periodYears: earth.periodYears,
            spinSeconds: earth.spinSeconds, tiltDegrees: earth.tiltDegrees, atmosphere: .zero, tint: earth.tint, facts: [])
        let phases: [Float] = [0.9, 2.6, 4.1, 5.5, 0.2, 1.7, 3.3, 4.9]
        for (index, body) in CelestialBody.planets.enumerated() {
            var nodes = [BodyNode(body: body)]
            if body.id == "earth" {
                earthIndex = index
                // Earth once its oceans have boiled away: bare rock.
                nodes.append(BodyNode(body: bareEarth))
            }
            let arm = Entity()
            root.addChild(arm)
            for node in nodes {
                arm.addChild(node.root)
                bodies.append(node)
            }
            let offset = body.id == "saturn" ? body.radius * 1.5 : body.radius
            planets.append(Planet(arm: arm, nodes: nodes,
                                  line: addOrbitLine(radius: body.orbitRadius, brightness: 0.36),
                                  label: addLabel(body.name, size: 0.018, at: SIMD3(0, offset + 0.02, 0), to: arm),
                                  orbit: body.orbitRadius, radius: body.radius,
                                  doomed: body.id == "mercury" || body.id == "venus",
                                  born: 0.04 + 0.006 * Float(index), angle: phases[index], distance: body.orbitRadius))
        }

        sunLabel = addLabel("Sun", size: 0.02, color: UIColor(red: 1, green: 0.9, blue: 0.6, alpha: 1), at: SIMD3(0, 0.11, 0))
        dwarfLabel = addLabel("White dwarf", size: 0.02, at: SIMD3(0, 0.07, 0))
        apply()
        place()
    }

    override func update(dt: Float) {
        clock += dt
        ball.orientation = simd_quatf(angle: clock * 0.1, axis: SIMD3(0, 1, 0))
        disc.node.orientation = simd_quatf(angle: clock * 0.12, axis: SIMD3(0, 1, 0))
        shell.node.orientation = simd_quatf(angle: clock * 0.05, axis: SIMD3(0, 1, 0))

        // The planets always circle, quicker the nearer they are to the star.
        for i in planets.indices {
            let speed = 0.8 * pow(0.135 / planets[i].distance, 1.5)
            planets[i].angle = (planets[i].angle + dt * speed).truncatingRemainder(dividingBy: 2 * .pi)
            for node in planets[i].nodes where node.body.spinSeconds != 0 {
                node.spinAngle += dt * 2 * .pi / Float(node.body.spinSeconds)
            }
        }
        planets[earthIndex].nodes[0].cloudAngle += dt * 0.05
        place()

        if let showcase {
            // Swapping one star for another: grow or shrink into the new one, and move the planets to its story.
            let ease = 1 - exp(-dt * 6)
            radius += (showcase.radius - radius) * ease
            colour += (showcase.colour - colour) * ease
            moment += (showcase.moment - moment) * (1 - exp(-dt * 3))
            draw()
            return
        }
        guard isPlaying else { return }
        if time >= playUntil {
            hold += dt
            if hold > 2.5 { hold = 0; time = playFrom }
        } else {
            time = min(playUntil, max(time, playFrom) + Double(dt) * (playUntil - playFrom) / playSeconds)
        }
    }

    private static func ramp(_ value: Float, _ from: Float, _ to: Float) -> Float {
        max(0, min(1, (value - from) / (to - from)))
    }

    private static func smooth(_ t: Float) -> Float { t * t * (3 - 2 * t) }

    private static func look(at time: Float) -> (radius: Float, colour: SIMD3<Float>) {
        guard time > marks[0].time else { return (0, marks[0].colour) }
        for i in 1..<marks.count where time <= marks[i].time {
            let a = marks[i - 1], b = marks[i]
            let s = smooth(ramp(time, a.time, b.time))
            return (a.radius + (b.radius - a.radius) * s, a.colour + (b.colour - a.colour) * s)
        }
        return (marks[marks.count - 1].radius, marks[marks.count - 1].colour)
    }

    private func place(_ group: Cloud, grown: Float, spread: Float, flat: Float = 1) {
        group.node.isEnabled = grown > 0.01
        guard group.node.isEnabled else { return }
        for blob in group.blobs {
            blob.sprite.position = blob.home * SIMD3(spread, spread * flat, spread)
            blob.sprite.scale = SIMD3(repeating: blob.size * grown)
        }
    }

    private func setGlow(_ sprite: ModelEntity, colour: SIMD3<Float>) {
        guard var material = sprite.model?.materials.first as? CustomMaterial else { return }
        material.emissiveColor = .init(color: UIColor(colour))
        sprite.model?.materials = [material]
    }

    private func drawStar() {
        let shown = radius > 0.002
        ball.isEnabled = shown
        halo.isEnabled = shown
        guard shown else { return }
        ball.scale = SIMD3(repeating: radius)
        if var material = ball.model?.materials.first as? CustomMaterial {
            material.custom.value = SceneAssets.starTint(colour)
            ball.model?.materials = [material]
        }
        halo.scale = SIMD3(repeating: radius * 5.5 + 0.08 * min(1, radius / 0.01))
        setGlow(halo, colour: colour)
    }

    /// Put each planet on its orbit at its current angle.
    private func place() {
        for planet in planets {
            planet.arm.position = Stage.orbitPosition(radius: planet.distance, angle: planet.angle)
        }
    }

    private func apply() {
        if showcase == nil {
            moment = Float(time)
            (radius, colour) = SolarLifeStage.look(at: moment)
        }
        draw()
        place()
    }

    private func draw() {
        let ramp = SolarLifeStage.ramp, smooth = SolarLifeStage.smooth
        let t = moment
        let life = showcase == nil
        drawStar()

        // Gravity flattens the cloud into a disc, and the disc is used up as the planets gather.
        place(disc, grown: 1 - ramp(t, 0.05, 0.14), spread: 1, flat: 1 - 0.85 * ramp(t, 0, 0.045))

        // At the end the Sun's outer layers drift away as a glowing shell, which thins out and fades.
        place(shell, grown: life ? ramp(t, 0.74, 0.82) * (1 - ramp(t, 0.9, 1)) : 0, spread: 0.5 + 2.2 * ramp(t, 0.74, 1))

        // The dying Sun loses almost half of its material. Its pull weakens, so the planets that are left drift outwards.
        let widen = 1 + 0.45 * smooth(ramp(t, 0.66, 0.82))
        for i in planets.indices {
            let planet = planets[i]
            var size = smooth(ramp(t, planet.born, 0.12))
            if planet.doomed && life {
                // The red giant grows past the nearest planets and swallows them.
                size *= t >= 0.70 ? 0 : 1 - ramp(radius, planet.orbit - planet.radius, planet.orbit + planet.radius)
            }
            let factor = planet.doomed ? 1 : widen
            planets[i].distance = planet.orbit * factor
            planet.arm.isEnabled = size > 0.02
            planet.arm.scale = SIMD3(repeating: max(size, 0.02))
            planet.line.isEnabled = size > 0.3
            planet.line.scale = SIMD3(repeating: factor)
            planet.label.isEnabled = life && size > 0.7
        }
        let earth = planets[earthIndex]
        earth.nodes[0].root.isEnabled = t < Float(SolarLifeStage.dry)
        earth.nodes[1].root.isEnabled = t >= Float(SolarLifeStage.dry)

        // The white dwarf is tiny, so a spark and a name help to find it.
        spark.isEnabled = life && t > 0.775
        spark.scale = SIMD3(repeating: 0.075 - 0.03 * ramp(t, 0.85, 1))
        sunLabel?.isEnabled = life && t > 0.07 && t < 0.78
        sunLabel?.position = SIMD3(0, radius + 0.035, 0)
        dwarfLabel?.isEnabled = life && t >= 0.80
    }
}
