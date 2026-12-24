import RealityKit
import UIKit

private typealias V3 = SIMD3<Float>

// MARK: Timing helpers

private func smooth(_ x: Float) -> Float {
    let t = min(max(x, 0), 1)
    return t * t * (3 - 2 * t)
}

/// 0 before `a`, 1 after `b`, easing between.
private func ramp(_ x: Float, _ a: Float, _ b: Float) -> Float {
    smooth((x - a) / (b - a))
}

private func mix(_ a: Float, _ b: Float, _ t: Float) -> Float {
    a + (b - a) * t
}

private func mix(_ a: V3, _ b: V3, _ t: Float) -> V3 {
    a + (b - a) * t
}

/// The second of the film at which a chapter is this far through (0...1).
private func when(_ id: String, _ fraction: Float) -> Float {
    guard let chapter = Meditation.chapter(id: id) else { return 0 }
    return Float(chapter.start) + Float(chapter.length) * fraction
}

/// Values that change over time, given as keys of (time, values).
private struct Track {
    private let keys: [(time: Float, values: [Float])]
    /// Slopes at the keys for a flowing curve; nil for eased moves that rest at each key.
    private let tangents: [[Float]]?

    /// A flowing curve through the keys: it passes each one without stopping.
    static func curve(_ keys: [(Float, [Float])]) -> Track {
        let last = keys.count - 1
        let tangents = keys.indices.map { i -> [Float] in
            let a = keys[max(i - 1, 0)], b = keys[min(i + 1, last)]
            return a.1.indices.map { (b.1[$0] - a.1[$0]) / (b.0 - a.0) }
        }
        return Track(keys: keys.map { (time: $0.0, values: $0.1) }, tangents: tangents)
    }

    /// Keys joined by eased moves: it comes to rest at each one.
    static func steps(_ keys: [(Float, [Float])]) -> Track {
        Track(keys: keys.map { (time: $0.0, values: $0.1) }, tangents: nil)
    }

    private func segment(_ t: Float) -> Int {
        var i = 0
        while i < keys.count - 2 && t > keys[i + 1].time { i += 1 }
        return i
    }

    func callAsFunction(_ t: Float) -> [Float] {
        let last = keys.count - 1
        let i = segment(t)
        let (t0, p0) = keys[i], (t1, p1) = keys[i + 1]
        guard let tangents else {
            let u = smooth((t - t0) / (t1 - t0))
            return p0.indices.map { mix(p0[$0], p1[$0], u) }
        }
        if t <= keys[0].time { return keys[0].values }
        if t >= keys[last].time { return keys[last].values }
        let h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u
        let h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2
        return p0.indices.map { k in
            h00 * p0[k] + h10 * h * tangents[i][k] + h01 * p1[k] + h11 * h * tangents[i + 1][k]
        }
    }

    /// The first three values as a point.
    func point(_ t: Float) -> V3 {
        let values = self(t)
        return V3(values[0], values[1], values[2])
    }
}

// MARK: Building blocks

/// A ring of light that can be faded: flat, facing the camera when its holder does.
@MainActor
private final class LightRing {
    let holder = Entity()
    private let ring: ModelEntity
    private let colour: UIColor
    private var shown: Float = -1

    init(_ colour: V3, group: ModelSortGroup, order: Int32) {
        self.colour = UIColor(colour)
        ring = ModelEntity(mesh: LightRing.mesh, materials: [SceneAssets.glow(self.colour, alpha: 0.01)])
        ring.orientation = simd_quatf(angle: .pi / 2, axis: V3(1, 0, 0))
        ring.components.set(ModelSortGroupComponent(group: group, order: order))
        holder.addChild(ring)
        holder.isEnabled = false
    }

    private static let mesh = SceneAssets.annulus(inner: 0.94, outer: 1, segments: 96)

    func set(radius: Float, alpha: Float) {
        holder.isEnabled = alpha > 0.004
        guard holder.isEnabled else { return }
        holder.scale = V3(repeating: radius)
        guard abs(alpha - shown) > 0.004 else { return }
        shown = alpha
        var material = SceneAssets.glow(colour, alpha: CGFloat(min(alpha, 0.99)))
        material.faceCulling = .none
        material.writesDepth = false
        ring.model?.materials = [material]
    }
}

/// A point of light with a halo and rays. `group` faces the camera; `rays` can be turned, `halo` and `core` resized.
@MainActor
private struct LightPoint {
    let group = Entity()
    let rays = Entity()
    let halo: ModelEntity
    let core: ModelEntity
    let sorting = ModelSortGroup(depthPass: nil)

    init(core coreSize: Float, halo haloSize: Float, haloTint: V3? = nil, tint: V3, rayStrength: Float = 0.9, rays spokes: [(length: Float, thickness: Float)]) {
        halo = SceneAssets.glowSprite(size: haloSize, color: UIColor(haloTint ?? tint), strength: 0.55, falloff: 1.7)
        halo.components.set(ModelSortGroupComponent(group: sorting, order: 2))
        for (index, spoke) in spokes.enumerated() {
            let ray = MeditationStage.needle(length: spoke.length, thickness: spoke.thickness, tint,
                                             angle: .pi * Float(index) / Float(spokes.count), strength: rayStrength)
            ray.components.set(ModelSortGroupComponent(group: sorting, order: 3))
            rays.addChild(ray)
        }
        core = SceneAssets.glowSprite(size: coreSize, color: .white, strength: 1, falloff: 2.6, core: 1)
        core.components.set(ModelSortGroupComponent(group: sorting, order: 4))
        // A hair apart, nearest the camera last, so they are also drawn in this order by distance.
        rays.position.z = 0.0004
        core.position.z = 0.0008
        group.addChild(halo)
        group.addChild(rays)
        group.addChild(core)
    }
}

/// The guided meditation: a soul's journey from a quiet room, out past the planets and galaxies,
/// through a world of white light to Paramdham, and home again. The website's copy is
/// docs/js/scene/meditationStage.js.
///
/// The whole film is a function of one number, `time` (seconds). Six sets are built once: the house,
/// the solar system, the Milky Way, the far galaxies, the world of angels and Paramdham. Only one is
/// on show at a time. The camera always circles the middle of the stage; a set is slid and shrunk
/// under it (see `place`), which is how the journey covers such distances. Between sets the picture
/// dips through a veil of colour, which the screen draws over the scene (see `veil`).
@MainActor
final class MeditationStage: Stage {
    /// The film runs while this is true.
    var isPlaying = false
    /// Where the camera should be now. The screen passes it on to the controller.
    private(set) var pose = CameraPose(yaw: 0.5, pitch: 0.2, distance: 4.4)
    /// Goes up by one whenever the picture cuts to another set, so the camera can jump instead of gliding.
    private(set) var cuts = 0
    /// A colour to draw over the whole picture.
    private(set) var veil: (colour: SIMD3<Float>, alpha: Float) = (.zero, 1)

    /// Seconds into the film, 0...`Meditation.total`.
    var time: Double {
        get { Double(film) }
        set {
            film = Float(min(max(newValue, 0), Meditation.total))
            apply()
        }
    }

    var finished: Bool { film >= MeditationStage.total }

