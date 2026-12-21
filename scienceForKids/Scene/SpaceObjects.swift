import RealityKit
import UIKit

// The asteroid belt, the International Space Station, the James Webb Space Telescope and Voyager 1.
// Spacecraft are modelled in real metres and then scaled up hugely, so their own proportions are
// about right even though they are giants next to the planets.

/// A colour and how shiny it is: 0...1 for spacecraft, negative for bare rock.
private struct Paint: Hashable {
    var color: SIMD3<Float>
    var shine: Float = 0.3

    static let grey = Paint(color: SIMD3(0.66, 0.68, 0.72))
    static let white = Paint(color: SIMD3(0.94, 0.94, 0.93))
    static let dish = Paint(color: SIMD3(0.94, 0.94, 0.93), shine: 0.2)
    static let dark = Paint(color: SIMD3(0.16, 0.16, 0.2), shine: 0.2)
    static let gold = Paint(color: SIMD3(1, 0.74, 0.2), shine: 1)
    static let panel = Paint(color: SIMD3(0.13, 0.2, 0.52), shine: 0.6)
    static let copper = Paint(color: SIMD3(0.86, 0.6, 0.28))
    static let silver = Paint(color: SIMD3(0.8, 0.82, 0.88), shine: 0.7)
    static let rose = Paint(color: SIMD3(0.86, 0.64, 0.7), shine: 0.7)
}

/// Collects simple shapes into one mesh per paint.
@MainActor
private struct ShapeKit {
    private struct Layer {
        var positions: [SIMD3<Float>] = []
        var normals: [SIMD3<Float>] = []
    }

    private var layers: [Paint: Layer] = [:]
    var paint = Paint.grey

    /// Corners run anticlockwise seen from the front. Without `normals` the face is flat.
    mutating func triangle(_ a: SIMD3<Float>, _ b: SIMD3<Float>, _ c: SIMD3<Float>, normals: [SIMD3<Float>]? = nil) {
        var flat = SIMD3<Float>(0, 1, 0)
        if normals == nil {
            let n = simd_cross(b - a, c - a)
            if simd_length_squared(n) > 0 { flat = simd_normalize(n) }
        }
        layers[paint, default: Layer()].positions += [a, b, c]
        layers[paint, default: Layer()].normals += normals ?? [flat, flat, flat]
    }

    mutating func quad(_ a: SIMD3<Float>, _ b: SIMD3<Float>, _ c: SIMD3<Float>, _ d: SIMD3<Float>, normals n: [SIMD3<Float>]? = nil) {
        triangle(a, b, c, normals: n.map { [$0[0], $0[1], $0[2]] })
        triangle(a, c, d, normals: n.map { [$0[0], $0[2], $0[3]] })
    }

