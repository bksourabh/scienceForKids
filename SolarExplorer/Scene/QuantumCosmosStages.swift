import RealityKit
import UIKit

// Dark matter, time dilation and the road from quarks to galaxies.
// These are models built to show the ideas; nothing here is to scale.

private typealias Kit = QuantumKit

// MARK: - Dark matter

/// A galaxy that spins too fast, the halo that explains it, light bent by unseen mass, and what the universe is made of.
final class DarkMatterStage: Stage {
    enum Scene { case galaxy, lens, recipe }

    var scene = Scene.galaxy { didSet { apply() } }
    /// Pick out three stars, near, middle and far, and their paths.
    var showMarkers = false { didSet { apply() } }
    /// Move the marker stars as the visible matter alone would make them move (the outer ones slowly).
    var expected = false
    /// Draw the halo of dark matter around the galaxy.
    var showHalo = false

    nonisolated private static let lanes: [Float] = [0.16, 0.36, 0.56]
    nonisolated private static let speed: Float = 0.16

    private let home = Entity()
    private let lens = Entity()
    private let recipe = Entity()
    private let galaxy = GalaxyNode(kind: .spiral, radius: 0.62, stars: 5200, seed: 5)
    private let far = GalaxyNode(kind: .spiral, radius: 0.13, stars: 900, seed: 9)
    private var markers: [(lane: ModelEntity, star: ModelEntity, radius: Float, angle: Float)] = []
    private var haze: ModelEntity!
    private var halo: ModelEntity!
    private var rays: [[SIMD3<Float>]] = []
    private var pulses: [(pulse: ModelEntity, ray: Int, start: Float)] = []
    private var ordinary: [ModelEntity] = []
    private var clock: Float = 0
    private var haloShown: Float = 0
    private var galaxyTurn: Float = 0
    private var farTurn: Float = 0

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0.3, pitch: 0.55, distance: 2.6)
        labelScale = defaultPose.distance
        distanceRange = 0.6...5
        arScale = 0.4
        arLift = 0.4
        let violet = QuantumColour.violet

        // The galaxy, three marker stars and its halo.
        billboards += galaxy.billboards
        home.addChild(galaxy.root)
        for (i, radius) in DarkMatterStage.lanes.enumerated() {
            let lane = addOrbitLine(radius: radius, brightness: 0.5, to: home)
            let star = Kit.spark(self, size: 0.11, SIMD3(1, 0.95, 0.8), strength: 1, falloff: 2.6, core: 1.2)
            home.addChild(star)
            markers.append((lane, star, radius, Float(i) * 2.1))
        }
        var generator = SeededGenerator(seed: 41)
        func random() -> Float { Float(generator.next()) }
        func gauss() -> Float {
            let u = max(random(), 1e-6), v = random()
            return (-2 * log(u)).squareRoot() * cos(2 * .pi * v)
        }
        var points: [(position: SIMD3<Float>, size: Float)] = []
        for _ in 0..<1100 { points.append((SIMD3(gauss(), gauss() * 0.8, gauss()) * 0.5, 0.006)) }
        var mist = UnlitMaterial(color: UIColor(violet * 0.6))
        mist.faceCulling = .none
        haze = ModelEntity(mesh: SceneAssets.starCloud(points), materials: [mist])
        halo = Kit.spark(self, size: 2.9, violet, strength: 0.22, falloff: 1.3)
        home.addChild(haze)
        home.addChild(halo)

        // Light from a far galaxy bends around a clump of dark matter on its way to us.
        billboards += far.billboards
        far.root.position = SIMD3(-0.68, 0, 0)
        far.root.orientation = simd_quatf(angle: 0.5, axis: SIMD3(1, 0, 0)) * simd_quatf(angle: 1.0, axis: SIMD3(0, 0, 1))
        lens.addChild(far.root)
        lens.addChild(Kit.spark(self, size: 0.85, violet, strength: 0.5, falloff: 1.5))
        for _ in 0..<7 {
            let smudge = SceneAssets.miniGalaxy(size: 0.03 + 0.02 * random(), generator: &generator)
            smudge.position = SIMD3(gauss() * 0.13, gauss() * 0.13, gauss() * 0.1)
            lens.addChild(smudge)
        }
        let blue = SIMD3<Float>(0.5, 0.75, 1)
        let us = Kit.group(Kit.dot(0.022, blue), Kit.spark(self, size: 0.14, blue, strength: 0.6, falloff: 2.2))
        us.position = SIMD3(0.68, 0, 0)
        lens.addChild(us)
        addLabel("Far galaxy", size: 0.017, at: SIMD3(-0.62, 0.24, 0), to: lens)
        addLabel("Dark matter", size: 0.017, color: UIColor(SIMD3(0.8, 0.7, 1)), at: SIMD3(0, -0.06, 0), to: lens)
        addLabel("Us", size: 0.017, color: UIColor(SIMD3(0.7, 0.87, 1)), at: SIMD3(0.68, 0.09, 0), to: lens)
        // Each ray leaves the galaxy, is pulled round by the clump, and reaches us from a new direction.
        for side: Float in [1, -1] {
            let from = SIMD3<Float>(-0.68, 0, 0), over = SIMD3<Float>(0, side * 0.6, 0), to = SIMD3<Float>(0.68, 0, 0)
            rays.append((0...40).map { i in
                let f = Float(i) / 40, g = 1 - f
                return from * (g * g) + over * (2 * g * f) + to * (f * f)
            })
        }
        lens.addChild(ModelEntity(mesh: SceneAssets.polyTubes(rays, thickness: 0.003), materials: [SceneAssets.line(UIColor(SIMD3(0.8, 0.72, 0.48)))]))
        for i in 0..<4 {
            let pulse = Kit.spark(self, size: 0.09, SIMD3(1, 0.92, 0.6), strength: 1, falloff: 2.6, core: 1)
            lens.addChild(pulse)
            pulses.append((pulse, i % 2, i < 2 ? 0 : 0.5))
        }

        // A hundred dots: 5 of ordinary matter, 27 of dark matter and 68 of dark energy.
        for i in 0..<100 {
            let colour = i < 5 ? QuantumColour.gold : i < 32 ? violet : SIMD3<Float>(0.17, 0.22, 0.45)
            let bead = Kit.dot(0.034, colour)
            bead.position = SIMD3((Float(i % 10) - 4.5) * 0.1, (4.5 - Float(i / 10)) * 0.1, 0)
            recipe.addChild(bead)
            if i < 5 { ordinary.append(bead) }
        }

        for child in [home, lens, recipe] { root.addChild(child) }
        apply()
    }

    private func apply() {
        home.isEnabled = scene == .galaxy
        lens.isEnabled = scene == .lens
        recipe.isEnabled = scene == .recipe
        for marker in markers {
            marker.lane.isEnabled = showMarkers
            marker.star.isEnabled = showMarkers
        }
    }

    override func update(dt: Float) {
        clock += dt
        let t = clock
        switch scene {
        case .galaxy:
            galaxyTurn += dt * 0.1
            galaxy.spin.orientation = simd_quatf(angle: galaxyTurn, axis: SIMD3(0, 1, 0))
            for i in markers.indices {
                // Seen: every star moves at the same speed. Expected: the farther out, the slower.
                let radius = markers[i].radius
                let speed = expected ? DarkMatterStage.speed * (DarkMatterStage.lanes[0] / radius).squareRoot() : DarkMatterStage.speed
                markers[i].angle += dt * speed / radius
                markers[i].star.position = Stage.orbitPosition(radius: radius, angle: markers[i].angle) + SIMD3(0, 0.015, 0)
            }
            haloShown = Kit.approach(haloShown, showHalo ? 1 : 0, dt: dt, rate: 3)
            let shown = haloShown > 0.01
            halo.isEnabled = shown
            haze.isEnabled = haloShown > 0.5
            if shown { Kit.setGlow(halo, 0.22 * haloShown) }
            haze.orientation = simd_quatf(angle: t * 0.03, axis: SIMD3(0, 1, 0))
        case .lens:
            farTurn += dt * 0.2
            far.spin.orientation = simd_quatf(angle: farTurn, axis: SIMD3(0, 1, 0))
            for (pulse, ray, start) in pulses {
                let path = rays[ray]
                let f = min(max((t * 0.3 + start).truncatingRemainder(dividingBy: 1), 0), 1) * Float(path.count - 1)
                let i = min(Int(f), path.count - 2)
                pulse.position = Kit.mix(path[i], path[i + 1], f - Float(i))
            }
        case .recipe:
            for (i, bead) in ordinary.enumerated() { bead.scale = SIMD3(repeating: 0.034 * (1 + 0.12 * sin(t * 3 + Float(i)))) }
        }
    }
}