    private static let total = Float(Meditation.total)
    private var film: Float = 0
    private var clock: Float = 0
    private var scene = ""
    private var sets: [String: (set: Entity, extras: [Entity])] = [:]

    // What `apply` decides and `animate` draws.
    private var ripple: Float = 0
    private var inward: Float = 0
    private var full: Float = 0
    private var soulSize: Float = 0
    private var flow: Float = 0
    private var wave: Float = 0
    private var soulPlace = V3.zero
    private var glowShown: [ObjectIdentifier: Float] = [:]

    // The house and the meditator.
    private var lamp: ModelEntity!
    private var aura: ModelEntity!
    private var column: ModelEntity!
    private let chest = Entity()
    private var eyes: [ModelEntity] = []
    // Space.
    private var earth: BodyNode!
    private var orbitLines: [ModelEntity] = []
    private var orbitShown: Float = -1
    private var sunSpeck: ModelEntity!
    private var galaxy: GalaxyNode!
    private var galaxySpeck: ModelEntity!
    private var heroes: [GalaxyNode] = []
    // The worlds of light.
    private var angels: [(angel: Entity, home: V3, phase: Float)] = []
    private var souls: [(soul: ModelEntity, size: Float, phase: Float)] = []
    private var supreme: LightPoint!
    private var waves: [LightRing] = []
    private var beam: ModelEntity!
    private var drops: [(drop: ModelEntity, phase: Float)] = []
    // The travelling soul.
    private var soul: LightPoint!
    private var rings: [LightRing] = []
    private var inner: ModelEntity!

    // MARK: The script of the journey

    /// The point of light sits here on the meditator, in the house's own measurements.
    private static let forehead = V3(0, 0.688, 0.107)
    private static let head = V3(0, 0.6, 0)

    // Room shots: look-at x, y, z, then yaw, pitch, distance.
    private static let roomCamera = Track.steps([
        (when("sit", 0), [0, 0.45, 0, 0.5, 0.2, 4.4]),
        (when("sit", 0.75), [0, 0.4, 0, 0.14, 0.12, 2.35]),
        (when("light", 0.1), [0, 0.42, 0, 0.1, 0.1, 2.2]),
        (when("light", 0.55), [0, 0.6, 0.02, 0.04, 0.04, 0.8]),
        (when("light", 1), [0, 0.62, 0.03, 0, 0.03, 0.66]),
        (when("soul", 0.3), [0, 0.688, 0.107, 0, 0, 0.24]),
        (when("soul", 0.66), [0, 0.688, 0.107, 0, 0, 0.22]),
        (when("soul", 0.9), [0, 0.45, 0, -0.22, 0.1, 1.9]),
        (when("wish", 0.3), [0, 0.48, 0, -0.2, 0.06, 2.0]),
        (when("wish", 1), [0, 0.6, 0, -0.1, -0.02, 2.1]),
    ])
    private static let wakeCamera = Track.steps([
        (0, [0, 0.6, 0, -0.1, -0.02, 2.1]),
        (0.3, [0, 0.5, 0, 0.1, 0.06, 1.7]),
        (0.75, [0, 0.45, 0, 0.25, 0.12, 2.6]),
        (1, [0, 0.45, 0, 0.4, 0.2, 4.0]),
    ])

    // The journey is measured in `j`: 0 leaving the body, 1 the clouds, 2 the Moon's distance,
    // 3 the edge of the solar system, 4 the edge of the universe, 5 the far side of the world of
    // angels, 6 at rest in Paramdham. Going out, each chapter covers one step; coming back, `j` runs down.
    private static let returnKeys: [(time: Float, j: Float)] = [(0, 6), (7, 6), (13, 5), (21, 4), (28, 3), (34, 2), (40, 1), (51, 0)]

    private static func returnJourney(_ tau: Float) -> Float {
        let keys = returnKeys, last = keys.count - 1
        if tau >= keys[last].time { return 0 }
        var i = 0
        while i < keys.count - 2 && tau > keys[i + 1].time { i += 1 }
        var u = min(max((tau - keys[i].time) / (keys[i + 1].time - keys[i].time), 0), 1)
        // Set off and land gently.
        if i == 1 { u = u * u * (2 - u) }
        if i == last - 1 { u = 1 - (1 - u) * (1 - u) }
        return mix(keys[i].j, keys[i + 1].j, u)
    }

    // Leaving the body: where the soul is in the house, and the camera's yaw, pitch and distance.
    private static let leaveSoul = Track.curve([
        (0, [0, 0.688, 0.107]), (0.2, [0, 0.93, 0.03]), (0.45, [0, 1.6, 0]), (0.65, [0, 3, 0]), (0.85, [0, 7, 0]), (1, [0, 14, 0]),
    ])
    private static let leaveCamera = Track.curve([(0, [-0.1, -0.02, 2.1]), (0.45, [0, -0.03, 2.4]), (0.75, [0.2, 0.8, 2.3]), (1, [0.25, 1.1, 2.0])])

    // The solar system. Earth is on the far side of the Sun; the soul leaves it heading up and towards us.
    private static let earthPlace = V3(0.02, 0, -0.2442)
    private static let upward = V3(0.12, 0.5, 0.86)

    private static func fromEarth(_ height: Float, size: Float) -> [Float] {
        let p = earthPlace + upward * height
        return [p.x, p.y, p.z, log(size)]
    }

    // x, y, z and the log of the set's size at each moment: first away from Earth, then across the whole system.
    private static let solarPath = Track.curve([
        (0, fromEarth(0.03, size: 30)),
        (0.25, fromEarth(0.0485, size: 19)),
        (0.5, fromEarth(0.079, size: 12)),
        (0.75, fromEarth(0.128, size: 7.8)),
        (1, fromEarth(0.207, size: 5)),
        (1.25, [0.03, 0.2, 0.2, log(3.2)]),
        (1.5, [0, 0.36, 0.65, log(1.8)]),
        (1.7, [0, 0.7, 1.3, log(0.8)]),
        (1.85, [0, 1.6, 2.6, log(0.25)]),
        (2, [0, 4, 6.5, log(0.02)]),
    ])
    private static let solarCamera = Track.curve([(0, [0.2, 0.85, 1.6]), (1, [0.1, 0.72, 1.6]), (2, [0, 0.5, 1.6])])
    /// Where each planet waits, so that the soul passes them one after another.
    private static let planetSide: [String: Float] = ["mercury": 0.09, "venus": -0.13, "earth": 0.02, "mars": 0.12,
                                                      "jupiter": -0.19, "saturn": 0.22, "uranus": -0.26, "neptune": 0.24]

    private static let galaxyPath = Track.curve([
        (0, [0.45, 0.03, 0.3, log(1.8)]),
        (0.3, [0.42, 0.25, 0.55, log(1.5)]),
        (0.65, [0.25, 0.9, 1.4, log(0.8)]),
        (1, [0.1, 3, 4.6, log(0.06)]),
    ])
    private static let cosmosPath = Track.curve([
        (0, [0, 0, -0.2, log(5)]),
        (0.4, [0, 0.15, 0.5, log(2.4)]),
        (0.75, [0, 0.5, 1.6, log(0.9)]),
        (1, [0, 1.2, 3.6, log(0.22)]),
    ])

