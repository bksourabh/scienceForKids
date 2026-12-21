import RealityKit
import UIKit

/// Glowing clouds of gas: a star nursery, a dying star's shell and the wreck of an exploded star.
@MainActor
final class NebulaStage: Stage {
    enum Kind: String, CaseIterable, Identifiable {
        case nursery, planetary, remnant
        var id: String { rawValue }
    }

    var kind: Kind = .nursery { didSet { applyKind() } }

    private var clouds: [Kind: Entity] = [:]
    private var time: Float = 0

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0.3, pitch: 0.25, distance: 2.7)
        distanceRange = 0.5...4.0
        arScale = 0.55
        arLift = 0.5

        var generator = SeededGenerator(seed: 77)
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
        func blob(_ parent: Entity, at position: SIMD3<Float>, size: Float, colour: SIMD3<Float>,
                  strength: Float, falloff: Float = 1.8, core: Float = 0) {
            let sprite = SceneAssets.glowSprite(size: size, color: UIColor(colour), strength: strength, falloff: falloff, core: core)
            sprite.position = position
            parent.addChild(sprite)
            billboards.append(sprite)
        }
        func stars(_ parent: Entity, count: Int, spread: SIMD3<Float>, colour: SIMD3<Float>) {
            let points = (0..<count).map { _ in
                (position: SIMD3(gauss(), gauss(), gauss()) * spread, size: Float(0.0022) + 0.004 * pow(random(), 3))
            }
            var material = UnlitMaterial(color: UIColor(colour))
            material.faceCulling = .none
            parent.addChild(ModelEntity(mesh: SceneAssets.starCloud(points), materials: [material]))
        }

        // Star nursery: lumpy pink hydrogen with blue dust and newborn stars inside.
        let nursery = Entity()
        let gasColours: [SIMD3<Float>] = [SIMD3(1, 0.32, 0.52), SIMD3(0.88, 0.28, 0.72), SIMD3(1, 0.45, 0.4),
                                          SIMD3(0.4, 0.55, 1), SIMD3(0.6, 0.45, 1)]
        let clumps: [SIMD3<Float>] = [SIMD3(-0.42, 0.05, 0), SIMD3(-0.18, 0.2, 0.08), SIMD3(0.05, 0.02, -0.06),
                                      SIMD3(0.3, 0.16, 0.05), SIMD3(0.42, -0.14, 0), SIMD3(-0.08, -0.22, 0.04)]
        for (index, clump) in clumps.enumerated() {
            for _ in 0..<9 {
                let p = clump + SIMD3(gauss(), gauss(), gauss() * 0.7) * 0.12
                let colour = gasColours[(index + Int(random() * 2.99)) % gasColours.count]
                blob(nursery, at: p, size: 0.26 + 0.32 * random(), colour: colour, strength: 0.2 + 0.14 * random())
            }
        }
        for _ in 0..<7 {
            let p = clumps[Int(random() * 5.99)] + SIMD3(gauss(), gauss(), gauss()) * 0.07
            blob(nursery, at: p, size: 0.05 + 0.04 * random(), colour: SIMD3(0.8, 0.88, 1), strength: 1, falloff: 3, core: 1)
        }
        stars(nursery, count: 170, spread: SIMD3(0.4, 0.22, 0.2), colour: SIMD3(0.82, 0.9, 1))
        clouds[.nursery] = nursery

        // Planetary nebula: shells of gas puffed off by a dying Sun-like star.
        let planetary = Entity()
        for _ in 0..<80 {
            blob(planetary, at: onSphere() * 0.26, size: 0.27, colour: SIMD3(0.3, 0.95, 0.8), strength: 0.1)
        }
        for _ in 0..<90 {
            blob(planetary, at: onSphere() * 0.4, size: 0.26, colour: SIMD3(1, 0.4, 0.3), strength: 0.075)
        }
        blob(planetary, at: .zero, size: 0.34, colour: SIMD3(0.4, 0.6, 1), strength: 0.3)
        blob(planetary, at: .zero, size: 0.07, colour: SIMD3(0.85, 0.92, 1), strength: 1, falloff: 3, core: 1)
        stars(planetary, count: 60, spread: SIMD3(0.5, 0.4, 0.4), colour: SIMD3(1, 1, 1))
        clouds[.planetary] = planetary

        // Supernova remnant: a ragged, expanding shell of threads.
        let remnant = Entity()
        let threadColours: [SIMD3<Float>] = [SIMD3(1, 0.55, 0.25), SIMD3(1, 0.78, 0.4), SIMD3(0.35, 0.8, 0.9), SIMD3(1, 0.4, 0.35)]
        for _ in 0..<120 {
            let direction = onSphere()
            let reach = 0.4 * (0.82 + 0.3 * random())
            blob(remnant, at: direction * reach * SIMD3(1.15, 0.85, 1), size: 0.15 + 0.13 * random(),
                 colour: threadColours[Int(random() * 3.99)], strength: 0.17, falloff: 1.6)
        }
        blob(remnant, at: .zero, size: 0.75, colour: SIMD3(0.35, 0.5, 0.95), strength: 0.26, falloff: 1.4)
        blob(remnant, at: .zero, size: 0.05, colour: SIMD3(0.8, 0.9, 1), strength: 1, falloff: 3, core: 1)
        stars(remnant, count: 60, spread: SIMD3(0.5, 0.4, 0.4), colour: SIMD3(1, 1, 1))
        clouds[.remnant] = remnant

        for cloud in clouds.values { root.addChild(cloud) }
        applyKind()
    }

    override func update(dt: Float) {
        time += dt
        clouds[kind]?.orientation = simd_quatf(angle: time * 0.05, axis: SIMD3(0, 1, 0))
        if kind == .remnant { clouds[.remnant]?.scale = SIMD3(repeating: 1 + 0.035 * sin(time * 0.6)) }
    }

    private func applyKind() {
        for (key, cloud) in clouds { cloud.isEnabled = key == kind }
    }
}

