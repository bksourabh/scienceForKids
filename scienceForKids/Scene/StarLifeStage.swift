import RealityKit
import UIKit

/// One star from birth to death, on two life stories: a star like the Sun and a giant one.
@MainActor
final class StarLifeStage: Stage {
    enum Path: String, CaseIterable, Identifiable {
        case sunLike, massive
        var id: String { rawValue }
    }

    /// Steady stars to compare side by side in colour and size.
    enum Kind: String, CaseIterable, Identifiable {
        case redDwarf, sunLike, blueGiant
        var id: String { rawValue }

        var radius: Float {
            switch self {
            case .redDwarf: 0.045
            case .sunLike: 0.075
            case .blueGiant: 0.15
            }
        }

        var colour: SIMD3<Float> {
            switch self {
            case .redDwarf: SIMD3(1, 0.4, 0.22)
            case .sunLike: StarLifeStage.yellow
            case .blueGiant: StarLifeStage.blue
            }
        }
    }

    /// The part of its life a star is in.
    enum Phase: Int {
        case cloud, protostar, main, giant, ending, remnant
    }

    /// 0 = a cloud of gas, 1 = what is left at the end. Not to scale: short stages are stretched out.
    var time: Double = 0 { didSet { apply() } }
    /// Which life story the timeline follows.
    var path: Path = .sunLike { didSet { apply() } }
    /// Show this steady star instead of the timeline.
    var showcase: Kind? { didSet { apply() } }
    var isPlaying = false
    /// Playback runs to here, waits a moment and starts again from the beginning.
    var playUntil: Double = 1

    nonisolated private static let ember = SIMD3<Float>(1, 0.45, 0.22)
    nonisolated private static let yellow = SIMD3<Float>(1, 0.82, 0.42)
    nonisolated private static let orange = SIMD3<Float>(1, 0.42, 0.2)
    nonisolated private static let white = SIMD3<Float>(0.85, 0.92, 1)
    nonisolated private static let blue = SIMD3<Float>(0.6, 0.75, 1)
    nonisolated private static let red = SIMD3<Float>(1, 0.33, 0.16)

    private typealias Mark = (time: Float, radius: Float, colour: SIMD3<Float>)

    /// Each life as marks; between two marks the star blends from one to the next.
    /// Sizes are squeezed to fit: a real red giant is a hundred times wider than the Sun, not four.
    private static func marks(for path: Path) -> [Mark] {
        switch path {
        case .sunLike:
            [(0.10, 0, ember), (0.20, 0.05, ember), (0.28, 0.075, yellow), (0.55, 0.08, yellow),
             (0.72, 0.30, orange), (0.78, 0.30, orange), (0.88, 0.02, white), (1, 0.016, white)]
        case .massive:
            [(0.10, 0, ember), (0.18, 0.07, ember), (0.26, 0.13, blue), (0.50, 0.14, blue),
             (0.68, 0.44, red), (0.745, 0.44, red), (0.758, 0.011, white), (1, 0.011, white)]
        }
    }

    static func phase(of path: Path, at time: Double) -> Phase {
        let ends: [Double] = path == .sunLike ? [0.12, 0.26, 0.58, 0.80, 0.92] : [0.11, 0.24, 0.52, 0.745, 0.86]
        return Phase(rawValue: ends.firstIndex { time < $0 } ?? ends.count) ?? .remnant
    }

    @MainActor private struct Cloud {
        let node = Entity()
        var blobs: [(sprite: ModelEntity, home: SIMD3<Float>, size: Float)] = []
    }

    private var cloud = Cloud()
    private var shell = Cloud()
    private var wreck = Cloud()
    private let ball: ModelEntity
    private let halo: ModelEntity
    private let spark: ModelEntity
    private let flash: ModelEntity
    private var dwarfLabel: Entity?
    private var neutronLabel: Entity?

    private var radius: Float = 0
    private var colour = StarLifeStage.yellow
    private var sparkSize: Float = 0
    private var clock: Float = 0
    private var hold: Float = 0