    // Paramdham: the Supreme Soul, where the visiting soul comes to rest, and the point the camera holds between them.
    private static let supremePlace = V3(0, 1.2, 0)
    private static let seat = V3(0, -0.35, 0.25)
    private static let between = V3(0, 0.2, 0.1)
    private static let arrival = Track.curve([(0, [0, -4.2, 3]), (0.4, [0, -1.6, 1.2]), (0.75, [0, -0.35, 0.25]), (1, [0, -0.35, 0.25])])
    private static let arrivalCamera = Track.curve([(0, [0, 0.1, 1.6]), (0.5, [0, -0.15, 1.9]), (1, [0, -0.08, 2.5])])

    /// The colour the picture passes through between one set and the next, by `j`.
    private static let veils: [(at: Float, up: Float, hold: Float, down: Float, colour: V3)] = [
        (1, 0.05, 0.012, 0.07, V3(0.8, 0.85, 0.95)),       // clouds
        (3, 0.04, 0.008, 0.035, V3(0.01, 0.012, 0.04)),    // the dark between the stars
        (3.5, 0.03, 0.008, 0.03, V3(0.01, 0.012, 0.04)),
        (4, 0.09, 0.02, 0.1, V3(1, 1, 1)),                 // into the white light
        (5, 0.07, 0.02, 0.09, V3(1, 0.9, 0.65)),           // into the golden red light
    ]

    private static func veilColour(at j: Float) -> (colour: V3, alpha: Float) {
        var result = (colour: veils[0].colour, alpha: Float(0))
        for veil in veils {
            let x = j - veil.at
            let alpha: Float
            if x < -veil.hold {
                alpha = 1 - smooth((-veil.hold - x) / veil.up)
            } else if x <= veil.hold {
                alpha = 1
            } else {
                alpha = 1 - smooth((x - veil.hold) / veil.down)
            }
            if alpha > result.alpha { result = (veil.colour, alpha) }
        }
        return result
    }

    // MARK: Colours and shapes

    private static let skin = V3(0.8, 0.58, 0.44), cloth = V3(0.8, 0.8, 0.82), hair = V3(0.1, 0.08, 0.07), dark = V3(0.12, 0.08, 0.07)
    private static let soulWhite = V3(0.92, 0.96, 1), warmWhite = V3(1, 0.96, 0.84)
    private static let unitBox = MeshResource.generateBox(size: 1)

    /// A ball squashed or stretched to the given half-sizes.
    private static func blob(_ size: V3, _ colour: V3, shine: Float = 0.15, at position: V3) -> ModelEntity {
        let entity = QuantumKit.ball(1, colour, shine: shine)
        entity.scale = size
        entity.position = position
        return entity
    }

    /// An unlit box, for things that give off their own light.
    private static func panel(_ size: V3, _ colour: V3, at position: V3) -> ModelEntity {
        let entity = ModelEntity(mesh: unitBox, materials: [SceneAssets.glow(UIColor(colour))])
        entity.scale = size
        entity.position = position
        return entity
    }

    private static func placed(_ entity: Entity, _ x: Float, _ y: Float, _ z: Float) -> Entity {
        entity.position = V3(x, y, z)
        return entity
    }

    /// An arm or a leg: a rod with rounded ends.
    private static func limb(_ parent: Entity, from: V3, to: V3, radius: Float, _ colour: V3) {
        parent.addChild(QuantumKit.placeRod(QuantumKit.rod(colour, shine: 0.15), from: from, to: to, thickness: radius))
        for end in [from, to] {
            let joint = QuantumKit.ball(radius, colour, shine: 0.15)
            joint.position = end
            parent.addChild(joint)
        }
    }

    /// A soft glow stretched into a needle of light.
    fileprivate static func needle(length: Float, thickness: Float, _ colour: V3, angle: Float, strength: Float = 0.9) -> ModelEntity {
        let sprite = SceneAssets.glowSprite(size: 1, color: UIColor(colour), strength: strength, falloff: 2.2, core: 0.8)
        sprite.scale = V3(length, thickness, 1)
        sprite.orientation = simd_quatf(angle: angle, axis: V3(0, 0, 1))
        return sprite
    }

    /// The inside of a huge ball of one colour: the sky of a world of light.
    private static func worldOfLight(_ colour: V3) -> ModelEntity {
        var material = UnlitMaterial(color: UIColor(colour))
        material.faceCulling = .front
        return ModelEntity(mesh: .generateSphere(radius: 45), materials: [material])
    }

    private static func points(_ stars: [(position: V3, size: Float)], _ colour: V3) -> ModelEntity {
        var material = UnlitMaterial(color: UIColor(colour))
        material.faceCulling = .none
        return ModelEntity(mesh: SceneAssets.starCloud(stars), materials: [material])
    }

    /// A camera-facing glow added to a set.
    @discardableResult
    private func spark(_ parent: Entity, size: Float, _ colour: V3, strength: Float, falloff: Float, core: Float = 0, at position: V3 = .zero) -> ModelEntity {
        let sprite = QuantumKit.spark(self, size: size, colour, strength: strength, falloff: falloff, core: core)
        sprite.position = position
        parent.addChild(sprite)
        return sprite
    }

    /// Change how strongly a glow shines, and hide it when it is out. Does nothing when little has changed.
    private func glow(_ sprite: ModelEntity, _ strength: Float) {
        sprite.isEnabled = strength > 0.01
        let key = ObjectIdentifier(sprite)
        if let shown = glowShown[key], abs(shown - strength) < 0.003 { return }
        glowShown[key] = strength
        QuantumKit.setGlow(sprite, strength)
    }

    // MARK: Building the sets

    override init() {
        super.init()
        defaultPose = pose
        distanceRange = 0.15...6
        buildHome()
        buildSolar()
        buildGalaxy()
        buildCosmos()
        buildAngels()
        buildParamdham()
        buildSoul()
        apply()
    }

    private func addSet(_ name: String, extras: [Entity] = []) -> Entity {
        let set = Entity()
        set.isEnabled = false
        root.addChild(set)
        for extra in extras {
            extra.isEnabled = false
            root.addChild(extra)
        }
        sets[name] = (set, extras)
        return set
    }

    /// Show one set and hide the rest.
    private func use(_ name: String) {
        guard name != scene else { return }
        scene = name
        cuts += 1
        for (key, value) in sets {
            value.set.isEnabled = key == name
            for extra in value.extras { extra.isEnabled = key == name }
        }
    }

    /// Slide and resize a set so that its point `anchor` is at the middle of the stage.
    /// `drift` lowers the set in the picture, so that what the soul has left behind shows beneath it.
    private func place(_ name: String, size: Float, anchor: V3, drift: Float = 0) {
        guard let set = sets[name]?.set else { return }
        set.scale = V3(repeating: size)
        set.position = -anchor * size + V3(0, -0.44, 0.26) * drift
    }

