import RealityKit
import UIKit

// The Higgs field, entangled pairs and a particle collider.
// These are models built to show the ideas; nothing here is to scale.

private typealias Kit = QuantumKit

// MARK: - The Higgs field

/// A sheet of dots stands in for the Higgs field: particles drag through it, and a hard knock makes it ripple.
final class HiggsStage: Stage {
    enum Mode { case field, mass, make, portrait }
    enum Phase { case approach, smash, higgs, pieces }
    /// What the Higgs boson breaks into: two flashes of light, or four light particles.
    enum Decay: String, CaseIterable, Identifiable {
        case photons, leptons
        var id: String { rawValue }
    }

    enum Traveller: String, CaseIterable, Identifiable {
        case photon, electron, top
        var id: String { rawValue }

        var title: String {
            switch self {
            case .photon: "Light"
            case .electron: "Electron"
            case .top: "Top quark"
            }
        }

        /// How strongly it feels the field.
        fileprivate var pull: Float {
            switch self {
            case .photon: 0
            case .electron: 0.3
            case .top: 1
            }
        }

        /// How fast the same push sends it.
        fileprivate var speed: Float {
            switch self {
            case .photon: 1.7
            case .electron: 0.8
            case .top: 0.2
            }
        }
    }

    var mode = Mode.field {
        didSet {
            event = 0
            apply()
        }
    }
    var traveller = Traveller.electron {
        didSet {
            x = -1.05
            apply()
        }
    }
    var decay = Decay.photons

    /// Where the collision has got to.
    var phase: Phase {
        let since = event - 1.5
        return since < 0 ? .approach : since < 0.25 ? .smash : since < 3 ? .higgs : .pieces
    }

    nonisolated private static let photonWays = [SIMD3<Float>(0.85, 0.3, 0.42), SIMD3<Float>(-0.85, -0.12, -0.42)].map { simd_normalize($0) }
    nonisolated private static let leptonWays = [SIMD3<Float>(0.8, 0.4, 0.45), SIMD3<Float>(-0.8, 0.3, -0.45),
                                                 SIMD3<Float>(0.5, 0.35, -0.75), SIMD3<Float>(-0.5, 0.45, 0.75)].map { simd_normalize($0) }