    mutating func box(_ center: SIMD3<Float>, _ size: SIMD3<Float>) {
        func p(_ x: Float, _ y: Float, _ z: Float) -> SIMD3<Float> { center + SIMD3(x, y, z) * size / 2 }
        quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1))
        quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1))
        quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1))
        quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1))
        quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1))
        quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1))
    }

    /// A closed cylinder, cone or prism between two points. Ten sides or fewer are drawn with flat faces.
    mutating func rod(_ from: SIMD3<Float>, _ to: SIMD3<Float>, _ r1: Float, _ endRadius: Float? = nil, sides: Int = 16) {
        let r2 = endRadius ?? r1
        let (u, v, w) = ShapeKit.frame(to - from)
        let out = (0...sides).map { j -> SIMD3<Float> in
            let t = 2 * Float.pi * Float(j) / Float(sides)
            return u * cos(t) + v * sin(t)
        }
        for j in 0..<sides {
            let a0 = from + out[j] * r1, a1 = from + out[j + 1] * r1
            let b0 = to + out[j] * r2, b1 = to + out[j + 1] * r2
            quad(a0, a1, b1, b0, normals: sides > 10 ? [out[j], out[j + 1], out[j + 1], out[j]] : nil)
            triangle(to, b0, b1, normals: [w, w, w])
            triangle(from, a1, a0, normals: [-w, -w, -w])
        }
    }

    /// A bowl that opens towards `axis`, visible from both sides.
    mutating func dish(_ center: SIMD3<Float>, axis: SIMD3<Float>, radius: Float, depth: Float, sides: Int = 32, rings: Int = 6) {
        let (u, v, w) = ShapeKit.frame(axis)
        func at(_ i: Int, _ j: Int) -> (p: SIMD3<Float>, n: SIMD3<Float>) {
            let t = Float(i) / Float(rings), angle = 2 * Float.pi * Float(j) / Float(sides)
            let out = u * cos(angle) + v * sin(angle)
            let point = center + out * (radius * t) + w * (depth * t * t)
            return (point, simd_normalize(w * radius - out * (2 * depth * t)))
        }
        for i in 0..<rings {
            for j in 0..<sides {
                let c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
                quad(c[0].p, c[1].p, c[2].p, c[3].p, normals: c.map { $0.n })
                quad(c[3].p, c[2].p, c[1].p, c[0].p, normals: c.reversed().map { -$0.n })
            }
        }
    }

    /// A thin flat sheet, visible from both sides.
    mutating func sheet(_ points: [SIMD3<Float>]) {
        for i in 1..<(points.count - 1) {
            triangle(points[0], points[i], points[i + 1])
            triangle(points[0], points[i + 1], points[i])
        }
    }

    func build() -> Entity {
        let group = Entity()
        for (paint, layer) in layers {
            var descriptor = MeshDescriptor(name: "shape")
            descriptor.positions = MeshBuffer(layer.positions)
            descriptor.normals = MeshBuffer(layer.normals)
            descriptor.primitives = .triangles(Array(0..<UInt32(layer.positions.count)))
            guard let mesh = try? MeshResource.generate(from: [descriptor]) else { continue }
            let model = ModelEntity(mesh: mesh, materials: [SceneAssets.craftMaterial(UIColor(paint.color), shine: paint.shine)])
            model.name = "craft"   // `SolarSystemStage` keeps these lit from the Sun
            group.addChild(model)
        }
        return group
    }

    /// Two directions across `axis`, so that u, v and w form a right-handed set.
    private static func frame(_ axis: SIMD3<Float>) -> (u: SIMD3<Float>, v: SIMD3<Float>, w: SIMD3<Float>) {
        let w = simd_normalize(axis)
        let u = simd_normalize(simd_cross(w, abs(w.y) < 0.9 ? SIMD3(0, 1, 0) : SIMD3(1, 0, 0)))
        return (u, simd_cross(w, u), w)
    }
}

/// Something to visit that is not a globe, and how the camera looks at it.
@MainActor
final class SpaceObject {
    let id: String
    let root = Entity()
    let model: Entity
    let focus: Stage.Focus

    fileprivate init(id: String, model: Entity, distance: Float, yaw: Float, pitch: Float, tapRadius: Float, awayFrom: Entity? = nil) {
        self.id = id
        self.model = model
        root.addChild(model)
        root.components.set(CollisionComponent(shapes: [.generateSphere(radius: tapRadius)]))
        root.components.set(BodyTag(id: id))
        focus = Stage.Focus(entity: root, distance: distance, yaw: yaw, pitch: pitch, awayFrom: awayFrom)
    }

    // MARK: International Space Station