/// A black hole with its glowing disc, and a star you can move closer to it.
@MainActor
final class BlackHoleStage: Stage {
    /// Distance of the orbiting star, in black-hole radii.
    var starDistance: Float = 5 { didSet { star.isEnabled = showStar && starDistance >= 1 } }
    var showStar = false { didSet { star.isEnabled = showStar && starDistance >= 1; trackRing.isEnabled = showStar } }
    var showJets = false { didSet { jets.isEnabled = showJets } }

    /// Speed of a circular orbit at the star's distance, as a fraction of light speed.
    var starSpeed: Float { (1 / (2 * max(starDistance, 1))).squareRoot() }

    private let horizon: Float = 0.075
    private let star = Entity()
    private let starBody: ModelEntity
    private let trackRing = Entity()
    private let jets = Entity()
    private let orbitTilt = simd_quatf(angle: 0.35, axis: SIMD3(0, 0, 1))
    private var starAngle: Float = 0
    private var gas: [(dot: ModelEntity, radius: Float, angle: Float, height: Float)] = []

    override init() {
        starBody = ModelEntity(mesh: .generateSphere(radius: 0.014), materials: [SceneAssets.glow(UIColor(SIMD3(1, 0.95, 0.75)))])
        super.init()
        defaultPose = CameraPose(yaw: 0.5, pitch: 0.36, distance: 1.5)
        distanceRange = 0.35...4.0
        arScale = 0.6
        arLift = 0.45
        let r = horizon

        // Nothing comes back from inside this sphere, so it is simply black.
        root.addChild(ModelEntity(mesh: .generateSphere(radius: r), materials: [UnlitMaterial(color: .black)]))

        // Hot gas spiralling in: white-hot near the hole, cooler and redder further out.
        let bands: [(SIMD3<Float>, CGFloat)] = [(SIMD3(1, 0.96, 0.82), 1), (SIMD3(1, 0.8, 0.45), 1), (SIMD3(1, 0.6, 0.25), 0.95),
                                                (SIMD3(0.9, 0.38, 0.14), 0.8), (SIMD3(0.62, 0.2, 0.08), 0.55)]
        let edges: [Float] = [1.55, 1.95, 2.5, 3.15, 3.8, 4.4]
        for (index, band) in bands.enumerated() {
            var material = SceneAssets.glow(UIColor(band.0), alpha: band.1)
            material.faceCulling = .none
            root.addChild(ModelEntity(mesh: SceneAssets.annulus(inner: r * edges[index], outer: r * edges[index + 1], segments: 96),
                                      materials: [material]))
        }

        // Light bent right around the hole: we see the far side of the disc as a ring.
        let lens = Entity()
        let upright = simd_quatf(angle: .pi / 2, axis: SIMD3(1, 0, 0))
        for (inner, outer, colour, alpha) in [(Float(1.03), Float(1.13), SIMD3<Float>(1, 0.93, 0.75), CGFloat(1)),
                                               (1.13, 1.5, SIMD3(1, 0.62, 0.26), 0.6)] {
            var material = SceneAssets.glow(UIColor(colour), alpha: alpha)
            material.faceCulling = .none
            let ring = ModelEntity(mesh: SceneAssets.annulus(inner: r * inner, outer: r * outer, segments: 96), materials: [material])
            ring.orientation = upright
            lens.addChild(ring)
        }
        root.addChild(lens)
        billboards.append(lens)

        let haze = SceneAssets.glowSprite(size: r * 13, color: UIColor(SIMD3(1, 0.5, 0.2)), strength: 0.22, falloff: 1.8)
        root.addChild(haze)
        billboards.append(haze)

        var generator = SeededGenerator(seed: 9)
        let dotMesh = MeshResource.generateSphere(radius: 0.0035)
        for _ in 0..<70 {
            let t = Float(generator.next())
            let radius = r * (1.6 + 2.7 * t)
            let colour = SIMD3<Float>(1, 0.95 - 0.5 * t, 0.8 - 0.7 * t)
            let dot = ModelEntity(mesh: dotMesh, materials: [SceneAssets.glow(UIColor(colour))])
            root.addChild(dot)
            gas.append((dot, radius, Float(generator.next()) * 2 * .pi, 0.004 + 0.004 * Float(generator.next())))
        }

        let jetColour = UIColor(SIMD3(0.55, 0.72, 1))
        for sign in [Float(1), -1] {
            let jet = ModelEntity(mesh: .generateCone(height: 0.4, radius: 0.02), materials: [SceneAssets.glow(jetColour, alpha: 0.55)])
            // The cone's point sits at the hole and it widens outwards.
            jet.orientation = simd_quatf(angle: sign > 0 ? .pi : 0, axis: SIMD3(1, 0, 0))
            jet.position = SIMD3(0, sign * (0.2 + r * 0.9), 0)
            jets.addChild(jet)
        }
        addLabel("Jet", size: 0.026, color: jetColour, at: SIMD3(0.08, 0.36, 0), to: jets)
        root.addChild(jets)
        jets.isEnabled = false

        let halo = SceneAssets.glowSprite(size: 0.1, color: UIColor(SIMD3(1, 0.9, 0.6)), strength: 0.8, falloff: 2.2, core: 0.4)
        billboards.append(halo)
        star.addChild(starBody)
        star.addChild(halo)
        root.addChild(star)
        root.addChild(trackRing)
        star.isEnabled = false
        trackRing.isEnabled = false
        trackRing.orientation = orbitTilt
        trackRing.addChild(ModelEntity(mesh: SceneAssets.tube(radius: 1, thickness: 0.004),
                                       materials: [SceneAssets.glow(UIColor(white: 0.55, alpha: 1))]))
    }