    private func buildHome() {
        typealias Kit = QuantumKit
        let place = MeditationStage.placed
        let home = addSet("home")
        var generator = SeededGenerator(seed: 31)
        func random() -> Float { Float(generator.next()) }

        // The land at night, a garden, and the lights of the town.
        home.addChild(place(Kit.cylinder(radius: 40, height: 0.02, V3(0.03, 0.065, 0.045), shine: 0), 0, -0.06, 0))
        home.addChild(place(Kit.cylinder(radius: 2.3, height: 0.02, V3(0.06, 0.15, 0.075), shine: 0), 0, -0.045, 0))
        home.addChild(place(Kit.box(V3(0.5, 0.012, 1.7), V3(0.36, 0.31, 0.24), shine: 0), 0, -0.03, 1.55))
        var lights: [(position: V3, size: Float)] = []
        for _ in 0..<420 {
            let reach = 5 + 33 * random().squareRoot(), angle = random() * 2 * .pi
            lights.append((V3(cos(angle) * reach, 0.02, sin(angle) * reach), 0.03 + 0.05 * random()))
        }
        home.addChild(MeditationStage.points(lights, V3(1, 0.8, 0.5)))

        // Neighbours' houses and trees.
        for i in 0..<9 {
            let angle = 0.5 + Float(i) * 0.7 + 0.3 * random(), reach = 2.9 + 1.9 * random()
            let wide = 0.8 + 0.5 * random(), tall = 0.6 + 0.3 * random(), deep = 0.7 + 0.4 * random()
            let house = Entity()
            house.addChild(place(Kit.box(V3(wide, tall, deep), V3(0.2, 0.19, 0.2), shine: 0), 0, tall / 2, 0))
            house.addChild(place(Kit.box(V3(wide + 0.1, 0.05, deep + 0.1), V3(0.16, 0.1, 0.09), shine: 0), 0, tall + 0.025, 0))
            house.addChild(MeditationStage.panel(V3(0.16, 0.18, 0.012), V3(1, 0.8, 0.42), at: V3(wide * 0.2, tall * 0.55, deep / 2 + 0.004)))
            house.position = V3(cos(angle) * reach, -0.05, -sin(angle) * reach)
            house.orientation = simd_quatf(angle: random() * 0.6 - 0.3, axis: V3(0, 1, 0))
            home.addChild(house)
        }
        for i in 0..<14 {
            let angle = Float(i) * 0.449 + 0.2 * random(), reach = 1.45 + 1.4 * random(), tall = 0.5 + 0.5 * random()
            // Keep the view from the front of the house clear.
            if sin(angle) < -0.55 && reach < 2.4 { continue }
            let tree = Entity()
            tree.addChild(place(Kit.cylinder(radius: 0.035, height: tall * 0.4, V3(0.2, 0.13, 0.08), shine: 0), 0, tall * 0.2, 0))
            tree.addChild(place(Kit.cone(radius: tall * 0.3, height: tall * 0.8, V3(0.05, 0.17, 0.08), shine: 0), 0, tall * 0.7, 0))
            tree.position = V3(cos(angle) * reach, -0.05, -sin(angle) * reach)
            home.addChild(tree)
        }

        // The house: open at the front, like a doll's house, with a flat roof.
        let wall = V3(0.78, 0.7, 0.58), wood = V3(0.42, 0.27, 0.16)
        home.addChild(place(Kit.box(V3(1.74, 0.04, 1.54), wood, shine: 0.1), 0, -0.02, -0.05))
        home.addChild(place(Kit.box(V3(1.74, 1.0, 0.05), wall, shine: 0), 0, 0.5, -0.8))
        home.addChild(place(Kit.box(V3(0.05, 1.0, 1.54), wall, shine: 0), -0.845, 0.5, -0.05))
        home.addChild(place(Kit.box(V3(0.05, 1.0, 1.54), wall, shine: 0), 0.845, 0.5, -0.05))
        home.addChild(place(Kit.box(V3(1.94, 0.06, 1.74), V3(0.56, 0.27, 0.17), shine: 0), 0, 1.03, -0.05))
        // A window on the night.
        home.addChild(MeditationStage.panel(V3(0.44, 0.5, 0.012), V3(0.16, 0.24, 0.5), at: V3(0.42, 0.6, -0.772)))
        let bars: [(size: V3, at: V3)] = [
            (V3(0.5, 0.03, 0.02), V3(0.42, 0.6, -0.768)), (V3(0.03, 0.56, 0.02), V3(0.42, 0.6, -0.768)),
            (V3(0.5, 0.03, 0.02), V3(0.42, 0.865, -0.768)), (V3(0.5, 0.03, 0.02), V3(0.42, 0.335, -0.768)),
            (V3(0.03, 0.56, 0.02), V3(0.185, 0.6, -0.768)), (V3(0.03, 0.56, 0.02), V3(0.655, 0.6, -0.768)),
        ]
        for bar in bars { home.addChild(MeditationStage.panel(bar.size, wood, at: bar.at)) }
        home.addChild(place(Kit.dot(0.035, V3(0.95, 0.95, 0.85)), 0.52, 0.72, -0.765))
        // A rug, a lamp on a little table, and a plant.
        home.addChild(place(Kit.cylinder(radius: 0.52, height: 0.012, V3(0.5, 0.13, 0.16), shine: 0), 0, 0.006, 0.02))
        home.addChild(place(Kit.cylinder(radius: 0.4, height: 0.014, V3(0.62, 0.42, 0.2), shine: 0), 0, 0.007, 0.02))
        home.addChild(place(Kit.box(V3(0.18, 0.22, 0.18), wood, shine: 0.2), -0.6, 0.11, -0.52))
        home.addChild(place(Kit.dot(0.03, V3(1, 0.86, 0.55)), -0.6, 0.27, -0.52))
        lamp = spark(home, size: 0.7, V3(1, 0.72, 0.36), strength: 0.42, falloff: 1.8, at: V3(-0.6, 0.27, -0.5))
        home.addChild(place(Kit.cylinder(radius: 0.07, height: 0.11, V3(0.5, 0.26, 0.18), shine: 0.1), 0.62, 0.055, -0.55))
        let leaves: [(x: Float, z: Float, lean: Float)] = [(0, 0, 0), (0.04, 0.02, 0.35), (-0.04, -0.01, -0.35)]
        for leaf in leaves {
            let cone = place(Kit.cone(radius: 0.05, height: 0.3, V3(0.1, 0.36, 0.16), shine: 0.2), 0.62 + leaf.x, 0.25, -0.55 + leaf.z)
            cone.orientation = simd_quatf(angle: leaf.lean, axis: V3(0, 0, 1))
            home.addChild(cone)
        }

        // Thin clouds high above the roof.
        for _ in 0..<9 {
            let cloud = SceneAssets.glowDisc(size: 2.2 + 2.4 * random(), color: UIColor(V3(0.8, 0.85, 0.98)), strength: 0.5, falloff: 1.4)
            cloud.position = V3(4 * random() - 2, 8 + 5 * random(), 4 * random() - 2)
            home.addChild(cloud)
        }

        buildFigure(in: home)
    }