    /// Local axes: y away from Earth, z the way it flies, x along the truss.
    static func spaceStation(over earth: Entity) -> SpaceObject {
        var kit = ShapeKit()
        kit.box(SIMD3(0, 3.2, 0), SIMD3(100, 2.6, 2.6))
        for x: Float in [-48.5, -33, 33, 48.5] {
            for side: Float in [-1, 1] {
                // One wing: two long blankets of solar cells with a mast between them.
                for dx: Float in [-3, 3] {
                    kit.paint = .panel
                    kit.box(SIMD3(x + dx, 3.2, side * 20), SIMD3(5.4, 0.3, 33))
                    kit.paint = .copper
                    for i in 0...8 { kit.box(SIMD3(x + dx, 3.2, side * (3.6 + Float(i) * 4.1)), SIMD3(5.6, 0.5, 0.4)) }
                }
                kit.paint = .white
                kit.box(SIMD3(x, 3.2, side * 19), SIMD3(0.5, 0.8, 36))
            }
        }
        kit.paint = .white
        for x: Float in [-18, -14.5, -11, 11, 14.5, 18] { kit.box(SIMD3(x, 2.6, -13), SIMD3(3, 0.35, 21)) }   // radiators
        // The rooms, joined end to end.
        kit.rod(SIMD3(0, 0, -4), SIMD3(0, 0, 19), 2.3)
        kit.rod(SIMD3(0, 0, -17), SIMD3(0, 0, -5), 2)
        kit.rod(SIMD3(0, 0, -24), SIMD3(0, 0, -18), 2.1)
        kit.rod(SIMD3(0, 0, -31), SIMD3(0, 0, -24), 2.1, 1.5)
        kit.rod(SIMD3(2, 0, 16), SIMD3(13.5, 0, 16), 2.3)
        kit.rod(SIMD3(-2, 0, 16), SIMD3(-9, 0, 16), 2.3)
        kit.rod(SIMD3(-2, 0, 0), SIMD3(-9, 0, 0), 2.2)
        kit.paint = .grey
        for z: Float in [-17.5, -4.5, 3, 11.5] { kit.rod(SIMD3(0, 0, z - 0.5), SIMD3(0, 0, z + 0.5), 2.45) }
        kit.box(SIMD3(16.5, -0.6, 16), SIMD3(5.5, 1.4, 5))
        kit.rod(SIMD3(0, -2, -10), SIMD3(0, -9, -10), 1.3)
        kit.rod(SIMD3(0, 0, 19), SIMD3(0, 0, 24), 2, 1.1)
        kit.paint = .panel
        for x: Float in [-9.5, 9.5] { kit.box(SIMD3(x, 0, -25), SIMD3(14, 0.3, 3.6)) }

        let model = kit.build()
        model.scale = SIMD3(repeating: 0.006 / 54.5)
        // At the start of its orbit it sits on +X and flies towards -Z.
        model.orientation = simd_quatf(simd_float3x3(SIMD3(0, 1, 0), SIMD3(1, 0, 0), SIMD3(0, 0, -1)))
        return SpaceObject(id: "iss", model: model, distance: 0.031, yaw: 0.5, pitch: 0.5, tapRadius: 0.007, awayFrom: earth)
    }

    // MARK: James Webb Space Telescope