// MARK: - Time dilation

/// A clock face that looks along +Z.
@MainActor
private final class ClockModel {
    let group = Entity()
    private let hand = Entity()

    init(radius: Float, rim: SIMD3<Float>) {
        let dark = SIMD3<Float>(0.12, 0.13, 0.18)
        let flat = simd_quatf(angle: .pi / 2, axis: SIMD3(1, 0, 0))
        let face = Kit.cylinder(radius: radius, height: 0.012, SIMD3(0.96, 0.96, 0.98), shine: 0.2)
        face.orientation = flat
        let edge = ModelEntity(mesh: SceneAssets.tube(radius: radius, thickness: radius * 0.09), materials: [Kit.paint(rim, shine: 0.6)])
        edge.orientation = flat
        group.addChild(face)
        group.addChild(edge)
        for i in 0..<12 {
            let mark = Kit.box(SIMD3(radius * 0.05, radius * (i % 3 == 0 ? 0.2 : 0.1), 0.004), dark, shine: 0.2)
            let angle = Float(i) * .pi / 6
            mark.position = SIMD3(sin(angle) * radius * 0.8, cos(angle) * radius * 0.8, 0.008)
            mark.orientation = simd_quatf(angle: -angle, axis: SIMD3(0, 0, 1))
            group.addChild(mark)
        }
        let needle = Kit.box(SIMD3(radius * 0.09, radius * 0.72, 0.006), SIMD3(0.9, 0.25, 0.25))
        needle.position = SIMD3(0, radius * 0.32, 0.013)
        hand.addChild(needle)
        let hub = Kit.ball(radius * 0.09, dark)
        hub.position.z = 0.013
        group.addChild(hand)
        group.addChild(hub)
    }