    override init() {
        ball = ModelEntity(mesh: BodyNode.sphere, materials: [SceneAssets.starMaterial(tint: StarLifeStage.yellow)])
        halo = SceneAssets.glowSprite(size: 1, color: UIColor(StarLifeStage.yellow), strength: 0.5, falloff: 2)
        spark = SceneAssets.glowSprite(size: 1, color: UIColor(StarLifeStage.white), strength: 1, falloff: 3, core: 1)
        flash = SceneAssets.glowSprite(size: 1, color: UIColor(SIMD3(1, 0.93, 0.8)), strength: 1, falloff: 2.2, core: 1.6)
        super.init()
        defaultPose = CameraPose(yaw: 0.3, pitch: 0.2, distance: 2.3)
        distanceRange = 0.4...4.5
        arScale = 0.5
        arLift = 0.5

        var generator = SeededGenerator(seed: 41)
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

        // The cloud the star is born from: pink hydrogen and blue dust, as in the star nursery.
        let gasColours: [SIMD3<Float>] = [SIMD3(1, 0.32, 0.52), SIMD3(0.88, 0.28, 0.72), SIMD3(1, 0.45, 0.4),
                                          SIMD3(0.4, 0.55, 1), SIMD3(0.6, 0.45, 1)]
        for _ in 0..<36 {
            let x = gauss(), y = gauss(), z = gauss()
            let colour = gasColours[Int(random() * 4.99)]
            let size = 0.26 + 0.3 * random()
            blob(&cloud, at: SIMD3(x * 0.26, y * 0.19, z * 0.2), size: size, colour: colour, strength: 0.2 + 0.14 * random())
        }

        // What a Sun-like star puffs off at the end: a planetary nebula.
        for _ in 0..<44 {
            blob(&shell, at: onSphere() * 0.3, size: 0.27, colour: SIMD3(0.3, 0.95, 0.8), strength: 0.1)
        }
        for _ in 0..<50 {
            blob(&shell, at: onSphere() * 0.46, size: 0.26, colour: SIMD3(1, 0.4, 0.3), strength: 0.075)
        }
        blob(&shell, at: .zero, size: 0.4, colour: SIMD3(0.4, 0.6, 1), strength: 0.3)

        // What a giant star leaves when it explodes: a ragged, spreading supernova remnant.
        let threadColours: [SIMD3<Float>] = [SIMD3(1, 0.55, 0.25), SIMD3(1, 0.78, 0.4), SIMD3(0.35, 0.8, 0.9), SIMD3(1, 0.4, 0.35)]
        for _ in 0..<84 {
            let direction = onSphere()
            let reach = 0.52 * (0.82 + 0.3 * random())
            let size = 0.15 + 0.13 * random()
            blob(&wreck, at: direction * reach * SIMD3(1.15, 0.85, 1), size: size,
                 colour: threadColours[Int(random() * 3.99)], strength: 0.17, falloff: 1.6)
        }
        blob(&wreck, at: .zero, size: 0.9, colour: SIMD3(0.35, 0.5, 0.95), strength: 0.26, falloff: 1.4)

        for group in [cloud, shell, wreck] { root.addChild(group.node) }

        // The star itself: a churning ball, a halo of its own colour, and a spark for the tiny leftovers.
        root.addChild(ball)
        for sprite in [halo, spark, flash] {
            root.addChild(sprite)
            billboards.append(sprite)
        }

        dwarfLabel = addLabel("White dwarf", size: 0.024, at: SIMD3(0, 0.075, 0))
        neutronLabel = addLabel("Neutron star", size: 0.024, at: SIMD3(0, 0.075, 0))
        apply()
    }