    /// Local axes: y away from the Sun (through the sunshield), z the way the mirror looks.
    static func webbTelescope() -> SpaceObject {
        var kit = ShapeKit()
        let outline: [SIMD2<Float>] = [SIMD2(1.6, 10.6), SIMD2(7.1, 1.4), SIMD2(7.1, -2), SIMD2(1.6, -10.6),
                                       SIMD2(-1.6, -10.6), SIMD2(-7.1, -2), SIMD2(-7.1, 1.4), SIMD2(-1.6, 10.6)]
        for i in 0..<5 {
            let s = 1 - Float(i) * 0.035, y = -0.8 + Float(i) * 0.4
            kit.paint = i < 2 ? .rose : .silver
            kit.sheet(outline.map { SIMD3($0.x * s, y, $0.y * s) })
        }
        // Sun side: the box with the computers, the solar panel and the antenna.
        kit.paint = .silver
        kit.box(SIMD3(0, -1.9, -0.5), SIMD3(3, 1.7, 3))
        kit.paint = .panel
        kit.box(SIMD3(0, -2.5, -5), SIMD3(2.4, 0.15, 5.6))
        kit.paint = .white
        kit.dish(SIMD3(0, -2.9, 0.4), axis: SIMD3(0, -1, 0), radius: 0.6, depth: 0.15, sides: 20, rings: 3)

        // Cold side: the telescope. Eighteen six-sided mirrors in two rings around a dark centre.
        let centre: Float = 5.4, size = 1.32 / Float(3).squareRoot()
        kit.paint = .dark
        kit.rod(SIMD3(0, 0.8, -1), SIMD3(0, 3, -1), 0.7)
        kit.box(SIMD3(0, centre, -0.7), SIMD3(3.6, 4.4, 1))
        kit.box(SIMD3(0, centre - 0.6, -2), SIMD3(2.8, 2.8, 1.8))
        kit.paint = .gold
        for q in -2...2 {
            for r in -2...2 {
                let ring = max(abs(q), abs(r), abs(q + r))
                guard ring == 1 || ring == 2 else { continue }
                let x = 1.5 * size * Float(q)
                let dy = Float(3).squareRoot() * size * (Float(r) + Float(q) / 2)
                // Tipped in slightly, so the mirror is a shallow bowl.
                let lift = 0.045 * Float(ring * ring)
                kit.rod(SIMD3(x, centre + dy, -0.15 + lift), SIMD3(x * 0.995, centre + dy * 0.995, lift), size * 0.96, sides: 6)
            }
        }
        kit.paint = .dark
        kit.rod(SIMD3(0, centre, -0.1), SIMD3(0, centre, 1.3), 0.45, 0.3)
        for foot in [SIMD3<Float>(0, centre + 3.2, 0.1), SIMD3(2.6, centre - 2.2, 0.1), SIMD3(-2.6, centre - 2.2, 0.1)] {
            kit.rod(foot, SIMD3(0, centre, 7), 0.1, sides: 6)
        }
        kit.paint = .gold
        kit.rod(SIMD3(0, centre, 6.95), SIMD3(0, centre, 7.15), 0.45)

        let model = kit.build()
        model.scale = SIMD3(repeating: 0.0065 / 10.6)
        // Earth's direction from the Sun is +X here, so the sunshield faces -X.
        model.orientation = simd_quatf(simd_float3x3(SIMD3(0, -1, 0), SIMD3(1, 0, 0), SIMD3(0, 0, 1)))
        return SpaceObject(id: "webb", model: model, distance: 0.034, yaw: 1.95, pitch: 0.2, tapRadius: 0.007)
    }

    // MARK: Voyager 1

    /// Local axes: y the way the big dish points, back towards the Sun and Earth.
    static func voyager(at position: SIMD3<Float>) -> SpaceObject {
        var kit = ShapeKit()
        kit.paint = .dish
        kit.dish(.zero, axis: SIMD3(0, 1, 0), radius: 1.83, depth: 0.55)
        kit.paint = .grey
        kit.rod(.zero, SIMD3(0, 0.5, 0), 0.3, 0.16)
        for i in 0..<3 {
            let a = 2 * Float.pi * Float(i) / 3
            let out = SIMD3(cos(a), 0, sin(a))
            kit.rod(out * 1.2 + SIMD3(0, 0.24, 0), SIMD3(0, 1.35, 0), 0.03, sides: 6)
            kit.rod(out * 0.7 + SIMD3(0, -0.3, 0), out * 0.8 + SIMD3(0, 0.1, 0), 0.04, sides: 6)
        }
        kit.paint = .dish
        kit.rod(SIMD3(0, 1.3, 0), SIMD3(0, 1.4, 0), 0.28)
        // The ten-sided body, with the Golden Record on its side.
        kit.paint = Paint(color: SIMD3(0.3, 0.3, 0.35), shine: 0.4)
        kit.rod(SIMD3(0, -0.8, 0), SIMD3(0, -0.28, 0), 0.92, sides: 10)
        let side = simd_normalize(SIMD3<Float>(0.35, 0, 0.94)), record = SIMD3<Float>(0, -0.54, 0)
        kit.paint = .gold
        kit.rod(side * 0.8 + record, side * 0.98 + record, 0.25)
        // Long boom for the magnetometer (shortened), then the camera arm, the power supply and two whip antennas.
        kit.paint = .copper
        kit.rod(SIMD3(0.8, -0.5, 0.2), SIMD3(6.4, -0.7, 1.6), 0.05, sides: 6)
        kit.paint = .white
        kit.rod(SIMD3(6.3, -0.7, 1.57), SIMD3(6.6, -0.71, 1.65), 0.13)
        kit.paint = .grey
        kit.rod(SIMD3(-0.8, -0.5, 0.1), SIMD3(-3, -0.4, 0.5), 0.07, sides: 6)
        kit.paint = .white
        kit.box(SIMD3(-3.1, -0.5, 0.55), SIMD3(0.55, 0.7, 0.5))
        kit.paint = .dark
        kit.rod(SIMD3(-3.25, -0.95, 0.4), SIMD3(-3.25, -0.95, 1.25), 0.15)
        kit.rod(SIMD3(-2.9, -0.95, 0.4), SIMD3(-2.9, -0.95, 1.05), 0.12)
        kit.rod(SIMD3(-0.3, -0.6, -0.8), SIMD3(-0.9, -0.7, -2.1), 0.05, sides: 6)
        let arm = simd_normalize(SIMD3<Float>(-0.42, -0.07, -0.9)), start = SIMD3<Float>(-0.9, -0.7, -2.1)
        for i in 0..<3 { kit.rod(start + arm * (Float(i) * 0.62), start + arm * (Float(i) * 0.62 + 0.52), 0.21) }
        kit.paint = .grey
        kit.rod(SIMD3(0.2, -0.7, -0.8), SIMD3(3.2, -1.6, -3.6), 0.025, sides: 6)
        kit.rod(SIMD3(0.2, -0.7, 0.8), SIMD3(0.9, -1.9, 5), 0.025, sides: 6)

        let model = kit.build()
        model.scale = SIMD3(repeating: 0.012 / 4.5)
        // Dish towards the Sun, Golden Record towards the side the camera visits from.
        let y = -simd_normalize(position), z = simd_normalize(SIMD3(y.z, 0, -y.x))
        model.orientation = simd_quatf(simd_float3x3(simd_cross(y, z), y, z))
        let object = SpaceObject(id: "voyager", model: model, distance: 0.06, yaw: 1.25, pitch: -0.1, tapRadius: 0.03)
        object.root.position = position
        return object
    }
}