    /// Turn the hand: it goes round once in four seconds.
    func set(_ time: Float) {
        hand.orientation = simd_quatf(angle: -time * .pi / 2, axis: SIMD3(0, 0, 1))
    }
}

/// A little rocket that points along +X.
@MainActor
private final class RocketModel {
    let group = Entity()
    let flame: ModelEntity

    init(stage: Stage) {
        let sideways = simd_quatf(angle: -.pi / 2, axis: SIMD3(0, 0, 1))
        let hull = Kit.cylinder(radius: 0.035, height: 0.16, SIMD3(0.93, 0.94, 0.97), shine: 0.6)
        hull.orientation = sideways
        let nose = Kit.cone(radius: 0.035, height: 0.08, SIMD3(1, 0.45, 0.3), shine: 0.6)
        nose.orientation = sideways
        nose.position.x = 0.12
        group.addChild(hull)
        group.addChild(nose)
        for i in 0..<3 {
            let fin = Kit.box(SIMD3(0.06, 0.05, 0.006), SIMD3(1, 0.45, 0.3), shine: 0.5)
            fin.position = SIMD3(-0.06, 0.045, 0)
            let turn = Kit.group(fin)
            turn.orientation = simd_quatf(angle: Float(i) * 2 * .pi / 3, axis: SIMD3(1, 0, 0))
            group.addChild(turn)
        }
        let porthole = Kit.dot(0.012, SIMD3(0.4, 0.75, 1))
        porthole.position = SIMD3(0.03, 0, 0.034)
        flame = Kit.spark(stage, size: 0.2, SIMD3(1, 0.7, 0.3), strength: 1, falloff: 2.4, core: 1)
        flame.position.x = -0.13
        group.addChild(porthole)
        group.addChild(flame)
    }
}

/// Clocks on Earth and on a rocket, a trip to a star and back, clocks at different heights, and navigation satellites.
final class TimeStage: Stage {
    enum Scene { case clocks, trip, gravity, satellites }