    /// Someone sitting cross-legged on a cushion, in plain white clothes.
    private func buildFigure(in home: Entity) {
        let skin = MeditationStage.skin, cloth = MeditationStage.cloth
        let blob = MeditationStage.blob, limb = MeditationStage.limb
        let figure = Entity()
        figure.position.y = 0.06
        home.addChild(MeditationStage.placed(QuantumKit.cylinder(radius: 0.27, height: 0.06, V3(0.3, 0.27, 0.6), shine: 0.1), 0, 0.03, 0))

        // Legs, crossed in front.
        figure.addChild(blob(V3(0.165, 0.078, 0.15), cloth, 0.15, V3(0, 0.1, 0.02)))
        for side: Float in [-1, 1] {
            limb(figure, V3(side * 0.07, 0.1, 0.04), V3(side * 0.215, 0.085, 0.17), 0.058, cloth)
            limb(figure, V3(side * 0.215, 0.075, 0.17), V3(-side * 0.05, 0.06, 0.24), 0.047, cloth)
            figure.addChild(blob(V3(0.04, 0.022, 0.03), skin, 0.25, V3(-side * 0.09, 0.05, 0.255)))
        }

        // Body and arms; the hands rest in the lap.
        chest.addChild(blob(V3(0.127, 0.19, 0.097), cloth, 0.15, V3(0, 0.3, 0)))
        chest.addChild(blob(V3(0.168, 0.06, 0.088), cloth, 0.15, V3(0, 0.42, 0)))
        figure.addChild(chest)
        for side: Float in [-1, 1] {
            limb(figure, V3(side * 0.162, 0.415, 0), V3(side * 0.207, 0.245, 0.035), 0.043, cloth)
            limb(figure, V3(side * 0.207, 0.245, 0.035), V3(side * 0.05, 0.155, 0.165), 0.037, cloth)
            figure.addChild(blob(V3(0.045, 0.022, 0.034), skin, 0.25, V3(side * 0.02, 0.147 + (side > 0 ? 0.012 : 0), 0.182)))
        }

        // Head.
        let head = Entity()
        head.addChild(MeditationStage.placed(QuantumKit.cylinder(radius: 0.034, height: 0.07, skin, shine: 0.25), 0, 0.485, 0))
        head.addChild(blob(V3(0.082, 0.094, 0.086), skin, 0.25, V3(0, 0.585, 0.005)))
        head.addChild(blob(V3(0.089, 0.086, 0.093), MeditationStage.hair, 0.35, V3(0, 0.612, -0.014)))
        for side: Float in [-1, 1] {
            head.addChild(blob(V3(0.014, 0.022, 0.016), skin, 0.25, V3(side * 0.083, 0.58, 0)))
        }
        head.addChild(blob(V3(0.011, 0.014, 0.012), skin, 0.25, V3(0, 0.57, 0.09)))
        head.addChild(blob(V3(0.02, 0.0032, 0.004), V3(0.5, 0.2, 0.18), 0, V3(0, 0.543, 0.079)))
        for side: Float in [-1, 1] {
            let eye = blob(V3(0.014, 0.012, 0.006), MeditationStage.dark, 0.5, V3(side * 0.031, 0.589, 0.079))
            head.addChild(eye)
            eyes.append(eye)
        }
        figure.addChild(head)
        home.addChild(figure)

        // The glow of a soul at peace, and the way up.
        aura = spark(home, size: 1.7, MeditationStage.warmWhite, strength: 0.4, falloff: 1.5, at: V3(0, 0.46, -0.14))
        column = spark(home, size: 1, MeditationStage.warmWhite, strength: 0.5, falloff: 1.6, at: V3(0, 2.5, 0))
        column.scale = V3(0.3, 3.6, 1)
    }

    private func buildSolar() {
        let solar = addSet("solar")
        let sun = addSun(radius: CelestialBody.sun.radius)
        solar.addChild(sun.root)
        for body in CelestialBody.planets {
            let node = BodyNode(body: body)
            bodies.append(node)
            solar.addChild(node.root)
            let x = MeditationStage.planetSide[body.id] ?? 0
            let z = (body.orbitRadius * body.orbitRadius - x * x).squareRoot()
            node.root.position = V3(x, 0, body.id == "earth" ? -z : z)
            orbitLines.append(addOrbitLine(radius: body.orbitRadius, to: solar))
            if body.id == "earth" {
                earth = node
                let moon = BodyNode(body: .moon)
                bodies.append(moon)
                node.root.addChild(moon.root)
                moon.root.position = V3(-0.035, 0.004, 0.022)
            }
        }
        // From far away the whole solar system is one speck of light.
        sunSpeck = spark(solar, size: 1, V3(1, 0.92, 0.72), strength: 1, falloff: 3, core: 1)
    }

    private func buildGalaxy() {
        let set = addSet("galaxy")
        galaxy = GalaxyNode(kind: .spiral, radius: 1, stars: 5200, seed: 7)
        set.addChild(galaxy.root)
        billboards += galaxy.billboards
        galaxySpeck = spark(set, size: 1, V3(0.86, 0.9, 1), strength: 1, falloff: 3, core: 1)
    }

    private func buildCosmos() {
        let set = addSet("cosmos")
        var generator = SeededGenerator(seed: 404)
        func random() -> Float { Float(generator.next()) }
        func inBall(_ reach: Float) -> V3 {
            let z = random() * 2 - 1, angle = random() * 2 * .pi, flat = (1 - z * z).squareRoot()
            return V3(flat * cos(angle), z, flat * sin(angle)) * (reach * cbrt(random()))
        }
        // Galaxies beyond counting, each one a dot from here.
        for tint in [V3(0.78, 0.86, 1), V3(1, 0.93, 0.78), V3(1, 0.8, 0.62)] {
            let dots = (0..<340).map { _ in (position: inBall(1), size: Float(0.0015) + 0.003 * random()) }
            set.addChild(MeditationStage.points(dots, tint))
        }
        // A few near enough to show their shapes.
        let kinds: [GalaxyNode.Kind] = [.spiral, .barred, .spiral, .irregular, .spiral, .barred, .spiral, .irregular, .spiral]
        for (index, kind) in kinds.enumerated() {
            let hero = GalaxyNode(kind: kind, radius: 0.06 + 0.06 * random(), stars: 260, seed: UInt64(50 + index))
            let side: Float = index % 2 == 1 ? 1 : -1
            hero.root.position = V3(side * (0.17 + 0.22 * random()), -0.08 - 0.25 * random(), -0.35 + Float(index) * 0.16)
            let lean = simd_quatf(angle: 0.4 + 1.2 * random(), axis: V3(1, 0, 0))
            hero.root.orientation = lean * simd_quatf(angle: random() * 3, axis: V3(0, 1, 0))
            set.addChild(hero.root)
            billboards += hero.billboards
            heroes.append(hero)
        }
        spark(set, size: 3.4, V3(0.6, 0.66, 1), strength: 0.16, falloff: 1.5)
    }

