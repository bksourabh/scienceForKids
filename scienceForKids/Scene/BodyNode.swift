import RealityKit
import UIKit

/// Marks an entity as tappable and says which body it belongs to.
struct BodyTag: Component {
    var id: String
}

/// A lit globe: root (position) → tilt (axis lean, fixed in space) → globe (daily spin).
@MainActor
final class BodyNode {
    let body: CelestialBody
    let radius: Float
    let root = Entity()
    let tilt = Entity()
    /// Unscaled frame that turns with the globe; attach surface markers here.
    let spinFrame = Entity()
    let globe: ModelEntity
    private(set) var clouds: ModelEntity?
    private var shell: ModelEntity?
    private var rings: ModelEntity?

    private var lastSunDirection = SIMD3<Float>(0, 0, 0)

    var spinAngle: Float = 0 {
        didSet { spinFrame.orientation = simd_quatf(angle: spinAngle, axis: SIMD3(0, 1, 0)) }
    }
    var cloudAngle: Float = 0 {
        didSet { clouds?.orientation = simd_quatf(angle: cloudAngle, axis: SIMD3(0, 1, 0)) }
    }

    /// The direction the north pole points, in the parent's space.
    var axis: SIMD3<Float> { tilt.orientation.act(SIMD3(0, 1, 0)) }

    init(body: CelestialBody, radius: Float? = nil, halo: Bool = true) {
        self.body = body
        let r = radius ?? body.radius
        self.radius = r

        globe = ModelEntity(mesh: BodyNode.sphere, materials: [SceneAssets.planetMaterial(for: body)])
        globe.scale = SIMD3(repeating: r)
        globe.components.set(CollisionComponent(shapes: [.generateSphere(radius: max(1.25, 0.022 / r))]))
        globe.components.set(BodyTag(id: body.id))

        // Lean the axis towards +X by default.
        tilt.orientation = simd_quatf(angle: -body.tiltDegrees * .pi / 180, axis: SIMD3(0, 0, 1))
        root.addChild(tilt)
        tilt.addChild(spinFrame)
        spinFrame.addChild(globe)

        let group = ModelSortGroup(depthPass: nil)

        if let name = body.cloudTexture, let material = SceneAssets.cloudMaterial(texture: name) {
            let layer = ModelEntity(mesh: BodyNode.sphere, materials: [material])
            layer.scale = SIMD3(repeating: r * 1.012)
            layer.components.set(ModelSortGroupComponent(group: group, order: 0))
            tilt.addChild(layer)
            clouds = layer
        }

        let hasAir = max(body.atmosphere.x, body.atmosphere.y, body.atmosphere.z) > 0
        let wantsHalo = ["earth", "venus", "uranus", "neptune"].contains(body.id)
        if halo, hasAir, wantsHalo {
            let outer: Float = 1.13
            let limb = sqrt(1 - 1 / (outer * outer))
            if let material = SceneAssets.atmosphereMaterial(tint: body.atmosphere, limb: limb) {
                let layer = ModelEntity(mesh: BodyNode.sphere, materials: [material])
                layer.scale = SIMD3(repeating: r * outer)
                layer.components.set(ModelSortGroupComponent(group: group, order: 1))
                tilt.addChild(layer)
                shell = layer
            }
        }

        if body.id == "saturn", let material = SceneAssets.ringMaterial() {
            let ring = ModelEntity(mesh: SceneAssets.annulus(inner: r * 1.28, outer: r * 2.35), materials: [material])
            ring.components.set(ModelSortGroupComponent(group: group, order: 2))
            tilt.addChild(ring)
            rings = ring
        }
    }

    /// `direction` is a world-space unit vector from this body towards the Sun.
    func setSunDirection(_ direction: SIMD3<Float>) {
        guard simd_distance_squared(direction, lastSunDirection) > 1e-8 else { return }
        lastSunDirection = direction
        BodyNode.updateDirection(direction, on: globe)
        if let clouds { BodyNode.updateDirection(direction, on: clouds) }
        if let shell { BodyNode.updateDirection(direction, on: shell) }
        if let rings { BodyNode.updateDirection(direction, on: rings) }
    }