    var scene = Scene.clocks {
        didSet {
            earthTime = 0
            rocketTime = 0
            apply()
        }
    }
    /// The rocket's speed as a share of the speed of light, 0...0.999.
    var speed: Float = 0
    /// How far through the trip to the star and back, 0...1.
    var trip: Double = 0
    var isPlaying = false

    /// How many times slower a clock runs at a share of the speed of light (0...1).
    nonisolated static func stretch(at speed: Float) -> Float { 1 / (1 - speed * speed).squareRoot() }

    private var earth: BodyNode!
    private let pair = Entity()
    private let journey = Entity()
    private let heights = Entity()
    private let fleet = Entity()
    private var earthClock: ClockModel!
    private var rocketClock: ClockModel!
    private var rocket: RocketModel!
    private var streaks: [(streak: ModelEntity, x: Float, y: Float, z: Float, pace: Float)] = []
    private var traveller: RocketModel!
    private var homeClock: ClockModel!
    private var shipClock: ClockModel!
    private var levels: [(clock: ClockModel, rate: Float)] = []
    private var satellites: [(craft: Entity, start: Float)] = []
    private var clock: Float = 0
    private var earthTime: Float = 0
    private var rocketTime: Float = 0

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0, pitch: 0.1, distance: 2.7)
        labelScale = defaultPose.distance
        distanceRange = 0.5...5
        arScale = 0.4
        arLift = 0.45
        let blue = SIMD3<Float>(0.4, 0.7, 1), orange = SIMD3<Float>(1, 0.5, 0.35)

        // One Earth, moved and resized for each scene.
        earth = BodyNode(body: .earth, radius: 1)
        bodies.append(earth)
        root.addChild(earth.root)

        // Two clocks side by side.
        earthClock = ClockModel(radius: 0.17, rim: blue)
        earthClock.group.position = SIMD3(-0.4, 0.3, 0)
        rocketClock = ClockModel(radius: 0.17, rim: orange)
        rocketClock.group.position = SIMD3(0.4, 0.3, 0)
        rocket = RocketModel(stage: self)
        rocket.group.position = SIMD3(0.36, -0.22, 0)
        rocket.group.scale = SIMD3(repeating: 1.5)
        addLabel("Earth clock", size: 0.018, color: UIColor(SIMD3(0.7, 0.87, 1)), at: SIMD3(-0.4, 0.56, 0), to: pair)
        addLabel("Rocket clock", size: 0.018, color: UIColor(SIMD3(1, 0.75, 0.62)), at: SIMD3(0.4, 0.56, 0), to: pair)
        var generator = SeededGenerator(seed: 29)
        func random() -> Float { Float(generator.next()) }
        for _ in 0..<26 {
            let streak = Kit.beam(SIMD3(0.8, 0.88, 1), alpha: 0.7)
            pair.addChild(streak)
            let x = random(), y = -0.55 + random() * 0.7, z = -0.5 + random() * 0.45
            streaks.append((streak, x, y, z, 0.6 + random() * 0.8))
        }
        for child in [earthClock.group, rocketClock.group, rocket.group] { pair.addChild(child) }

        // The trip to a star and back.
        let star = Kit.group(Kit.dot(0.07, SIMD3(1, 0.9, 0.6)), Kit.spark(self, size: 0.5, SIMD3(1, 0.85, 0.5), strength: 0.9, falloff: 2, core: 0.6))
        star.position = SIMD3(0.72, 0, 0)
        journey.addChild(star)
        journey.addChild(Kit.placeRod(Kit.beam(SIMD3(0.6, 0.65, 0.8), alpha: 0.4), from: SIMD3(-0.56, 0, 0), to: SIMD3(0.62, 0, 0), thickness: 0.002))
        addLabel("A star 5 light-years away", size: 0.016, color: UIColor(SIMD3(1, 0.92, 0.7)), at: SIMD3(0.42, -0.2, 0), to: journey)
        traveller = RocketModel(stage: self)
        homeClock = ClockModel(radius: 0.13, rim: blue)
        homeClock.group.position = SIMD3(-0.72, 0.36, 0)
        shipClock = ClockModel(radius: 0.13, rim: orange)
        for child in [traveller.group, homeClock.group, shipClock.group] { journey.addChild(child) }

        // Clocks at three heights.
        let places: [(String, Float, Float, Float)] = [("Seaside", 0, 0.02, 0.82), ("Mountain top", -0.4, 0.27, 1), ("Far out in space", 0.4, 0.52, 1.3)]
        for (name, x, y, rate) in places {
            let model = ClockModel(radius: 0.12, rim: SIMD3(0.45, 0.85, 0.75))
            model.group.position = SIMD3(x, y, 0.35)
            heights.addChild(model.group)
            addLabel(name, size: 0.016, at: SIMD3(x, y + 0.18, 0.35), to: heights)
            levels.append((model, rate))
        }

        // Navigation satellites, with Earth and their orbits to scale.
        for i in 0..<3 {
            let plane = Entity()
            plane.orientation = simd_quatf(angle: Float(i) * 2 * .pi / 3, axis: SIMD3(0, 1, 0)) * simd_quatf(angle: 55 * .pi / 180, axis: SIMD3(1, 0, 0))
            addOrbitLine(radius: 0.83, brightness: 0.35, to: plane)
            for k in 0..<2 {
                let craft = Kit.group(Kit.box(SIMD3(0.03, 0.022, 0.022), SIMD3(0.85, 0.85, 0.9), shine: 0.6))
                for side: Float in [-1, 1] {
                    let panel = Kit.box(SIMD3(0.045, 0.002, 0.022), SIMD3(0.2, 0.3, 0.7), shine: 0.5)
                    panel.position.x = side * 0.04
                    craft.addChild(panel)
                }
                craft.scale = SIMD3(repeating: 1.6)
                plane.addChild(craft)
                satellites.append((craft, Float(k) * .pi + Float(i) * 0.9))
            }
            fleet.addChild(plane)
        }

        for child in [pair, journey, heights, fleet] { root.addChild(child) }
        apply()
    }

    private func apply() {
        pair.isEnabled = scene == .clocks
        journey.isEnabled = scene == .trip
        heights.isEnabled = scene == .gravity
        fleet.isEnabled = scene == .satellites
        let (x, y, radius): (Float, Float, Float) = switch scene {
        case .clocks: (-0.4, -0.22, 0.2)
        case .trip: (-0.72, 0, 0.13)
        case .gravity: (0, -0.6, 0.45)
        case .satellites: (0, 0, 0.2)
        }
        earth.root.position = SIMD3(x, y, 0)
        earth.root.scale = SIMD3(repeating: radius)
    }

    override func frame(camera: Transform, labelReference: Float) {
        super.frame(camera: camera, labelReference: labelReference)
        earth.setSunDirection(Kit.sunward)
    }

    override func update(dt: Float) {
        clock += dt
        let t = clock
        earth.spinAngle += dt * 0.25
        switch scene {
        case .clocks:
            earthTime += dt
            rocketTime += dt / TimeStage.stretch(at: speed)
            earthClock.set(earthTime)
            rocketClock.set(rocketTime)
            rocket.flame.scale = SIMD3(repeating: 0.08 + 0.3 * speed)
            // Stars streak past the rocket, faster and longer the faster it goes.
            for i in streaks.indices {
                let item = streaks[i]
                let along = (item.x + dt * speed * item.pace * 1.4).truncatingRemainder(dividingBy: 1)
                streaks[i].x = along
                let x = 1.0 - along * 1.15, length = 0.004 + 0.16 * speed * item.pace
                Kit.placeRod(item.streak, from: SIMD3(x, item.y, item.z), to: SIMD3(x + length, item.y, item.z), thickness: 0.003)
            }
        case .trip:
            if isPlaying {
                trip = min(1, trip + Double(dt) / 14)
                if trip >= 1 { isPlaying = false }
            }
            let progress = Float(trip)
            let out = progress <= 0.5, leg = out ? progress * 2 : 2 - progress * 2
            let x = -0.52 + 1.04 * Kit.ease(leg)
            traveller.group.position = SIMD3(x, 0, 0.02)
            traveller.group.orientation = simd_quatf(angle: out ? 0 : .pi, axis: SIMD3(0, 1, 0))
            traveller.flame.isEnabled = progress > 0 && progress < 1
            shipClock.group.position = SIMD3(x, 0.3, 0.02)
            // One turn of a hand is one year: ten on Earth, one on board.
            homeClock.set(progress * 10 * 4)
            shipClock.set(progress * 4)
        case .gravity:
            for (model, rate) in levels { model.set(t * rate) }
        case .satellites:
            for (craft, start) in satellites { craft.position = Stage.orbitPosition(radius: 0.83, angle: start + t * 0.35) }
        }
    }
}