    private var dots: [(mesh: ModelEntity, home: SIMD3<Float>)] = []
    private let runner = Entity()
    private var shapes: [Traveller: Entity] = [:]
    private var runnerNames: [Traveller: Entity] = [:]
    private var protons: [Entity] = []
    private var flash: ModelEntity!
    private var boson = Entity()
    private var photons: [ModelEntity] = []
    private var leptons: [ModelEntity] = []
    private var clock: Float = 0
    private var x: Float = -1.05
    private var event: Float = 0

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0.4, pitch: 0.5, distance: 2.7)
        labelScale = defaultPose.distance
        distanceRange = 0.5...5
        arScale = 0.4
        arLift = 0.2

        for i in 0..<19 {
            for j in 0..<13 {
                let mesh = Kit.dot(0.009, SIMD3(0.5, 0.56, 0.95))
                root.addChild(mesh)
                dots.append((mesh, SIMD3(Float(i - 9) * 0.1, 0, Float(j - 6) * 0.1)))
            }
        }

        // Three travellers that cross the field.
        shapes[.photon] = Kit.spark(self, size: 0.16, QuantumColour.gold, strength: 1, falloff: 2.6, core: 1)
        shapes[.electron] = Kit.group(Kit.ball(0.022, QuantumColour.electron, shine: 0.7),
                                      Kit.spark(self, size: 0.1, QuantumColour.electron, strength: 0.6, falloff: 2.4))
        shapes[.top] = Kit.ball(0.06, QuantumColour.upQuark, shine: 0.6)
        for kind in Traveller.allCases {
            if let shape = shapes[kind] { runner.addChild(shape) }
            runnerNames[kind] = addLabel(kind.title, size: 0.018, at: SIMD3(0, 0.11, 0), to: runner)
        }

        // Two protons, the crash, the Higgs boson and what is left of it.
        for _ in 0..<2 {
            protons.append(Kit.group(Kit.ball(0.035, QuantumColour.proton, shine: 0.5),
                                     Kit.spark(self, size: 0.16, QuantumColour.proton, strength: 0.5, falloff: 2.2)))
        }
        flash = Kit.spark(self, size: 1, QuantumColour.flash, strength: 1, falloff: 2.2, core: 1.5)
        boson = Kit.group(Kit.ball(0.06, QuantumColour.gold, shine: 0.7), Kit.spark(self, size: 0.34, QuantumColour.gold, strength: 0.8, falloff: 2))
        addLabel("Higgs boson", size: 0.02, color: UIColor(SIMD3(1, 0.88, 0.55)), at: SIMD3(0, 0.14, 0), to: boson)
        photons = HiggsStage.photonWays.map { _ in Kit.spark(self, size: 0.17, QuantumColour.gold, strength: 1, falloff: 2.6, core: 1) }
        leptons = HiggsStage.leptonWays.map { _ in Kit.spark(self, size: 0.13, QuantumColour.electron, strength: 1, falloff: 2.6, core: 0.8) }
        for child in [runner, flash!, boson] + protons + photons + leptons { root.addChild(child) }
        apply()
    }

    /// Start the collision again from the beginning.
    func fire() { event = 0 }

    private func apply() {
        runner.isEnabled = mode == .mass
        for kind in Traveller.allCases {
            shapes[kind]?.isEnabled = kind == traveller
            runnerNames[kind]?.isEnabled = kind == traveller
        }
        let making = mode == .make
        for object in protons + [flash!] + photons + leptons { object.isEnabled = making }
        boson.isEnabled = mode == .portrait
        boson.position = SIMD3(0, 0.27, 0)
        boson.scale = SIMD3(repeating: 1)
    }

    override func update(dt: Float) {
        clock += dt
        let t = clock
        var pull: Float = 0, ring: Float = 0, height: Float = 0

        switch mode {
        case .mass:
            x += traveller.speed * dt
            if x > 1.05 { x = -1.05 }
            runner.position = SIMD3(x, 0.07, 0)
            pull = traveller.pull
        case .make:
            event += dt
            if event > 8 { event = 0 }
            let since = event - 1.5, after = since - 3
            for (i, proton) in protons.enumerated() {
                proton.isEnabled = since < 0
                let p = event / 1.5
                proton.position = SIMD3((i == 1 ? 1 : -1) * 0.95 * (1 - p * p), 0.07, 0)
            }
            flash.isEnabled = (since >= 0 && since < 0.7) || (after >= 0 && after < 0.4)
            if after >= 0 {
                flash.position = SIMD3(0, 0.27, 0)
                flash.scale = SIMD3(repeating: 0.2 + after)
                Kit.setGlow(flash, 1 - after / 0.4)
            } else {
                flash.position = SIMD3(0, 0.07, 0)
                flash.scale = SIMD3(repeating: 0.3 + max(since, 0) * 1.4)
                Kit.setGlow(flash, 1 - since / 0.7)
            }
            boson.isEnabled = since >= 0.15 && after < 0
            boson.position = SIMD3(0, 0.07 + 0.2 * Kit.ease((since - 0.15) / 1.2), 0)
            boson.scale = SIMD3(repeating: max(Kit.ease((since - 0.15) / 0.6), 0.01) * (1 + 0.06 * sin(t * 9)))
            for (i, sprite) in photons.enumerated() {
                sprite.isEnabled = decay == .photons && after >= 0 && after < 2.4
                sprite.position = SIMD3(0, 0.27, 0) + HiggsStage.photonWays[i] * (max(after, 0) * 0.75)
            }
            for (i, sprite) in leptons.enumerated() {
                sprite.isEnabled = decay == .leptons && after >= 0 && after < 2.4
                sprite.position = SIMD3(0, 0.27, 0) + HiggsStage.leptonWays[i] * (max(after, 0) * 0.75)
            }
            if since >= 0 {
                ring = since * 0.5
                height = 0.1 * max(0, 1 - since / 3)
            }
        case .portrait:
            boson.scale = SIMD3(repeating: 1 + 0.06 * sin(t * 5))
        case .field:
            break
        }

        let portrait = mode == .portrait
        for (mesh, home) in dots {
            var position = home
            position.y = 0.014 * sin(t * 1.3 + home.x * 3.1) * cos(t * 1.1 + home.z * 2.7)
            if pull > 0 {
                // The field crowds around a particle that feels it.
                let dx = x - home.x, dz = -home.z
                let weight = pull * exp(-(dx * dx + dz * dz) / 0.05)
                position.x += dx * weight * 0.55
                position.z += dz * weight * 0.55
                position.y += 0.07 * weight
            }
            let distance = (home.x * home.x + home.z * home.z).squareRoot()
            if height > 0 { position.y += height * exp(-(distance - ring) * (distance - ring) / 0.012) }
            if portrait { position.y += 0.035 * sin(distance * 12 - t * 3) * exp(-distance * 1.6) }
            mesh.position = position
        }
    }
}