// MARK: - Asteroid belt

@MainActor
final class AsteroidBelt {
    /// Distance from the Sun to the middle of the belt.
    nonisolated static let middle: Float = 0.37
    let root = Entity()
    let vesta: SpaceObject
    private var lanes: [(group: Entity, years: Double)] = []

    init() {
        var generator = SeededGenerator(seed: 77)
        // Three lanes; the inner one laps the outer one, as real orbits do. Periods in years.
        let plan: [(inner: Float, outer: Float, years: Double, color: SIMD3<Float>)] = [
            (0.353, 0.364, 3.6, SIMD3(0.82, 0.73, 0.62)),
            (0.364, 0.376, 4.6, SIMD3(0.7, 0.66, 0.62)),
            (0.376, 0.388, 5.5, SIMD3(0.76, 0.63, 0.52)),
        ]
        for lane in plan {
            var kit = ShapeKit()
            kit.paint = Paint(color: lane.color, shine: -1)
            for _ in 0..<420 { AsteroidBelt.addRock(to: &kit, &generator, inner: lane.inner, outer: lane.outer) }
            let group = kit.build()
            root.addChild(group)
            lanes.append((group, lane.years))
        }

        let model = AsteroidBelt.makeVesta(&generator)
        model.scale = SIMD3(repeating: 0.0055)
        vesta = SpaceObject(id: "asteroidBelt", model: model, distance: 0.05, yaw: 0.75, pitch: 0.2, tapRadius: 0.022)
        vesta.root.position = SIMD3(0.3585, 0, 0)
        lanes[0].group.addChild(vesta.root)
    }

    func update(years: Double, dt: Float) {
        for lane in lanes {
            let angle = (4.4 + 2 * .pi * years / lane.years).truncatingRemainder(dividingBy: 2 * .pi)
            lane.group.orientation = simd_quatf(angle: Float(angle), axis: SIMD3(0, 1, 0))
        }
        vesta.model.orientation = simd_normalize(simd_quatf(angle: dt * 0.35, axis: SIMD3(0, 1, 0)) * vesta.model.orientation)
    }