    override func update(dt: Float) {
        for i in gas.indices {
            gas[i].angle += dt * 1.5 * pow(horizon * 1.6 / gas[i].radius, 1.5)
            let g = gas[i]
            g.dot.position = SIMD3(g.radius * cos(g.angle), g.height, -g.radius * sin(g.angle))
        }

        guard showStar, starDistance >= 1 else { return }
        let d = starDistance
        starAngle += dt * 1.0 * pow(3 / d, 1.5)
        let radial = SIMD3(cos(starAngle), 0, -sin(starAngle))
        star.position = orbitTilt.act(radial * d * horizon)
        trackRing.scale = SIMD3(repeating: d * horizon)
        // Close in, gravity pulls harder on the near side and stretches the star out.
        let stretch = 1 + 2.2 * max(0, min(1, (3 - d) / 2))
        starBody.orientation = orbitTilt * simd_quatf(from: SIMD3(1, 0, 0), to: radial)
        starBody.scale = SIMD3(stretch, 1 / stretch.squareRoot(), 1 / stretch.squareRoot())
    }
}

/// The history of the universe from the Big Bang to today, as an expanding cloud of galaxies.
@MainActor
final class BigBangStage: Stage {
    /// 0 = the Big Bang, 1 = today. Not to scale: early moments are stretched out so they can be seen.
    var time: Double = 0 { didSet { apply() } }
    var isPlaying = false

