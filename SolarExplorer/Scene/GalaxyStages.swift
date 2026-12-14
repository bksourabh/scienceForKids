import RealityKit
import UIKit

/// One galaxy at a time, in each of the main shapes, with an optional sky full of distant ones.
@MainActor
final class GalaxyStage: Stage {
    var kind: GalaxyNode.Kind = .spiral { didSet { applyKind() } }
    var showField = false { didSet { field.isEnabled = showField } }

    private var galaxies: [GalaxyNode] = []
    private let field = Entity()

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0.4, pitch: 0.62, distance: 2.0)
        distanceRange = 0.5...3.2
        arScale = 0.5
        arLift = 0.35

        for (index, kind) in GalaxyNode.Kind.allCases.enumerated() {
            let galaxy = GalaxyNode(kind: kind, radius: kind == .irregular ? 0.5 : 0.6, seed: UInt64(11 + index))
            root.addChild(galaxy.root)
            billboards += galaxy.billboards
            galaxies.append(galaxy)
        }

        var generator = SeededGenerator(seed: 5)
        for _ in 0..<800 {
            let z = Float(generator.next()) * 2 - 1
            let angle = Float(generator.next()) * 2 * .pi
            let distance = 4.6 + 4.4 * Float(generator.next())
            let flat = (1 - z * z).squareRoot()
            let galaxy = SceneAssets.miniGalaxy(size: 0.02 + 0.035 * Float(generator.next()), generator: &generator)
            galaxy.position = SIMD3(flat * cos(angle), z, flat * sin(angle)) * distance
            field.addChild(galaxy)
        }
        root.addChild(field)
        field.isEnabled = false
        applyKind()
    }

    override func update(dt: Float) {
        for galaxy in galaxies where galaxy.root.isEnabled {
            galaxy.spin.orientation = simd_quatf(angle: dt * 0.05, axis: SIMD3(0, 1, 0)) * galaxy.spin.orientation
        }
    }

    private func applyKind() {
        for galaxy in galaxies { galaxy.root.isEnabled = galaxy.kind == kind }
    }
}

/// Our own galaxy, with the Sun's place in it marked.
@MainActor
final class MilkyWayStage: Stage {
    var showSun = false { didSet { sunMarker.isEnabled = showSun } }
    var showOrbit = false { didSet { orbit.isEnabled = showOrbit } }
    var showCentre = false { didSet { centre.isEnabled = showCentre } }

    let galaxy: GalaxyNode
    private let sunMarker = Entity()
    private let orbit = Entity()
    private let centre = Entity()

    override init() {
        galaxy = GalaxyNode(kind: .barred, radius: 0.65, stars: 7000, seed: 3)
        super.init()
        defaultPose = CameraPose(yaw: 0.4, pitch: 0.7, distance: 2.1)
        distanceRange = 0.3...4.5
        arScale = 0.5
        arLift = 0.35

        root.addChild(galaxy.root)
        billboards += galaxy.billboards

        // The Sun is about 26,000 light-years out, in a galaxy roughly 100,000 across.
        let distance = galaxy.radius * 0.52
        let gold = UIColor(SIMD3(1, 0.85, 0.35))
        let dot = ModelEntity(mesh: .generateSphere(radius: 0.011), materials: [SceneAssets.glow(gold)])
        let halo = SceneAssets.glowSprite(size: 0.09, color: gold, strength: 0.9, falloff: 2.2, core: 0.5)
        billboards.append(halo)
        let stem = ModelEntity(mesh: .generateBox(size: SIMD3(0.002, 0.07, 0.002)), materials: [SceneAssets.glow(.white)])
        stem.position = SIMD3(0, 0.045, 0)
        sunMarker.addChild(dot)
        sunMarker.addChild(halo)
        sunMarker.addChild(stem)
        sunMarker.position = SIMD3(distance * cos(2.2), 0, -distance * sin(2.2))
        addLabel("You are here", size: 0.03, color: gold, at: SIMD3(0, 0.105, 0), to: sunMarker)
        galaxy.spin.addChild(sunMarker)

        orbit.addChild(ModelEntity(mesh: SceneAssets.tube(radius: distance, thickness: 0.0012),
                                   materials: [SceneAssets.glow(UIColor(SIMD3(1, 0.85, 0.35)))]))
        galaxy.spin.addChild(orbit)

        let stemCentre = ModelEntity(mesh: .generateBox(size: SIMD3(0.002, 0.1, 0.002)), materials: [SceneAssets.glow(.white)])
        stemCentre.position = SIMD3(0, 0.06, 0)
        centre.addChild(stemCentre)
        addLabel("Sagittarius A*", size: 0.03, color: UIColor(SIMD3(0.8, 0.72, 1)), at: SIMD3(0, 0.135, 0), to: centre)
        root.addChild(centre)

        sunMarker.isEnabled = false
        orbit.isEnabled = false
        centre.isEnabled = false
    }