    private static let icoPoints: [SIMD3<Float>] = {
        let g = (1 + Float(5).squareRoot()) / 2
        let points: [SIMD3<Float>] = [SIMD3(-1, g, 0), SIMD3(1, g, 0), SIMD3(-1, -g, 0), SIMD3(1, -g, 0),
                                      SIMD3(0, -1, g), SIMD3(0, 1, g), SIMD3(0, -1, -g), SIMD3(0, 1, -g),
                                      SIMD3(g, 0, -1), SIMD3(g, 0, 1), SIMD3(-g, 0, -1), SIMD3(-g, 0, 1)]
        return points.map { simd_normalize($0) }
    }()
    private static let icoFaces: [[Int]] = [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]

    private static func addRock(to kit: inout ShapeKit, _ generator: inout SeededGenerator, inner: Float, outer: Float) {
        func next() -> Float { Float(generator.next()) }
        let angle = next() * 2 * .pi
        let radius = inner + (outer - inner) * next()
        let height = (next() + next() - 1) * 0.011
        let size = 0.001 + pow(next(), 5) * 0.0018
        let stretch = SIMD3(1, 0.6 + 0.4 * next(), 0.6 + 0.4 * next())
        let axis = simd_normalize(SIMD3(next() - 0.5, next() - 0.5 + 0.01, next() - 0.5))
        let turn = simd_quatf(angle: next() * 2 * .pi, axis: axis)
        let centre = SIMD3(cos(angle) * radius, height, -sin(angle) * radius)
        let points = icoPoints.map { turn.act($0 * stretch * (size * (0.72 + 0.5 * next()))) + centre }
        // Keep the space around Vesta (at angle 0) clear.
        if abs(centre.z) < 0.011 && centre.x > 0 && inner < 0.36 { return }
        for face in icoFaces { kit.triangle(points[face[0]], points[face[1]], points[face[2]]) }
    }

    /// Vesta, the biggest asteroid: a battered ball with craters. Radius 1.
    private static func makeVesta(_ generator: inout SeededGenerator) -> Entity {
        var points = icoPoints, faces = icoFaces
        for _ in 0..<4 {
            var middle: [SIMD2<Int>: Int] = [:]
            var split: [[Int]] = []
            func mid(_ a: Int, _ b: Int) -> Int {
                let key = SIMD2(min(a, b), max(a, b))
                if let found = middle[key] { return found }
                points.append(simd_normalize(points[a] + points[b]))
                middle[key] = points.count - 1
                return points.count - 1
            }
            for f in faces {
                let ab = mid(f[0], f[1]), bc = mid(f[1], f[2]), ca = mid(f[2], f[0])
                split += [[f[0], ab, ca], [f[1], bc, ab], [f[2], ca, bc], [ab, bc, ca]]
            }
            faces = split
        }
        func random() -> Float { Float(generator.next()) * 2 - 1 }
        var craters: [(direction: SIMD3<Float>, size: Float)] = []
        for _ in 0..<26 {
            let direction = SIMD3(random(), random(), random())
            let size = 0.12 + pow(Float(generator.next()), 2) * 0.38
            craters.append((simd_length_squared(direction) > 1e-4 ? simd_normalize(direction) : SIMD3(0, 1, 0), size))
        }
        points = points.map { p in
            var r: Float = 1 + 0.035 * sin(p.x * 5 + 1) * sin(p.y * 4 + 2)
            r += 0.02 * sin(p.z * 11 + p.x * 7)
            for crater in craters {
                let d = simd_distance(p, crater.direction) / crater.size
                if d < 1 {
                    r -= crater.size * 0.2 * (1 - d * d)
                } else if d < 1.35 {
                    r += crater.size * 0.045 * (1 - abs(d - 1.15) / 0.2)
                }
            }
            return p * r * SIMD3(1.05, 0.86, 1)
        }
        var normals = [SIMD3<Float>](repeating: .zero, count: points.count)
        for f in faces {
            let n = simd_cross(points[f[1]] - points[f[0]], points[f[2]] - points[f[0]])
            for i in f { normals[i] += n }
        }
        normals = normals.map { simd_normalize($0) }
        var kit = ShapeKit()
        kit.paint = Paint(color: SIMD3(0.66, 0.62, 0.57), shine: -1)
        for f in faces {
            kit.triangle(points[f[0]], points[f[1]], points[f[2]], normals: [normals[f[0]], normals[f[1]], normals[f[2]]])
        }
        return kit.build()
    }
}