    private static func updateDirection(_ direction: SIMD3<Float>, on entity: ModelEntity) {
        guard var material = entity.model?.materials.first as? CustomMaterial else { return }
        material.custom.value = SIMD4(direction.x, direction.y, direction.z, material.custom.value.w)
        entity.model?.materials = [material]
    }

    /// Adds a thin pole-to-pole line so the axis is visible.
    @discardableResult
    func addAxisLine(color: UIColor = .white) -> ModelEntity {
        let line = ModelEntity(mesh: .generateBox(size: SIMD3(radius * 0.025, radius * 3.1, radius * 0.025), cornerRadius: radius * 0.012),
                               materials: [SceneAssets.glow(color)])
        tilt.addChild(line)
        return line
    }

    /// Unit position on the globe (before spin) for a latitude/longitude in degrees.
    static func surfacePoint(latitude: Double, longitude: Double) -> SIMD3<Float> {
        let phi = Float(latitude * .pi / 180)
        let lambda = Float(longitude * .pi / 180)
        return SIMD3(cos(phi) * cos(lambda), sin(phi), -cos(phi) * sin(lambda))
    }

    /// Unit vector pointing east along the surface at a longitude.
    static func eastDirection(longitude: Double) -> SIMD3<Float> {
        let lambda = Float(longitude * .pi / 180)
        return SIMD3(-sin(lambda), 0, -cos(lambda))
    }

    // MARK: Shared unit sphere (equirectangular mapping, longitude 0 faces +X)

    static let sphere: MeshResource = {
        let rows = 64, columns = 128
        var positions: [SIMD3<Float>] = []
        var normals: [SIMD3<Float>] = []
        var uvs: [SIMD2<Float>] = []
        var indices: [UInt32] = []
        for i in 0...rows {
            let v = Float(i) / Float(rows)
            let phi = (v - 0.5) * Float.pi
            for j in 0...columns {
                let u = Float(j) / Float(columns)
                let lambda = (u - 0.5) * 2 * Float.pi
                let p = SIMD3(cos(phi) * cos(lambda), sin(phi), -cos(phi) * sin(lambda))
                positions.append(p)
                normals.append(p)
                uvs.append(SIMD2(u, v))
            }
        }
        let stride = UInt32(columns + 1)
        for i in 0..<UInt32(rows) {
            for j in 0..<UInt32(columns) {
                let a = i * stride + j, b = a + 1, c = a + stride, d = c + 1
                indices += [a, b, c, b, d, c]
            }
        }
        var descriptor = MeshDescriptor(name: "globe")
        descriptor.positions = MeshBuffer(positions)
        descriptor.normals = MeshBuffer(normals)
        descriptor.textureCoordinates = MeshBuffer(uvs)
        descriptor.primitives = .triangles(indices)
        return (try? MeshResource.generate(from: [descriptor])) ?? .generateSphere(radius: 1)
    }()
}

/// The Sun: an animated emissive globe with a camera-facing corona.
@MainActor
final class SunNode {
    let root = Entity()
    let globe: ModelEntity
    let corona: ModelEntity
    let radius: Float

    init(radius: Float, coronaScale: Float = 3.4) {
        self.radius = radius
        globe = ModelEntity(mesh: BodyNode.sphere, materials: [SceneAssets.sunMaterial()])
        globe.scale = SIMD3(repeating: radius)
        globe.components.set(CollisionComponent(shapes: [.generateSphere(radius: 1.1)]))
        globe.components.set(BodyTag(id: "sun"))
        root.addChild(globe)

        let size = radius * 2 * coronaScale
        corona = ModelEntity(mesh: .generatePlane(width: size, height: size),
                             materials: [SceneAssets.coronaMaterial(discFraction: 1 / coronaScale)])
        root.addChild(corona)
    }
}