    override func update(dt: Float) {
        clock += dt
        ball.orientation = simd_quatf(angle: clock * 0.1, axis: SIMD3(0, 1, 0))
        let turn = simd_quatf(angle: clock * 0.05, axis: SIMD3(0, 1, 0))
        for group in [cloud, shell, wreck] { group.node.orientation = turn }
        // A neutron star spins many times a second and flickers like a lighthouse.
        let pulse: Float = path == .massive ? 1 + 0.3 * sin(clock * 14) : 1
        spark.scale = SIMD3(repeating: sparkSize * pulse)

        if let showcase {
            // Swapping one star for another: grow or shrink into the new one.
            let ease = 1 - exp(-dt * 6)
            radius += (showcase.radius - radius) * ease
            colour += (showcase.colour - colour) * ease
            drawStar()
            return
        }
        guard isPlaying else { return }
        if time >= playUntil {
            hold += dt
            if hold > 2.5 { hold = 0; time = 0 }
        } else {
            time = min(playUntil, time + Double(dt) * 0.05)
        }
    }

    private static func ramp(_ value: Float, _ from: Float, _ to: Float) -> Float {
        max(0, min(1, (value - from) / (to - from)))
    }

    private static func look(of path: Path, at time: Float) -> (radius: Float, colour: SIMD3<Float>) {
        let marks = marks(for: path)
        guard time > marks[0].time else { return (0, marks[0].colour) }
        for i in 1..<marks.count where time <= marks[i].time {
            let a = marks[i - 1], b = marks[i]
            let t = ramp(time, a.time, b.time)
            let s = t * t * (3 - 2 * t)
            return (a.radius + (b.radius - a.radius) * s, a.colour + (b.colour - a.colour) * s)
        }
        return (marks[marks.count - 1].radius, marks[marks.count - 1].colour)
    }

    private func place(_ group: Cloud, grown: Float, spread: Float) {
        group.node.isEnabled = grown > 0.01
        guard group.node.isEnabled else { return }
        for blob in group.blobs {
            blob.sprite.position = blob.home * spread
            blob.sprite.scale = SIMD3(repeating: blob.size * grown)
        }
    }

    private func setGlow(_ sprite: ModelEntity, strength: Float? = nil, colour: SIMD3<Float>? = nil) {
        guard var material = sprite.model?.materials.first as? CustomMaterial else { return }
        if let strength { material.custom.value.x = strength }
        if let colour { material.emissiveColor = .init(color: UIColor(colour)) }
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

    private func apply() {
        let t = Float(time)
        let life = showcase == nil
        if life { (radius, colour) = StarLifeStage.look(of: path, at: t) }
        drawStar()

        // Gravity gathers the cloud: it falls inwards and is used up as the star switches on.
        place(cloud, grown: life ? 1 - StarLifeStage.ramp(t, 0.08, 0.26) : 0, spread: 1 - 0.88 * StarLifeStage.ramp(t, 0, 0.24))

        // A Sun-like star's outer layers drift away as a glowing shell.
        let drift = StarLifeStage.ramp(t, 0.78, 1)
        place(shell, grown: life && path == .sunLike ? StarLifeStage.ramp(t, 0.78, 0.9) * (0.6 + 0.4 * drift) : 0,
              spread: 0.3 + 0.7 * drift)

        // A giant star blows apart: a flash, then wreckage racing outwards.
        let blast = StarLifeStage.ramp(t, 0.755, 1).squareRoot()
        let exploding = life && path == .massive
        place(wreck, grown: exploding ? StarLifeStage.ramp(t, 0.755, 0.8) * (0.55 + 0.45 * blast) : 0, spread: 0.12 + 0.88 * blast)
        let brightness = exploding ? StarLifeStage.ramp(t, 0.745, 0.76) * (1 - StarLifeStage.ramp(t, 0.77, 0.85)) : 0
        flash.isEnabled = brightness > 0.004
        if flash.isEnabled {
            setGlow(flash, strength: brightness)
            flash.scale = SIMD3(repeating: 0.6 + 14 * max(0, t - 0.745))
        }

        // What is left is tiny, so a spark and a name help to find it.
        spark.isEnabled = life && t > (path == .sunLike ? 0.86 : 0.757)
        sparkSize = path == .sunLike ? 0.075 : 0.06
        spark.scale = SIMD3(repeating: sparkSize)
        let named = life && StarLifeStage.phase(of: path, at: time) == .remnant
        dwarfLabel?.isEnabled = named && path == .sunLike
        neutronLabel?.isEnabled = named && path == .massive
    }
}