    private func buildAngels() {
        let sky = MeditationStage.worldOfLight(V3(0.4, 0.52, 0.88))
        let pools = Entity()
        let set = addSet("angels", extras: [sky, pools])
        var generator = SeededGenerator(seed: 77)
        func random() -> Float { Float(generator.next()) }

        // Pools of brighter light all around.
        let tints = [V3(1, 1, 1), V3(1, 0.97, 0.88), V3(0.95, 0.93, 1), V3(1, 1, 1), V3(0.93, 0.97, 1), V3(1, 0.94, 0.96)]
        for (index, tint) in tints.enumerated() {
            let angle = Float(index) * 1.05 + 0.4, lift = Float(index % 3 - 1) * 9
            // Softer than on the website, where glows add their light instead of covering what is behind.
            spark(pools, size: 30, tint, strength: index % 2 == 1 ? 0.16 : 0.26, falloff: 1.5, at: V3(sin(angle) * 24, lift, -cos(angle) * 24))
        }
        spark(pools, size: 30, V3(1, 1, 1), strength: 0.5, falloff: 1.5, at: V3(0, 5, -22))

        // The angels, on either side of the way through.
        for i in 0..<12 {
            let side: Float = i % 2 == 1 ? 1 : -1
            let home = V3(side * (0.34 + 0.4 * random()), -0.45 + 0.9 * random(), -0.3 + Float(i) * 0.62 + 0.2 * random())
            let angel = buildAngel(size: 0.85 + 0.4 * random())
            angel.position = home
            set.addChild(angel)
            billboards.append(angel)
            angels.append((angel, home, random() * 6.28))
        }
        let motes = (0..<260).map { _ in
            (position: V3(3 * random() - 1.5, 2.4 * random() - 1.2, -2 + 11 * random()), size: Float(0.003) + 0.006 * random())
        }
        set.addChild(MeditationStage.points(motes, V3(1, 0.96, 0.8)))
    }

    /// A being of light: robe, head, wings and a golden halo. It is flat and always faces the camera.
    private func buildAngel(size: Float) -> Entity {
        let angel = Entity()
        let sorting = ModelSortGroup(depthPass: nil)
        let white = V3(1, 1, 1)
        func part(_ wide: Float, _ tall: Float, x: Float, y: Float, turn: Float = 0, strength: Float, falloff: Float, core: Float = 0, order: Int32) {
            let sprite = SceneAssets.glowSprite(size: 1, color: UIColor(white), strength: strength, falloff: falloff, core: core)
            sprite.scale = V3(wide, tall, 1)
            sprite.position = V3(x, y, Float(order) * 0.0005)
            sprite.orientation = simd_quatf(angle: turn, axis: V3(0, 0, 1))
            sprite.components.set(ModelSortGroupComponent(group: sorting, order: order))
            angel.addChild(sprite)
        }
        part(1.15, 1.15, x: 0, y: 0.02, strength: 0.5, falloff: 1.6, order: 1)
        for side: Float in [-1, 1] {
            part(0.46, 0.17, x: side * 0.21, y: 0.14, turn: side * 0.62, strength: 0.95, falloff: 1.3, core: 0.7, order: 2)
            part(0.32, 0.12, x: side * 0.18, y: 0.02, turn: side * 0.3, strength: 0.85, falloff: 1.3, core: 0.6, order: 2)
        }
        part(0.26, 0.56, x: 0, y: -0.07, strength: 1, falloff: 1.25, core: 1, order: 3)
        part(0.135, 0.135, x: 0, y: 0.25, strength: 1, falloff: 1.7, core: 1, order: 4)
        let halo = ModelEntity(mesh: SceneAssets.annulus(inner: 0.05, outer: 0.062, segments: 48),
                               materials: [SceneAssets.line(UIColor(V3(1, 0.82, 0.36)))])
        halo.orientation = simd_quatf(angle: 1.25, axis: V3(1, 0, 0))
        halo.position = V3(0, 0.345, 0.003)
        angel.addChild(halo)
        angel.scale = V3(repeating: size)
        return angel
    }

    private func buildParamdham() {
        let sky = MeditationStage.worldOfLight(V3(0.5, 0.03, 0.015))
        let pools = Entity()
        let set = addSet("paramdham", extras: [sky, pools])
        let place = MeditationStage.supremePlace
        var generator = SeededGenerator(seed: 108)
        func random() -> Float { Float(generator.next()) }

        // Deep red light everywhere, glowing warmer around the Supreme Soul.
        let tints = [V3(1, 0.12, 0.03), V3(0.85, 0.06, 0.02), V3(1, 0.18, 0.04), V3(0.7, 0.04, 0.02), V3(0.95, 0.1, 0.03), V3(0.9, 0.14, 0.03)]
        for (index, tint) in tints.enumerated() {
            let angle = Float(index) * 1.05 + 0.2, lift = Float(index % 3 - 1) * 10
            spark(pools, size: 36, tint, strength: 0.45, falloff: 1.5, at: V3(sin(angle) * 24, lift, -cos(angle) * 24))
        }
        spark(set, size: 12, V3(1, 0.3, 0.06), strength: 0.4, falloff: 1.5, at: V3(0, 1.5, -5))
        spark(set, size: 4.5, V3(1, 0.6, 0.18), strength: 0.5, falloff: 1.7, at: V3(place.x, place.y, -1.2))
        // The edge of the realm, far below: clouds of gold, where the red light meets the white.
        let gold = [V3(1, 0.78, 0.2), V3(1, 0.9, 0.5), V3(1, 0.66, 0.12), V3(1, 0.84, 0.35), V3(1, 0.72, 0.16)]
        for (index, tint) in gold.enumerated() {
            let angle = Float(index) * 1.26 + 0.5, reach: Float = index == 0 ? 0 : 5.5
            spark(set, size: 11, tint, strength: 0.8, falloff: 1.5,
                  at: V3(sin(angle) * reach, -7.5 - Float(index % 2) * 1.5, 1 - cos(angle) * reach))
        }

        // All the souls, like a tree of tiny stars spreading out below the Supreme Soul.
        var far: [(position: V3, size: Float)] = []
        for i in 0..<330 {
            let y = -1.9 + 2.75 * random()
            let reach = (0.22 + (place.y - y) * 0.72) * random().squareRoot(), angle = random() * 2 * .pi
            let position = V3(cos(angle) * reach, y, sin(angle) * reach * 0.8 - 0.5)
            // Keep the way between the visiting soul and the Supreme Soul clear.
            if abs(position.x) < 0.2 && position.z > -0.35 { continue }
            if i % 9 == 0 {
                let size = 0.055 + 0.04 * random()
                let soul = spark(set, size: size, V3(1, 0.8, 0.4), strength: 1, falloff: 2.6, core: 0.8, at: position)
                souls.append((soul, size, random() * 6.28))
            } else {
                far.append((position, 0.006 + 0.008 * random()))
            }
        }
        set.addChild(MeditationStage.points(far, V3(1, 0.74, 0.3)))

        // The Supreme Soul: a point of pure white light in a soft round glow, radiant and still.
        supreme = LightPoint(core: 0.22, halo: 1.5, haloTint: V3(1, 0.93, 0.7), tint: V3(1, 0.98, 0.9), rayStrength: 0.45,
                             rays: [(1.5, 0.035), (0.8, 0.025), (1.1, 0.03), (0.8, 0.025), (1.5, 0.035), (0.8, 0.025), (1.1, 0.03), (0.8, 0.025)])
        supreme.group.position = place
        set.addChild(supreme.group)
        billboards.append(supreme.group)
        for _ in 0..<3 {
            let ring = LightRing(V3(1, 0.95, 0.78), group: supreme.sorting, order: 1)
            supreme.group.addChild(ring.holder)
            waves.append(ring)
        }

        // Light flowing down to the visiting soul.
        beam = spark(set, size: 1, MeditationStage.warmWhite, strength: 0.5, falloff: 1.5)
        for index in 0..<9 {
            let drop = spark(set, size: 0.1, V3(1, 0.98, 0.88), strength: 1, falloff: 2.4, core: 1)
            drops.append((drop, Float(index) / 9))
        }
    }