// MARK: - Entanglement

/// A particle that is up, down or, until it is measured, a spinning mix of both.
@MainActor
private final class Coin {
    enum Result { case up, down }

    let group = Entity()
    let mixed: Entity
    let flash: ModelEntity
    private let haze: ModelEntity
    private let up: Entity
    private let down: Entity
    private let labels: [Entity]
    private(set) var result: Result?

    init(stage: Stage) {
        let upColour = QuantumColour.gold, downColour = SIMD3<Float>(0.4, 0.7, 1)
        mixed = Kit.group(Kit.halfBall(0.085, upColour, top: true, shine: 0.6), Kit.halfBall(0.085, downColour, top: false, shine: 0.6))
        haze = Kit.spark(stage, size: 0.42, SIMD3(0.85, 0.8, 1), strength: 0.45, falloff: 1.8)
        let upArrow = Kit.cone(radius: 0.035, height: 0.08, upColour, shine: 0.5)
        upArrow.position.y = 0.16
        let downArrow = Kit.cone(radius: 0.035, height: 0.08, downColour, shine: 0.5)
        downArrow.position.y = -0.16
        downArrow.orientation = simd_quatf(angle: .pi, axis: SIMD3(1, 0, 0))
        up = Kit.group(Kit.ball(0.085, upColour, shine: 0.6), upArrow)
        down = Kit.group(Kit.ball(0.085, downColour, shine: 0.6), downArrow)
        flash = Kit.spark(stage, size: 0.7, QuantumColour.flash, strength: 1, falloff: 2.2, core: 1.2)
        for child in [mixed, haze, up, down, flash] { group.addChild(child) }
        var made: [Entity] = []
        for text in ["?", "Up", "Down"] { made.append(stage.addLabel(text, size: 0.022, at: SIMD3(0, 0.27, 0), to: group)) }
        labels = made
        flash.isEnabled = false
        show(nil)
    }

    func show(_ result: Result?) {
        self.result = result
        mixed.isEnabled = result == nil
        haze.isEnabled = result == nil
        up.isEnabled = result == .up
        down.isEnabled = result == .down
        labels[0].isEnabled = result == nil
        labels[1].isEnabled = result == .up
        labels[2].isEnabled = result == .down
    }
}

/// One particle in two states at once, a linked pair, and a satellite sharing a pair between two cities.
final class EntanglementStage: Stage {
    enum Scene { case single, pair, satellite }

    var scene = Scene.single {
        didSet {
            reset()
            apply()
        }
    }
    /// How far each of the pair travels from the source.
    var separation: Float = 0.42
    /// Send pair after pair without waiting for a measurement.
    var autoEmit = false
    /// How the measurements have come out so far.
    var ups = 0
    var downs = 0
    var pairs = 0
    /// The last pair of results; true means up.
    private(set) var last: (left: Bool, right: Bool)?

    /// Whether a measurement is on show (the particles go back to their mix a moment later).
    var isMeasured: Bool { hold > 0 }

