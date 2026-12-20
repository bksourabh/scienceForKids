import RealityKit
import UIKit

/// Small building blocks for the quantum physics scenes: shaded balls, rods, cones and glows.
/// Everything is lit from one far-off lamp, up and to the right.
@MainActor
enum QuantumKit {
    nonisolated static let light = SIMD3<Float>(30, 50, 40)
    /// The way to the lamp, for lighting globes (`BodyNode.setSunDirection`).
    nonisolated static let sunward = simd_normalize(SIMD3<Float>(30, 50, 40))

    private static let sphere = ballMesh(columns: 32, rows: 20)
    private static let smallSphere = ballMesh(columns: 14, rows: 8)
    private static let topHalf = ballMesh(columns: 32, rows: 10, from: 0, to: 1)
    private static let bottomHalf = ballMesh(columns: 32, rows: 10, from: -1, to: 0)
    private static let cylinderMesh = MeshResource.generateCylinder(height: 1, radius: 1)
    private static let coneMesh = MeshResource.generateCone(height: 1, radius: 1)
    private static let boxMesh = MeshResource.generateBox(size: 1)

    /// A ball of radius 1, or the slice of it between two latitudes (-1 is the south pole, 1 the north).
    private static func ballMesh(columns: Int, rows: Int, from: Float = -1, to: Float = 1) -> MeshResource {
        var positions: [SIMD3<Float>] = []
        var indices: [UInt32] = []
        for i in 0...rows {
            let phi = (from + (to - from) * Float(i) / Float(rows)) * .pi / 2
            for j in 0...columns {
                let lambda = 2 * Float.pi * Float(j) / Float(columns)
                positions.append(SIMD3(cos(phi) * cos(lambda), sin(phi), -cos(phi) * sin(lambda)))
            }
        }
        let stride = UInt32(columns + 1)
        for i in 0..<UInt32(rows) {
            for j in 0..<UInt32(columns) {
                let a = i * stride + j, b = a + 1, c = a + stride, d = c + 1
                indices += [a, b, c, b, d, c]
            }
        }
        var descriptor = MeshDescriptor(name: "ball")
        descriptor.positions = MeshBuffer(positions)
        descriptor.normals = MeshBuffer(positions)
        descriptor.primitives = .triangles(indices)
        return (try? MeshResource.generate(from: [descriptor])) ?? .generateSphere(radius: 1)
    }

    /// Shaded paint; `shine` 0...1.
    static func paint(_ colour: SIMD3<Float>, shine: Float = 0.4) -> any Material {
        let material = SceneAssets.craftMaterial(UIColor(colour), shine: shine)
        guard var custom = material as? CustomMaterial else { return material }
        custom.custom.value = SIMD4(light.x, light.y, light.z, shine)
        custom.faceCulling = .none
        return custom
    }

    private static func solid(_ mesh: MeshResource, _ colour: SIMD3<Float>, _ shine: Float, _ scale: SIMD3<Float>) -> ModelEntity {
        let entity = ModelEntity(mesh: mesh, materials: [paint(colour, shine: shine)])
        entity.scale = scale
        return entity
    }

    static func ball(_ radius: Float, _ colour: SIMD3<Float>, shine: Float = 0.4) -> ModelEntity {
        solid(sphere, colour, shine, SIMD3(repeating: radius))
    }

    /// Half a ball: the top half (y > 0) or the bottom half.
    static func halfBall(_ radius: Float, _ colour: SIMD3<Float>, top: Bool, shine: Float = 0.4) -> ModelEntity {
        solid(top ? topHalf : bottomHalf, colour, shine, SIMD3(repeating: radius))
    }

    static func box(_ size: SIMD3<Float>, _ colour: SIMD3<Float>, shine: Float = 0.4) -> ModelEntity {
        solid(boxMesh, colour, shine, size)
    }