    private var galaxies: [(entity: ModelEntity, home: SIMD3<Float>, appears: Float, size: SIMD3<Float>)] = []
    private let flash: ModelEntity
    private let fire: ModelEntity
    private let afterglow: ModelEntity
    private var hold: Float = 0

    override init() {
        flash = SceneAssets.glowSprite(size: 1, color: .white, strength: 1, falloff: 2.5, core: 1)
        fire = SceneAssets.glowSprite(size: 1, color: UIColor(SIMD3(1, 0.6, 0.22)), strength: 1, falloff: 1.6, core: 0.5)
        afterglow = SceneAssets.glowSprite(size: 1, color: UIColor(SIMD3(0.75, 0.2, 0.2)), strength: 0.3, falloff: 1.2)
        super.init()
        defaultPose = CameraPose(yaw: 0.3, pitch: 0.3, distance: 2.4)
        distanceRange = 0.5...4.5
        arScale = 0.5
        arLift = 0.5

        for sprite in [afterglow, fire, flash] {
            root.addChild(sprite)
            billboards.append(sprite)
        }

        var generator = SeededGenerator(seed: 138)
        for _ in 0..<230 {
            let z = Float(generator.next()) * 2 - 1
            let angle = Float(generator.next()) * 2 * .pi
            let flat = (1 - z * z).squareRoot()
            let reach = 0.85 * pow(Float(generator.next()), 1.0 / 3.0)
            let galaxy = SceneAssets.miniGalaxy(size: 0.008 + 0.01 * Float(generator.next()), generator: &generator)
            root.addChild(galaxy)
            galaxies.append((galaxy, SIMD3(flat * cos(angle), z, flat * sin(angle)) * reach,
                             0.4 + 0.2 * Float(generator.next()), galaxy.scale))
        }
        apply()
    }

    override func update(dt: Float) {
        guard isPlaying else { return }
        if time >= 1 {
            hold += dt
            if hold > 2.5 { hold = 0; time = 0 }
        } else {
            time = min(1, time + Double(dt) * 0.055)
        }
    }

    /// How old the universe is at a point on the slider, in years.
    static func age(at time: Double) -> Double {
        let marks: [(Double, Double)] = [(0, 1), (0.2, 380_000), (0.4, 200e6), (0.6, 1e9), (0.8, 9.2e9), (1, 13.8e9)]
        guard time > 0.004 else { return 0 }
        for i in 1..<marks.count where time <= marks[i].0 {
            let t = (time - marks[i - 1].0) / (marks[i].0 - marks[i - 1].0)
            return exp(log(marks[i - 1].1) + (log(marks[i].1) - log(marks[i - 1].1)) * t)
        }
        return 13.8e9
    }

    private static func ramp(_ value: Float, _ from: Float, _ to: Float) -> Float {
        max(0, min(1, (value - from) / (to - from)))
    }

    private func setStrength(_ sprite: ModelEntity, _ strength: Float) {
        sprite.isEnabled = strength > 0.004
        guard sprite.isEnabled, var material = sprite.model?.materials.first as? CustomMaterial else { return }
        material.custom.value.x = strength
        sprite.model?.materials = [material]
    }

    private func apply() {
        let t = Float(time)
        let size = 0.1 + 0.9 * t

        // A blinding speck, then a glowing fog that thins out as space stretches and cools.
        flash.scale = SIMD3(repeating: 0.12 + 1.6 * t)
        setStrength(flash, 1 - BigBangStage.ramp(t, 0.02, 0.16))
        fire.scale = SIMD3(repeating: 0.1 + 4.2 * t)
        setStrength(fire, BigBangStage.ramp(t, 0, 0.03) * (1 - BigBangStage.ramp(t, 0.14, 0.3)))
        afterglow.scale = SIMD3(repeating: 0.3 + 3.2 * t)
        setStrength(afterglow, 0.3 * BigBangStage.ramp(t, 0.16, 0.26) * (1 - BigBangStage.ramp(t, 0.36, 0.52)))

        for galaxy in galaxies {
            let grown = BigBangStage.ramp(t, galaxy.appears, galaxy.appears + 0.16)
            galaxy.entity.isEnabled = grown > 0
            guard grown > 0 else { continue }
            galaxy.entity.position = galaxy.home * size
            // Each one starts as a single point of starlight and grows into a galaxy.
            let point = SIMD3<Float>(repeating: galaxy.size.x * 0.3)
            galaxy.entity.scale = point + (galaxy.size - point) * grown
        }
    }
}