    private var single: Coin!
    private var left: Coin!
    private var right: Coin!
    private var link: ModelEntity!
    private let pair = Entity()
    private let space = Entity()
    private var earth: BodyNode!
    private var beams: [(ground: SIMD3<Float>, pulse: ModelEntity)] = []
    private let craftPosition = SIMD3<Float>(0, 0.42, 0)
    private var clock: Float = 0
    private var flight: Float = 0
    private var hold: Float = 0

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0, pitch: 0.12, distance: 2.5)
        labelScale = defaultPose.distance
        distanceRange = 0.5...5
        arScale = 0.45
        arLift = 0.45
        let linkColour = SIMD3<Float>(0.75, 0.55, 1)

        single = Coin(stage: self)
        left = Coin(stage: self)
        right = Coin(stage: self)
        let source = Kit.group(Kit.box(SIMD3(repeating: 0.1), SIMD3(0.5, 0.4, 0.8), shine: 0.6),
                               Kit.spark(self, size: 0.4, linkColour, strength: 0.5, falloff: 2))
        addLabel("Source", size: 0.016, color: UIColor(SIMD3(0.85, 0.75, 1)), at: SIMD3(0, -0.12, 0), to: source)
        link = Kit.beam(linkColour, alpha: 0.75)
        for child in [source, left.group, right.group, link!] { pair.addChild(child) }

        // A satellite sends one particle of each pair to two stations far apart.
        space.position.y = 0.12
        earth = BodyNode(body: .earth, radius: 0.55)
        bodies.append(earth)
        earth.root.position = SIMD3(0, -0.68, 0)
        earth.root.orientation = simd_quatf(angle: 0.5, axis: SIMD3(1, 0, 0))
        earth.spinAngle = 2.97
        space.addChild(earth.root)
        let craft = Kit.group(Kit.box(SIMD3(0.07, 0.05, 0.05), SIMD3(0.85, 0.85, 0.9), shine: 0.6))
        for side: Float in [-1, 1] {
            let panel = Kit.box(SIMD3(0.1, 0.004, 0.05), SIMD3(0.2, 0.3, 0.7), shine: 0.5)
            panel.position.x = side * 0.09
            craft.addChild(panel)
        }
        craft.position = craftPosition
        addLabel("Micius", size: 0.017, at: SIMD3(0, 0.07, 0), to: craft)
        space.addChild(craft)
        for side: Float in [-1, 1] {
            let ground = simd_normalize(SIMD3(side * 0.52, 0.8, 0.3)) * 0.555 + earth.root.position
            let station = Kit.dot(0.014, SIMD3(1, 0.9, 0.5))
            station.position = ground
            let ray = Kit.placeRod(Kit.beam(linkColour, alpha: 0.6), from: craftPosition, to: ground, thickness: 0.003)
            let pulse = Kit.spark(self, size: 0.09, linkColour, strength: 1, falloff: 2.6, core: 0.8)
            for child in [station, ray, pulse] { space.addChild(child) }
            beams.append((ground, pulse))
        }
        addLabel("Stations more than\n1,200 km apart", size: 0.016, color: UIColor(SIMD3(1, 0.92, 0.65)), at: SIMD3(0, -0.3, 0.52), to: space)

        for child in [single.group, pair, space] { root.addChild(child) }
        apply()
    }

    /// Look at the particle, or at both of the pair. Does nothing while the last result is still on show.
    func measure() {
        guard hold <= 0, scene != .satellite else { return }
        let up = Bool.random()
        if scene == .single {
            single.show(up ? .up : .down)
            if up { ups += 1 } else { downs += 1 }
        } else {
            guard flight >= 1.2 else { return }
            left.show(up ? .up : .down)
            right.show(up ? .down : .up)
            pairs += 1
            last = (up, !up)
        }
        hold = 2.6
    }

    /// Forget the results counted so far.
    func clearCounts() {
        ups = 0
        downs = 0
        pairs = 0
    }

    private func reset() {
        hold = 0
        flight = 0
        last = nil
        for coin in [single, left, right] { coin?.show(nil) }
    }

    private func apply() {
        single.group.isEnabled = scene == .single
        pair.isEnabled = scene == .pair
        space.isEnabled = scene == .satellite
    }

    override func frame(camera: Transform, labelReference: Float) {
        super.frame(camera: camera, labelReference: labelReference)
        earth.setSunDirection(Kit.sunward)
    }

    override func update(dt: Float) {
        clock += dt
        let t = clock
        if hold > 0 {
            hold -= dt
            if hold <= 0 { reset() }
        }
        let glint = hold > 2.1 ? (hold - 2.1) / 0.5 : 0
        for coin in [single!, left!, right!] {
            coin.mixed.orientation = simd_quatf(angle: t * 5, axis: SIMD3(0, 0, 1)) * simd_quatf(angle: t * 9, axis: SIMD3(1, 0, 0))
            coin.flash.isEnabled = glint > 0
            if glint > 0 { Kit.setGlow(coin.flash, glint) }
        }
        switch scene {
        case .pair:
            if hold <= 0 { flight += dt }
            if autoEmit && flight > 4.2 { flight = 0 }
            let out = Kit.ease(flight / 1.6), reach = 0.07 + out * separation
            let size = autoEmit ? min(1, flight * 3, (4.2 - flight) * 3) : min(1, flight * 3)
            left.group.position.x = -reach
            right.group.position.x = reach
            left.group.scale = SIMD3(repeating: max(size, 0.01))
            right.group.scale = SIMD3(repeating: max(size, 0.01))
            // The pair shares one state until someone looks.
            link.isEnabled = hold <= 0 && out > 0.3 && size >= 1
            Kit.placeRod(link, from: left.group.position, to: right.group.position, thickness: 0.004 + 0.002 * sin(t * 8))
        case .satellite:
            let along = (t * 0.6).truncatingRemainder(dividingBy: 1)
            for (ground, pulse) in beams { pulse.position = Kit.mix(craftPosition, ground, along) }
        case .single:
            break
        }
    }
}