// MARK: - From quarks to the cosmos

/// Everything from a quark to a galaxy, the first minutes of the universe, atoms made in stars, and what is still unknown.
final class QuantumUniverseStage: Stage {
    enum Scene { case scale, early, stars, puzzles }

    var scene = Scene.scale {
        didSet {
            rest = 0
            apply()
        }
    }
    /// Which rung of the ladder from tiny to enormous is on show, 0...6.
    var level = 0 {
        didSet {
            guard level != oldValue else { return }
            pop = 0.7
            apply()
        }
    }
    /// The early universe: 0 a soup of quarks, 1 protons and neutrons, 2 the first nuclei, 3 the first atoms.
    var time: Double = 0
    var isPlaying = false
    var playFrom: Double = 0
    var playUntil: Double = 1

    private typealias Roam = (reach: SIMD3<Float>, phase: SIMD3<Float>, pace: SIMD3<Float>)
    nonisolated private static let sizes: [Float] = [1, 1.5, 0.95, 2.3, 1, 1, 1]
    // Where the first nuclei end up: four nucleons in a helium nucleus, and four protons on their own.
    nonisolated private static let helium = SIMD3<Float>(-0.36, 0.05, 0)
    nonisolated private static let spots: [SIMD3<Float>] = [SIMD3<Float>(0.045, 0.03, 0.03), SIMD3<Float>(-0.045, 0.03, -0.03),
                                                            SIMD3<Float>(0.03, -0.035, -0.035), SIMD3<Float>(-0.03, -0.035, 0.035)].map { $0 + helium }
        + [SIMD3<Float>(0.22, 0.26, 0.1), SIMD3<Float>(0.48, -0.16, -0.1), SIMD3<Float>(0.05, -0.3, 0.15), SIMD3<Float>(-0.02, 0.36, -0.15)]