    override func update(dt: Float) {
        // The real Milky Way turns clockwise when seen from above its north side.
        galaxy.spin.orientation = simd_quatf(angle: -dt * 0.06, axis: SIMD3(0, 1, 0)) * galaxy.spin.orientation
    }
}

/// The Milky Way and its neighbours, with a fast-forward towards a possible merger with Andromeda.
@MainActor
final class LocalGroupStage: Stage {
    /// 0 = today, 1 = the two big galaxies have merged.
    var approach: Float = 0 { didSet { applyApproach() } }
    var showSmallNeighbours = true { didSet { applyApproach() } }

    private let milkyWay = GalaxyNode(kind: .barred, radius: 0.2, stars: 2600, seed: 3)
    private let andromeda = GalaxyNode(kind: .spiral, radius: 0.29, stars: 3600, seed: 8)
    private let triangulum = GalaxyNode(kind: .spiral, radius: 0.1, stars: 1100, seed: 21)
    private let largeCloud = GalaxyNode(kind: .irregular, radius: 0.055, stars: 420, seed: 31)
    private let smallCloud = GalaxyNode(kind: .irregular, radius: 0.036, stars: 260, seed: 37)
    private let merged = GalaxyNode(kind: .elliptical, radius: 0.36, stars: 5200, seed: 44)
    private var mergedLabel: Entity?

    private let home = SIMD3<Float>(-0.3, -0.04, 0.12)
    private let andromedaStart = SIMD3<Float>(0.3, 0.2, -0.25)
    private let triangulumStart = SIMD3<Float>(0.36, -0.2, 0.25)

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0.15, pitch: 0.5, distance: 2.6)
        distanceRange = 0.4...4.5
        arScale = 0.5
        arLift = 0.4

        milkyWay.root.position = home
        milkyWay.root.orientation = simd_quatf(angle: 0.35, axis: SIMD3(1, 0, 0))
        andromeda.root.orientation = simd_quatf(angle: -0.75, axis: simd_normalize(SIMD3(1, 0, 0.5)))
        triangulum.root.orientation = simd_quatf(angle: 0.5, axis: SIMD3(0, 0, 1))
        largeCloud.root.position = home + SIMD3(0.14, -0.13, 0.16)
        smallCloud.root.position = home + SIMD3(0.04, -0.17, 0.24)
        merged.root.position = home + (andromedaStart - home) * 0.12

        for galaxy in [milkyWay, andromeda, triangulum, largeCloud, smallCloud, merged] {
            root.addChild(galaxy.root)
            billboards += galaxy.billboards
        }

        let cream = UIColor(SIMD3(1, 0.93, 0.8))
        addLabel("Milky Way", size: 0.03, color: cream, at: SIMD3(0, 0.15, 0), to: milkyWay.root)
        addLabel("Andromeda", size: 0.03, color: cream, at: SIMD3(0, 0.24, 0), to: andromeda.root)
        addLabel("Triangulum", size: 0.024, at: SIMD3(0, 0.1, 0), to: triangulum.root)
        addLabel("Large Magellanic Cloud", size: 0.02, at: SIMD3(0.02, -0.065, 0), to: largeCloud.root)
        addLabel("Small Magellanic Cloud", size: 0.02, at: SIMD3(0, -0.05, 0), to: smallCloud.root)
        mergedLabel = addLabel("One giant galaxy", size: 0.03, color: cream, at: SIMD3(0, 0.3, 0), to: merged.root)
        applyApproach()
    }

    override func update(dt: Float) {
        for (galaxy, speed) in [(milkyWay, Float(-0.07)), (andromeda, 0.05), (triangulum, 0.08), (merged, 0.02)] {
            galaxy.spin.orientation = simd_quatf(angle: dt * speed, axis: SIMD3(0, 1, 0)) * galaxy.spin.orientation
        }
    }

    private func applyApproach() {
        let isMerged = approach > 0.9
        // Swing in on a curve rather than a straight line.
        let t = min(approach / 0.9, 1)
        let eased = t * t * (3 - 2 * t)
        let swing = SIMD3<Float>(0, 0.1, 0.22) * sin(t * .pi)
        andromeda.root.position = andromedaStart + (home - andromedaStart) * (eased * 0.82) + swing
        triangulum.root.position = triangulumStart + (home - triangulumStart) * (eased * 0.35)

        milkyWay.root.isEnabled = !isMerged
        andromeda.root.isEnabled = !isMerged
        merged.root.isEnabled = isMerged
        mergedLabel?.isEnabled = isMerged
        largeCloud.root.isEnabled = showSmallNeighbours && !isMerged
        smallCloud.root.isEnabled = showSmallNeighbours && !isMerged
        triangulum.root.isEnabled = showSmallNeighbours
    }
}