// MARK: - A particle collider

/// The 27 km ring seen from above, and one collision seen close up, with or without a detector around it.
final class AcceleratorStage: Stage {
    enum Scene { case ring, collision }

    var scene = Scene.ring {
        didSet {
            beat = 0
            apply()
        }
    }
    /// Draw the layers of a detector around the collision.
    var showDetector = false { didSet { apply() } }
    /// 0...1: how hard the protons have been pushed.
    var power: Float = 0.3
    /// How many collisions have been shown.
    var collisions = 0

    nonisolated private static let ringRadius: Float = 0.72
    nonisolated private static let outer: Float = 0.62

    private let ring = Entity()
    private let crash = Entity()
    private let layers = Entity()
    private var bunches: [(sprite: ModelEntity, way: Float, lag: Float)] = []
    private var protons: [Entity] = []
    private var flash: ModelEntity!
    private var hits: [(object: Entity, when: Float)] = []
    private var clock: Float = 0
    private var angle: Float = 0
    private var beat: Float = 0

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0.5, pitch: 0.6, distance: 3.2)
        labelScale = defaultPose.distance
        distanceRange = 0.5...5
        arScale = 0.4
        arLift = 0.25
        let R = AcceleratorStage.ringRadius, outer = AcceleratorStage.outer

        // The ring.
        let floor = SceneAssets.glowDisc(size: 2.8, color: UIColor(SIMD3(0.25, 0.32, 0.65)), strength: 0.3, falloff: 1.5)
        floor.position.y = -0.04
        ring.addChild(floor)
        ring.addChild(ModelEntity(mesh: SceneAssets.tube(radius: R, thickness: 0.014), materials: [Kit.paint(SIMD3(0.42, 0.5, 0.66), shine: 0.6)]))
        // Where the four big detectors sit around the real ring, and a colour for each.
        let detectors: [(String, Float, SIMD3<Float>)] = [("ATLAS", 0, SIMD3(0.4, 0.7, 1)), ("ALICE", 45, SIMD3(1, 0.45, 0.5)),
                                                          ("CMS", 180, SIMD3(1, 0.75, 0.3)), ("LHCb", 315, SIMD3(0.5, 0.9, 0.6))]
        for (name, degrees, colour) in detectors {
            let a = degrees * .pi / 180
            let hall = Kit.cylinder(radius: 0.05, height: 0.12, colour, shine: 0.5)
            hall.position = Stage.orbitPosition(radius: R, angle: a)
            hall.orientation = Kit.turn(from: SIMD3(0, 1, 0), to: SIMD3(-sin(a), 0, -cos(a)))
            ring.addChild(hall)
            addLabel(name, size: 0.018, color: UIColor(SIMD3(repeating: 0.5) + colour * 0.5),
                     at: Stage.orbitPosition(radius: R, angle: a) + SIMD3(0, 0.1, 0), to: ring)
        }
        for (way, colour) in [SIMD3<Float>(0.5, 0.8, 1), SIMD3<Float>(1, 0.55, 0.45)].enumerated() {
            for i in 0..<4 {
                let n = Float(i)
                let sprite = Kit.spark(self, size: 0.13 - n * 0.025, colour, strength: 1 - n * 0.2, falloff: 2.6, core: i == 0 ? 0.8 : 0)
                ring.addChild(sprite)
                bunches.append((sprite, way == 1 ? -1 : 1, n * 0.045))
            }
        }

        // One collision, close up.
        crash.addChild(Kit.placeRod(Kit.beam(SIMD3(0.6, 0.65, 0.8), alpha: 0.45), from: SIMD3(-1.3, 0, 0), to: SIMD3(1.3, 0, 0), thickness: 0.004))
        for _ in 0..<2 {
            let proton = Kit.group(Kit.ball(0.03, QuantumColour.proton, shine: 0.5),
                                   Kit.spark(self, size: 0.15, QuantumColour.proton, strength: 0.5, falloff: 2.2))
            crash.addChild(proton)
            protons.append(proton)
        }
        flash = Kit.spark(self, size: 1, QuantumColour.flash, strength: 1, falloff: 2.2, core: 1.5)
        crash.addChild(flash)
        // Kinds of track: colour, how far it gets (as a share of the detector) and how much the magnet bends it.
        let tracks: [(SIMD3<Float>, Float, Float)] = [
            (SIMD3(0.45, 0.78, 1), 0.63, 1.5),      // an electron stops in the calorimeter
            (SIMD3(1, 0.85, 0.4), 0.63, 0),         // light flies straight
            (SIMD3(1, 0.5, 0.55), 0.66, -0.9),      // heavier particles stop there too
            (SIMD3(0.55, 0.95, 0.6), 1, 0.5),       // a muon goes right through
        ]
        var generator = SeededGenerator(seed: 23)
        for i in 0..<14 {
            let (colour, reach, bend) = tracks[i % 4]
            let start = Float(i) * 2 * .pi / 14 + (Float(generator.next()) - 0.5) * 0.3
            let lean = (Float(generator.next()) - 0.5) * 0.9
            func at(_ s: Float) -> SIMD3<Float> {
                SIMD3(lean * s * outer, s * outer * cos(start + bend * s), s * outer * sin(start + bend * s))
            }
            for k in 0..<12 {
                let s = Float(k + 1) / 12 * reach
                let mesh = Kit.dot(0.0075, colour)
                mesh.position = at(s)
                crash.addChild(mesh)
                hits.append((mesh, s))
            }
            if reach < 1 {
                // Where a particle stops, it leaves its energy behind as a splash.
                let splash = Kit.spark(self, size: 0.11, colour, strength: 0.9, falloff: 2.4, core: 0.5)
                splash.position = at(reach)
                crash.addChild(splash)
                hits.append((splash, reach))
            }
        }
        // The layers of a detector, from the inside out.
        let shells: [(String, Float, SIMD3<Float>)] = [("Tracker", 0.26, SIMD3(0.45, 0.78, 1)), ("Calorimeter", 0.4, SIMD3(1, 0.8, 0.35)),
                                                       ("Muon chambers", outer, SIMD3(0.55, 0.95, 0.6))]
        for (name, radius, colour) in shells {
            let hoop = ModelEntity(mesh: SceneAssets.tube(radius: radius, thickness: 0.006), materials: [SceneAssets.glow(UIColor(colour))])
            hoop.orientation = simd_quatf(angle: .pi / 2, axis: SIMD3(0, 0, 1))
            layers.addChild(hoop)
            addLabel(name, size: 0.016, color: UIColor(colour), at: SIMD3(0, radius + 0.04, 0), to: layers)
        }
        crash.addChild(layers)

        root.addChild(ring)
        root.addChild(crash)
        apply()
    }

    /// Send in the next two protons now.
    func collide() { beat = 0 }

    private func apply() {
        ring.isEnabled = scene == .ring
        crash.isEnabled = scene == .collision
        layers.isEnabled = showDetector
    }

    override func update(dt: Float) {
        clock += dt
        if scene == .ring {
            angle += dt * (0.5 + 5.5 * power)
            for (sprite, way, lag) in bunches {
                var position = Stage.orbitPosition(radius: AcceleratorStage.ringRadius, angle: way * (angle - lag * (1 + 3 * power)))
                position.y = 0.012 * way
                sprite.position = position
            }
            return
        }
        let before = beat
        beat += dt
        if beat > 4.4 { beat = 0 }
        let since = beat - 0.9
        if before < 0.9 && since >= 0 { collisions += 1 }
        for (i, proton) in protons.enumerated() {
            proton.isEnabled = since < 0
            proton.position.x = (i == 1 ? 1 : -1) * 1.1 * (1 - beat / 0.9)
        }
        flash.isEnabled = since >= 0 && since < 0.5
        flash.scale = SIMD3(repeating: 0.25 + max(since, 0) * 1.3)
        if flash.isEnabled { Kit.setGlow(flash, 1 - since / 0.5) }
        let progress = since / 0.9
        for (object, when) in hits { object.isEnabled = since >= 0 && since < 2.9 && when <= progress }
    }
}