    private var earth: BodyNode!
    private var proton: NucleonModel!
    private var atom: AtomModel!
    private var galaxy: GalaxyNode!
    private var rungs: [Entity] = []
    private var spinning: [Entity] = []
    private let star = Entity()
    private let early = Entity()
    private let forge = Entity()
    private let puzzles = Entity()
    private var heat: ModelEntity!
    private var nucleons: [(bag: ModelEntity, quarks: [(mesh: ModelEntity, path: Roam)], path: Roam, spot: SIMD3<Float>)] = []
    private var electrons: [(sprite: ModelEntity, path: Roam, centre: SIMD3<Float>, radius: Float, start: Float, tilt: simd_quatf)] = []
    private var names: [Entity] = []
    private var made: [(atom: ModelEntity, way: SIMD3<Float>, start: Float)] = []
    private var clock: Float = 0
    private var pop: Float = 1
    private var rest: Float = 0
    private var galaxyTurn: Float = 0

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0.3, pitch: 0.25, distance: 2.2)
        labelScale = defaultPose.distance
        distanceRange = 0.5...5
        arScale = 0.4
        arLift = 0.45

        // The ladder.
        let quark = Kit.group(Kit.ball(0.2, QuantumColour.upQuark, shine: 0.6), Kit.spark(self, size: 0.9, QuantumColour.upQuark, strength: 0.35, falloff: 1.8))
        proton = NucleonModel(stage: self, proton: true, names: false)
        atom = AtomModel(stage: self, element: .carbon)
        let molecule = MoleculeModel(stage: self, molecule: .water).group
        earth = BodyNode(body: .earth, radius: 0.42)
        bodies.append(earth)
        let sun = addSun(radius: 0.3, coronaScale: 3)
        star.addChild(sun.root)
        galaxy = GalaxyNode(kind: .spiral, radius: 0.62, stars: 4200, seed: 12)
        galaxy.root.orientation = simd_quatf(angle: 0.7, axis: SIMD3(1, 0, 0))
        billboards += galaxy.billboards
        rungs = [quark, proton.group, atom.group, molecule, earth.root, star, galaxy.root]
        spinning = [quark, molecule]

        // The early universe: 24 quarks, which gather into 8 protons and neutrons, then nuclei, then atoms.
        var generator = SeededGenerator(seed: 57)
        func random() -> Float { Float(generator.next()) }
        func roam(_ wide: Float, _ tall: Float, _ deep: Float, _ pace: Float) -> Roam {
            let phase = SIMD3(random(), random(), random()) * 6.28
            return (SIMD3(wide, tall, deep), phase, SIMD3(0.6 + random(), 0.6 + random(), 0.6 + random()) * pace)
        }
        heat = Kit.spark(self, size: 3.2, SIMD3(1, 0.62, 0.35), strength: 0.055, falloff: 1.4)
        early.addChild(heat)
        // Helium is two protons and two neutrons; the rest are protons.
        for (j, isProton) in [true, true, false, false, true, true, true, true].enumerated() {
            let bag = Kit.spark(self, size: 0.24, isProton ? SIMD3(1, 0.45, 0.4) : SIMD3(0.7, 0.75, 0.9), strength: 0.5, falloff: 1.8)
            var quarks: [(mesh: ModelEntity, path: Roam)] = []
            for i in 0..<3 {
                let up = isProton ? i < 2 : i < 1
                let mesh = Kit.ball(0.022, up ? QuantumColour.upQuark : QuantumColour.downQuark, shine: 0.6)
                early.addChild(mesh)
                quarks.append((mesh, roam(0.62, 0.42, 0.35, 0.9)))
            }
            early.addChild(bag)
            nucleons.append((bag, quarks, roam(0.5, 0.3, 0.25, 0.45), QuantumUniverseStage.spots[j]))
        }
        // Two electrons for the helium nucleus and one for each lone proton.
        for (k, owner) in [0, 0, 4, 5, 6, 7].enumerated() {
            let sprite = Kit.spark(self, size: 0.075, QuantumColour.electron, strength: 1, falloff: 2.6, core: 0.7)
            early.addChild(sprite)
            let centre = owner == 0 ? QuantumUniverseStage.helium : QuantumUniverseStage.spots[owner]
            let tilt = simd_quatf(angle: Float(k) * 1.1, axis: simd_normalize(SIMD3(1, 0, 0.4)))
            electrons.append((sprite, roam(0.65, 0.45, 0.35, 1.3), centre, owner == 0 ? 0.19 : 0.13, Float(k) * 2.4, tilt))
        }
        names = [
            addLabel("Helium", size: 0.017, at: QuantumUniverseStage.helium + SIMD3(0, 0.27, 0), to: early),
            addLabel("Hydrogen", size: 0.017, at: QuantumUniverseStage.spots[4] + SIMD3(0, 0.2, 0), to: early),
        ]

        // Atoms made in stars and thrown out into space.
        let elements: [(String, SIMD3<Float>, Float)] = [("Carbon", SIMD3(0.34, 0.35, 0.4), 0.5), ("Oxygen", SIMD3(0.93, 0.26, 0.24), 2.6),
                                                         ("Iron", SIMD3(0.72, 0.45, 0.32), 3.7), ("Gold", SIMD3(1, 0.8, 0.3), 5.8)]
        for (i, (name, colour, angle)) in elements.enumerated() {
            let ball = Kit.ball(0.045, colour, shine: 0.6)
            addLabel(name, size: 0.017, at: SIMD3(0, 1.9, 0), to: ball)
            forge.addChild(ball)
            made.append((ball, SIMD3(cos(angle), sin(angle) * 0.75, 0.15), Float(i) * 0.25))
        }

        // What nobody knows yet.
        addLabel("Dark matter?", size: 0.02, color: UIColor(SIMD3(0.8, 0.7, 1)), at: SIMD3(-0.28, 0.44, 0), to: puzzles)
        addLabel("Missing antimatter?", size: 0.02, color: UIColor(SIMD3(1, 0.7, 0.8)), at: SIMD3(0.34, -0.17, 0.2), to: puzzles)
        addLabel("Quantum gravity?", size: 0.02, color: UIColor(SIMD3(0.7, 0.87, 1)), at: SIMD3(-0.2, -0.44, 0), to: puzzles)

        for child in rungs + [early, forge, puzzles] { root.addChild(child) }
        apply()
    }

    private func apply() {
        for (i, rung) in rungs.enumerated() { rung.isEnabled = scene == .scale && i == level }
        if scene == .stars { star.isEnabled = true }
        if scene == .puzzles { galaxy.root.isEnabled = true }
        early.isEnabled = scene == .early
        forge.isEnabled = scene == .stars
        puzzles.isEnabled = scene == .puzzles
    }

    override func frame(camera: Transform, labelReference: Float) {
        super.frame(camera: camera, labelReference: labelReference)
        earth.setSunDirection(Kit.sunward)
    }

    private func place(_ path: Roam, at t: Float) -> SIMD3<Float> {
        SIMD3(path.reach.x * sin(t * path.pace.x + path.phase.x), path.reach.y * sin(t * path.pace.y + path.phase.y),
              path.reach.z * sin(t * path.pace.z + path.phase.z))
    }

    override func update(dt: Float) {
        clock += dt
        let t = clock
        pop = Kit.approach(pop, 1, dt: dt, rate: 9)
        for (i, rung) in rungs.enumerated() {
            rung.scale = SIMD3(repeating: QuantumUniverseStage.sizes[i] * (scene == .scale && i == level ? pop : 1))
        }
        for object in spinning { object.orientation = simd_quatf(angle: t * 0.5, axis: SIMD3(0, 1, 0)) }
        proton.update(clock: t)
        atom.update(clock: t)
        atom.nucleus.orientation = simd_quatf(angle: t * 0.3, axis: SIMD3(0, 1, 0))
        earth.spinAngle += dt * 0.3
        galaxyTurn += dt * 0.08
        galaxy.spin.orientation = simd_quatf(angle: galaxyTurn, axis: SIMD3(0, 1, 0))

        switch scene {
        case .early:
            if isPlaying {
                if time >= playUntil {
                    // Hold the finished picture for a moment, then start again.
                    rest += dt
                    if rest > 2.2 {
                        rest = 0
                        time = playFrom
                    }
                } else {
                    time = min(playUntil, time + Double(dt) / 4)
                }
            }
            let now = Float(time)
            let joined = Kit.ease(now), settled = Kit.ease(now - 1), caught = Kit.ease(now - 2)
            for (j, nucleon) in nucleons.enumerated() {
                let centre = Kit.mix(place(nucleon.path, at: t), nucleon.spot, settled)
                nucleon.bag.position = centre
                nucleon.bag.isEnabled = joined > 0.6
                if joined > 0.6 { Kit.setGlow(nucleon.bag, 0.5 * min(max((joined - 0.6) / 0.4, 0), 1)) }
                for (i, quark) in nucleon.quarks.enumerated() {
                    let angle = Float(i) * 2.094 + t * 1.6 + Float(j)
                    let held = SIMD3(cos(angle) * 0.036, sin(angle) * 0.036, 0.02 * sin(t * 2.3 + Float(i) * 2)) + centre
                    quark.mesh.position = Kit.mix(place(quark.path, at: t), held, joined)
                }
            }
            for electron in electrons {
                let angle = electron.start + t * 2.2
                let held = electron.tilt.act(SIMD3(cos(angle) * electron.radius, 0, sin(angle) * electron.radius)) + electron.centre
                electron.sprite.position = Kit.mix(place(electron.path, at: t), held, caught)
                electron.sprite.isEnabled = now > 1.9
            }
            for name in names { name.isEnabled = now > 2.7 }
            // The universe cools as it grows.
            Kit.setGlow(heat, 0.055 * (1 - 0.85 * min(max(now / 3, 0), 1)))
        case .stars:
            for item in made {
                let f = (t / 7 + item.start).truncatingRemainder(dividingBy: 1)
                item.atom.position = item.way * (0.3 + 0.5 * f)
                item.atom.scale = SIMD3(repeating: 0.045 * max(min(1, f * 6, (1 - f) * 6), 0.01))
            }
        case .scale, .puzzles:
            break
        }
    }
}