    /// Stands along Y, centred.
    static func cylinder(radius: Float, height: Float, _ colour: SIMD3<Float>, shine: Float = 0.4) -> ModelEntity {
        solid(cylinderMesh, colour, shine, SIMD3(radius, height, radius))
    }

    /// Points up (+Y), centred on half its height.
    static func cone(radius: Float, height: Float, _ colour: SIMD3<Float>, shine: Float = 0.4) -> ModelEntity {
        solid(coneMesh, colour, shine, SIMD3(radius, height, radius))
    }

    /// An unlit ball.
    static func dot(_ radius: Float, _ colour: SIMD3<Float>) -> ModelEntity {
        let entity = ModelEntity(mesh: smallSphere, materials: [SceneAssets.glow(UIColor(colour))])
        entity.scale = SIMD3(repeating: radius)
        return entity
    }

    /// A stick to stretch between two points with `placeRod`.
    static func rod(_ colour: SIMD3<Float>, shine: Float = 0.4) -> ModelEntity {
        solid(cylinderMesh, colour, shine, SIMD3(repeating: 1))
    }

    /// An unlit stick to stretch between two points with `placeRod`.
    static func beam(_ colour: SIMD3<Float>, alpha: CGFloat = 1) -> ModelEntity {
        ModelEntity(mesh: cylinderMesh, materials: [SceneAssets.glow(UIColor(colour), alpha: alpha)])
    }

    @discardableResult
    static func placeRod(_ rod: ModelEntity, from: SIMD3<Float>, to: SIMD3<Float>, thickness: Float) -> ModelEntity {
        let delta = to - from
        let length = max(simd_length(delta), 1e-6)
        rod.position = (from + to) / 2
        rod.orientation = turn(from: SIMD3(0, 1, 0), to: delta / length)
        rod.scale = SIMD3(thickness, length, thickness)
        return rod
    }

    /// The rotation that takes one unit vector to another, safe when they point opposite ways.
    static func turn(from: SIMD3<Float>, to: SIMD3<Float>) -> simd_quatf {
        if simd_dot(from, to) < -0.9999 {
            let side = abs(from.x) < 0.9 ? SIMD3<Float>(1, 0, 0) : SIMD3<Float>(0, 0, 1)
            return simd_quatf(angle: .pi, axis: simd_normalize(simd_cross(from, side)))
        }
        return simd_quatf(from: from, to: to)
    }

    /// A camera-facing glow, registered with the stage.
    static func spark(_ stage: Stage, size: Float, _ colour: SIMD3<Float>, strength: Float = 1, falloff: Float = 2, core: Float = 0) -> ModelEntity {
        let sprite = SceneAssets.glowSprite(size: size, color: UIColor(colour), strength: strength, falloff: falloff, core: core)
        stage.billboards.append(sprite)
        return sprite
    }

    /// Change how strongly a spark glows (0...1).
    static func setGlow(_ sprite: ModelEntity, _ strength: Float) {
        guard var material = sprite.model?.materials.first as? CustomMaterial else { return }
        material.custom.value.x = max(strength, 0)
        sprite.model?.materials = [material]
    }

    /// An entity holding the given ones.
    static func group(_ children: Entity...) -> Entity {
        let holder = Entity()
        for child in children { holder.addChild(child) }
        return holder
    }

    /// Smooth start and stop for a value 0...1.
    nonisolated static func ease(_ t: Float) -> Float {
        let x = min(max(t, 0), 1)
        return x * x * (3 - 2 * x)
    }

    /// Move `current` a fraction of the way to `target`, the same amount per second at any frame rate.
    nonisolated static func approach(_ current: Float, _ target: Float, dt: Float, rate: Float = 5) -> Float {
        current + (target - current) * (1 - exp(-dt * rate))
    }

    nonisolated static func mix(_ a: SIMD3<Float>, _ b: SIMD3<Float>, _ t: Float) -> SIMD3<Float> {
        a + (b - a) * t
    }
}