    private func buildSoul() {
        soul = LightPoint(core: 0.055, halo: 0.36, tint: MeditationStage.soulWhite, rays: [(0.62, 0.02), (0.3, 0.013), (0.62, 0.02), (0.3, 0.013)])
        root.addChild(soul.group)
        billboards.append(soul.group)
        for _ in 0..<3 {
            let ring = LightRing(MeditationStage.soulWhite, group: soul.sorting, order: 1)
            soul.group.addChild(ring.holder)
            rings.append(ring)
        }
        // Looking inwards: the outside world dims behind the soul's light. Drawn over the room, under the light.
        inner = ModelEntity(mesh: .generatePlane(width: 1, height: 1), materials: [MeditationStage.dimming(0)])
        inner.scale = V3(repeating: 60)
        inner.components.set(ModelSortGroupComponent(group: soul.sorting, order: 0))
        inner.isEnabled = false
        root.addChild(inner)
        billboards.append(inner)
    }

    private static func dimming(_ opacity: Float) -> UnlitMaterial {
        var material = UnlitMaterial(color: UIColor(V3(0.015, 0.02, 0.07)))
        material.blending = .transparent(opacity: .init(floatLiteral: opacity))
        material.readsDepth = false
        material.writesDepth = false
        material.faceCulling = .none
        return material
    }

    // MARK: The film

    override func update(dt: Float) {
        clock += dt
        if isPlaying {
            film = min(MeditationStage.total, film + dt)
            if film >= MeditationStage.total { isPlaying = false }
        }
        apply()
    }

    private func apply() {
        let chapter = Meditation.chapter(at: Double(film))
        let tau = film - Float(chapter.start)
        let f = min(max(tau / Float(chapter.length), 0), 1)
        veil = (.zero, 0)
        ripple = 0
        inward = 0
        // The soul comes away from the Supreme Soul brighter than it arrived.
        let stay = when("supreme", 0)
        full = ramp(film, stay + 23, stay + 130)

        switch chapter.id {
        case "leave": journey(f)
        case "earth": journey(1 + f)
        case "planets": journey(2 + f)
        case "stars": journey(3 + f)
        case "angels": journey(4 + f)
        case "home": journey(5 + f)
        case "supreme": paramdham(1, tau: tau, chapter: chapter)
        case "return": journey(MeditationStage.returnJourney(tau))
        case "awake": wake(tau, f)
        default: room()
        }
        // The picture fades in at the very start.
        let opening = 1 - ramp(film, 0.2, 2.6)
        if opening > veil.alpha { veil = (.zero, opening) }
        animate()
    }

    /// Put the soul's light at a place on the stage, at a size (1 = as it is in flight).
    private func showSoul(at position: V3, size: Float) {
        soul.group.isEnabled = size > 0.003
        soul.group.position = position
        soulSize = size
    }

    /// How the meditator looks: eyes 0 closed to 1 open, and the strength of the glow around them and of the way up.
    private func showFigure(eyes open: Float, aura auraStrength: Float, column columnStrength: Float) {
        for eye in eyes { eye.scale.y = 0.0028 + 0.0092 * open }
        glow(aura, 0.4 * auraStrength)
        glow(column, 0.5 * columnStrength)
    }

    /// Sitting, finding the light within, and wishing to go home.
    private func room() {
        use("home")
        let shot = MeditationStage.roomCamera(film)
        let look = V3(shot[0], shot[1], shot[2])
        place("home", size: 1, anchor: look)
        pose = CameraPose(yaw: shot[3], pitch: shot[4], distance: shot[5])

        let star = ramp(film, when("light", 0.28), when("light", 0.6))
        let fading = 1 - 0.8 * ramp(film, when("soul", 0.68), when("soul", 0.9))
        let looking = ramp(film, when("soul", 0.08), when("soul", 0.32)) * fading
        let auraStrength = ramp(film, when("soul", 0.6), when("soul", 0.95))
        showFigure(eyes: 1 - ramp(film, when("sit", 0.55), when("sit", 0.68)), aura: auraStrength,
                   column: ramp(film, when("wish", 0.35), when("wish", 0.9)))
        showSoul(at: MeditationStage.forehead - look, size: 0.38 * star * (1 + 0.5 * looking))
        ripple = max(looking, 0.5 * auraStrength)
        inward = looking
        glow(lamp, 0.42 * (1 - 0.6 * looking))
    }

    /// Back in the body: the eyes open.
    private func wake(_ tau: Float, _ f: Float) {
        use("home")
        let shot = MeditationStage.wakeCamera(f)
        let look = V3(shot[0], shot[1], shot[2])
        place("home", size: 1, anchor: look)
        pose = CameraPose(yaw: shot[3], pitch: shot[4], distance: shot[5])
        showFigure(eyes: ramp(tau, 14.5, 17.5), aura: 0.75, column: 0)
        showSoul(at: MeditationStage.forehead - look, size: 0.38 * (1 - 0.35 * ramp(tau, 16, 30)))
        glow(lamp, 0.42)
    }

    /// Any moment of the flight, out or back.
    private func journey(_ j: Float) {
        veil = MeditationStage.veilColour(at: j)
        if j < 1 {
            leave(j)
        } else if j < 3 {
            solar(j - 1)
        } else if j < 3.5 {
            milkyWay((j - 3) * 2)
        } else if j < 4 {
            farGalaxies((j - 3.5) * 2)
        } else if j < 5 {
            amongAngels(j - 4)
        } else {
            paramdham(min(j - 5, 1))
        }
    }

    private func leave(_ f: Float) {
        use("home")
        let place = MeditationStage.leaveSoul.point(f)
        // The camera lets go of the body and follows the soul.
        let anchor = mix(MeditationStage.head, place, smooth(f / 0.22))
        let size = exp(log(0.3) * ramp(f, 0.5, 1))
        self.place("home", size: size, anchor: anchor)
        let shot = MeditationStage.leaveCamera(f)
        pose = CameraPose(yaw: shot[0], pitch: shot[1], distance: shot[2])
        showFigure(eyes: 0, aura: 1 - 0.7 * ramp(f, 0, 0.3), column: 1 - ramp(f, 0.1, 0.4))
        showSoul(at: (place - anchor) * size, size: mix(0.38, 1, ramp(f, 0, 0.5)))
        glow(lamp, 0.42)
    }

    private func solar(_ g: Float) {
        use("solar")
        let path = MeditationStage.solarPath(g)
        let size = exp(path[3])
        place("solar", size: size, anchor: V3(path[0], path[1], path[2]), drift: ramp(g, 1.4, 1.95))
        let shot = MeditationStage.solarCamera(g)
        pose = CameraPose(yaw: shot[0], pitch: shot[1], distance: shot[2])
        showSoul(at: .zero, size: 1)

        // The paths of the planets come into view from far enough away.
        let lines = 1 - ramp(size, 1.2, 3.2)
        if abs(lines - orbitShown) > 0.01 {
            orbitShown = lines
            let material = SceneAssets.glow(UIColor(white: 0.56, alpha: 1), alpha: CGFloat(0.55 * lines))
            for line in orbitLines {
                line.isEnabled = lines > 0.02
                line.model?.materials = [material]
            }
        }
        sunSpeck.scale = V3(repeating: 0.07 / size)
        glow(sunSpeck, 1 - ramp(size, 0.08, 0.4))
        // Close to Earth the Sun's glow would fill the whole sky; draw it in as the Sun comes near.
        sun?.corona.scale = V3(repeating: min(max(4 / size, 0.4), 1))
    }

    private func milkyWay(_ g: Float) {
        use("galaxy")
        let path = MeditationStage.galaxyPath(g)
        let size = exp(path[3])
        place("galaxy", size: size, anchor: V3(path[0], path[1], path[2]), drift: 0.9 * ramp(g, 0.55, 1))
        pose = CameraPose(yaw: 0, pitch: mix(0.55, 0.62, g), distance: 1.6)
        showSoul(at: .zero, size: 1)
        galaxySpeck.scale = V3(repeating: 0.07 / size)
        glow(galaxySpeck, 1 - ramp(size, 0.1, 0.4))
    }

    private func farGalaxies(_ g: Float) {
        use("cosmos")
        let path = MeditationStage.cosmosPath(g)
        place("cosmos", size: exp(path[3]), anchor: V3(path[0], path[1], path[2]))
        pose = CameraPose(yaw: 0, pitch: mix(0.6, 0.3, g), distance: 1.6)
        showSoul(at: .zero, size: 1)
    }

    private func amongAngels(_ f: Float) {
        use("angels")
        place("angels", size: 1, anchor: V3(0, 0.05 * sin(f * 5), mix(-1, 7.2, f)))
        pose = CameraPose(yaw: 0.05 * sin(f * 3), pitch: mix(0.06, 0, f), distance: 1.6)
        showSoul(at: .zero, size: 1)
    }

    /// Arriving in Paramdham (`f` 0...1), and with `tau` the seconds spent before the Supreme Soul.
    /// The camera follows the soul in, then draws back to hold the soul and the Supreme Soul together.
    private func paramdham(_ f: Float, tau: Float? = nil, chapter: Meditation.Chapter? = nil) {
        use("paramdham")
        let place = MeditationStage.arrival.point(f)
        let anchor = mix(place, MeditationStage.between, ramp(f, 0.72, 1))
        self.place("paramdham", size: 1, anchor: anchor)
        let shot = MeditationStage.arrivalCamera(f)
        var sway: Float = 0
        flow = 0
        wave = 0
        // Peace and love pour down as light, in a fuller wave with each thing the soul asks for.
        if let tau, let chapter {
            let length = Float(chapter.length)
            sway = ramp(tau, 0, 12) * (1 - ramp(tau, length - 12, length))
            let lines = chapter.lines.map { Float($0.at) }
            flow = ramp(tau, lines[2] + 1, lines[2] + 8) * (1 - 0.65 * ramp(tau, length - 14, length))
            for at in lines[3...6] {
                wave = max(wave, ramp(tau, at + 1, at + 3) * (1 - ramp(tau, at + 5, at + 12)))
            }
        }
        let seconds = tau ?? 0
        pose = CameraPose(yaw: shot[0] + 0.07 * sway * sin(seconds * 0.08), pitch: shot[1] + 0.025 * sway * sin(seconds * 0.11), distance: shot[2])
        showSoul(at: place - anchor, size: 1)
        soulPlace = place
    }

    /// Everything that moves by itself: breathing, twinkling, turning.
    private func animate() {
        let t = clock
        let breath = sin(t * 0.9)
        chest.scale = V3(1 + 0.012 * breath, 1 + 0.008 * breath, 1 + 0.03 * breath)
        chest.position.y = 0.003 * breath

        // The soul: a steady point with slowly turning rays, a little brighter once it is full.
        let size = soulSize * (1 + 0.04 * sin(t * 2.3))
        soul.group.scale = V3(repeating: max(size, 0.001))
        soul.rays.orientation = simd_quatf(angle: t * 0.12, axis: V3(0, 0, 1))
        soul.halo.scale = V3(repeating: 0.36 * (1 + 0.6 * full + 0.05 * sin(t * 1.7)))
        for (index, ring) in rings.enumerated() {
            let u = (t / 4.5 + Float(index) / 3).truncatingRemainder(dividingBy: 1)
            ring.set(radius: (0.03 + 0.2 * u) * pose.distance / max(size, 0.01), alpha: ripple * 0.5 * sin(.pi * u) * (1 - u))
        }
        inner.isEnabled = inward > 0.01
        if inner.isEnabled {
            inner.position = soul.group.position
            if abs((glowShown[ObjectIdentifier(inner)] ?? -1) - inward) > 0.004 {
                glowShown[ObjectIdentifier(inner)] = inward
                inner.model?.materials = [MeditationStage.dimming(0.88 * inward)]
            }
        }

        switch scene {
        case "solar":
            for node in bodies { node.spinAngle = t * (node.body.id == "earth" ? 0.05 : 0.12) }
            earth.cloudAngle = t * 0.015
            sun?.globe.orientation = simd_quatf(angle: t * 0.05, axis: V3(0, 1, 0))
        case "galaxy":
            galaxy.spin.orientation = simd_quatf(angle: t * 0.02, axis: V3(0, 1, 0))
        case "cosmos":
            for hero in heroes { hero.spin.orientation = simd_quatf(angle: t * 0.05, axis: V3(0, 1, 0)) }
        case "angels":
            for (angel, home, phase) in angels {
                angel.position = home + V3(0.03 * sin(t * 0.4 + phase), 0.05 * sin(t * 0.6 + phase * 2), 0)
            }
        case "paramdham":
            animateParamdham(t)
        default:
            break
        }
    }

    private func animateParamdham(_ t: Float) {
        supreme.rays.orientation = simd_quatf(angle: -t * 0.035, axis: V3(0, 0, 1))
        supreme.core.scale = V3(repeating: 0.22 * (1 + 0.06 * sin(t * 0.9)))
        supreme.halo.scale = V3(repeating: 1.5 * (1 + 0.05 * sin(t * 0.9) + 0.25 * wave))
        for (index, ring) in waves.enumerated() {
            let u = (t / 7 + Float(index) / 3).truncatingRemainder(dividingBy: 1)
            ring.set(radius: 0.25 + 1.6 * u, alpha: 0.3 * sin(.pi * u) * (1 - u))
        }
        for (soul, size, phase) in souls {
            soul.scale = V3(repeating: size * (1 + 0.15 * sin(t * 0.8 + phase)))
        }

        // The beam and the drops of light travelling down it.
        let from = MeditationStage.supremePlace, to = soulPlace
        beam.position = (from + to) / 2
        beam.scale = V3(0.34 + 0.2 * wave, simd_distance(from, to) * 1.15, 1)
        glow(beam, flow * (0.3 + 0.3 * wave))
        for (drop, phase) in drops {
            let u = (t * 0.16 + phase).truncatingRemainder(dividingBy: 1)
            drop.position = mix(from, to, u)
            drop.scale = V3(repeating: (0.13 - 0.07 * u) * (1 + 0.7 * wave))
            glow(drop, flow * sin(.pi * u))
        }
    }
}
