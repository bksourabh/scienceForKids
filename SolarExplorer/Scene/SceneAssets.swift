import RealityKit
import UIKit
import Metal

/// Textures, shader-backed materials and procedural meshes shared by every stage.
@MainActor
enum SceneAssets {
    static let library: MTLLibrary? = MTLCreateSystemDefaultDevice()?.makeDefaultLibrary()
    private static var textures: [String: TextureResource] = [:]

    static func texture(_ name: String) -> TextureResource? {
        if let cached = textures[name] { return cached }
        let url = Bundle.main.url(forResource: name, withExtension: "jpg")
            ?? Bundle.main.url(forResource: name, withExtension: "png")
        guard let url else { return nil }
        let options = TextureResource.CreateOptions(semantic: .color, mipmapsMode: .allocateAndGenerateAll)
        guard let resource = try? TextureResource.load(contentsOf: url, options: options) else { return nil }
        textures[name] = resource
        return resource
    }

    // MARK: Materials

    private static func shaderMaterial(_ shader: String) -> CustomMaterial? {
        guard let library else { return nil }
        let surface = CustomMaterial.SurfaceShader(named: shader, in: library)
        return try? CustomMaterial(surfaceShader: surface, lightingModel: .unlit)
    }

    static func planetMaterial(for body: CelestialBody) -> any Material {
        guard var material = shaderMaterial("planetSurface"), let map = texture(body.texture) else {
            return fallbackMaterial(body.texture)
        }
        material.baseColor = .init(tint: .white, texture: .init(map))
        let night = body.nightTexture.flatMap { texture($0) }
        material.emissiveColor = .init(color: UIColor(body.atmosphere), texture: night.map { .init($0) })
        material.custom.value = SIMD4(1, 0, 0, night == nil ? 0 : 1.6)
        return material
    }

    static func cloudMaterial(texture name: String) -> (any Material)? {
        guard var material = shaderMaterial("cloudSurface"), let map = texture(name) else { return nil }
        material.baseColor = .init(tint: .white, texture: .init(map))
        material.blending = .transparent(opacity: 1.0)
        material.writesDepth = false
        material.custom.value = SIMD4(1, 0, 0, 0)
        return material
    }

    static func atmosphereMaterial(tint: SIMD3<Float>, limb: Float) -> (any Material)? {
        guard var material = shaderMaterial("atmosphereSurface") else { return nil }
        material.emissiveColor = .init(color: UIColor(tint))
        material.blending = .transparent(opacity: 1.0)
        material.writesDepth = false
        material.custom.value = SIMD4(1, 0, 0, limb)
        return material
    }

    static func sunMaterial() -> any Material {
        guard var material = shaderMaterial("sunSurface"), let map = texture("2k_sun") else {
            return fallbackMaterial("2k_sun")
        }
        material.baseColor = .init(tint: .white, texture: .init(map))
        return material
    }

    /// A star's surface in any colour; see `starSurface` in Shaders.metal. Set `custom.value` to `starTint` to recolour it.
    static func starMaterial(tint: SIMD3<Float>) -> any Material {
        guard var material = shaderMaterial("starSurface"), let map = texture("2k_sun") else {
            return UnlitMaterial(color: UIColor(tint))
        }
        material.baseColor = .init(tint: .white, texture: .init(map))
        material.custom.value = starTint(tint)
        return material
    }

    /// A star colour as `starSurface` wants it. The shader works in linear light, like the picture it tints.
    static func starTint(_ colour: SIMD3<Float>) -> SIMD4<Float> {
        SIMD4(pow(colour.x, 2.2), pow(colour.y, 2.2), pow(colour.z, 2.2), 0)
    }

    static func coronaMaterial(discFraction: Float) -> any Material {
        guard var material = shaderMaterial("coronaSurface") else {
            return UnlitMaterial(color: .clear)
        }
        material.blending = .transparent(opacity: 1.0)
        material.writesDepth = false
        material.faceCulling = .none
        material.custom.value = SIMD4(discFraction, 0, 0, 0)
        return material
    }

    static func ringMaterial() -> (any Material)? {
        guard var material = shaderMaterial("ringSurface"), let map = texture("2k_saturn_ring_alpha") else { return nil }
        material.baseColor = .init(tint: .white, texture: .init(map))
        material.blending = .transparent(opacity: 1.0)
        material.writesDepth = false
        material.faceCulling = .none
        material.custom.value = SIMD4(1, 0, 0, 0)
        return material
    }

    /// Painted metal (`shine` 0...1) or bare rock (`shine` below 0); see `craftSurface` in Shaders.metal.
    static func craftMaterial(_ color: UIColor, shine: Float) -> any Material {
        guard var material = shaderMaterial("craftSurface") else { return UnlitMaterial(color: color) }
        material.emissiveColor = .init(color: color)
        material.custom.value = SIMD4(0, 0, 0, shine)
        return material
    }

    static func glow(_ color: UIColor, alpha: CGFloat = 1) -> UnlitMaterial {
        var material = UnlitMaterial(color: color.withAlphaComponent(alpha))
        if alpha < 1 { material.blending = .transparent(opacity: .init(floatLiteral: Float(alpha))) }
        return material
    }

    /// Soft round glow for a quad; see `glowSurface` in Shaders.metal.
    static func glowMaterial(_ color: UIColor, strength: Float = 1, falloff: Float = 2, core: Float = 0) -> any Material {
        guard var material = shaderMaterial("glowSurface") else { return glow(color, alpha: 0.25) }
        material.emissiveColor = .init(color: color)
        material.blending = .transparent(opacity: 1.0)
        material.writesDepth = false
        material.faceCulling = .none
        material.custom.value = SIMD4(strength, falloff, core, 0)
        return material
    }

    /// Unlit colour for path tubes, visible from both sides.
    static func line(_ color: UIColor) -> UnlitMaterial {
        var material = UnlitMaterial(color: color)
        material.faceCulling = .none
        return material
    }

    private static func fallbackMaterial(_ name: String) -> any Material {
        var material = UnlitMaterial(color: .white)
        if let map = texture(name) { material.color = .init(tint: .white, texture: .init(map)) }
        return material
    }

    // MARK: Entities

    /// Backdrop for the 3D view: a faint Milky Way plus crisp point stars.
    static func starfield() -> Entity {
        let sky = Entity()
        var material = UnlitMaterial(color: .black)
        if let map = texture("2k_stars_milky_way") {
            material.color = .init(tint: UIColor(white: 0.32, alpha: 1), texture: .init(map))
        }
        material.faceCulling = .front
        let milkyWay = ModelEntity(mesh: .generateSphere(radius: 60), materials: [material])
        milkyWay.orientation = simd_quatf(angle: 1.1, axis: normalize(SIMD3(1, 0.2, 0.4)))
        sky.addChild(milkyWay)

        var generator = SeededGenerator(seed: 2024)
        let tints: [UIColor] = [.white, UIColor(red: 0.75, green: 0.85, blue: 1, alpha: 1), UIColor(red: 1, green: 0.88, blue: 0.72, alpha: 1)]
        for tint in tints {
            var positions: [SIMD3<Float>] = []
            var indices: [UInt32] = []
            for _ in 0..<520 {
                let z = Float(generator.next() * 2 - 1)
                let a = Float(generator.next() * 2 * .pi)
                let r = sqrt(max(0, 1 - z * z))
                let dir = SIMD3(r * cos(a), z, r * sin(a))
                let side = normalize(cross(dir, abs(dir.y) < 0.9 ? SIMD3(0, 1, 0) : SIMD3(1, 0, 0)))
                let up = cross(side, dir)
                let size = Float(0.012 + pow(generator.next(), 4) * 0.032)
                let centre = dir * 50
                let base = UInt32(positions.count)
                positions += [centre - side * size - up * size, centre + side * size - up * size,
                              centre + side * size + up * size, centre - side * size + up * size]
                indices += [base, base + 1, base + 2, base, base + 2, base + 3]
            }
            var descriptor = MeshDescriptor(name: "stars")
            descriptor.positions = MeshBuffer(positions)
            descriptor.primitives = .triangles(indices)
            guard let mesh = try? MeshResource.generate(from: [descriptor]) else { continue }
            var starMaterial = UnlitMaterial(color: tint)
            starMaterial.faceCulling = .none
            sky.addChild(ModelEntity(mesh: mesh, materials: [starMaterial]))
        }
        return sky
    }

    private static let unitQuad = MeshResource.generatePlane(width: 1, height: 1)
    private static let unitFloorQuad = MeshResource.generatePlane(width: 1, depth: 1)
    private static let unitBall = MeshResource.generateSphere(radius: 1)

    /// Upright glowing quad; add it to `Stage.billboards` so it faces the camera.
    static func glowSprite(size: Float, color: UIColor, strength: Float = 1, falloff: Float = 2, core: Float = 0) -> ModelEntity {
        let sprite = ModelEntity(mesh: unitQuad, materials: [glowMaterial(color, strength: strength, falloff: falloff, core: core)])
        sprite.scale = SIMD3(repeating: size)
        return sprite
    }

    /// The same glow lying flat in the XZ plane.
    static func glowDisc(size: Float, color: UIColor, strength: Float = 1, falloff: Float = 2, core: Float = 0) -> ModelEntity {
        let disc = ModelEntity(mesh: unitFloorQuad, materials: [glowMaterial(color, strength: strength, falloff: falloff, core: core)])
        disc.scale = SIMD3(repeating: size)
        return disc
    }

    /// A far-off galaxy seen as a small tilted smudge of light.
    static func miniGalaxy(size: Float, generator: inout SeededGenerator) -> ModelEntity {
        let tints = [UIColor(SIMD3(0.78, 0.86, 1)), UIColor(SIMD3(1, 0.93, 0.78)), UIColor(SIMD3(1, 0.8, 0.6)), UIColor(SIMD3(0.9, 0.9, 1))]
        let galaxy = ModelEntity(mesh: unitBall, materials: [glow(tints[Int(generator.next() * 3.99)])])
        galaxy.scale = SIMD3(size, size * 0.3, size)
        let axis = simd_normalize(SIMD3(Float(generator.next()) - 0.5, Float(generator.next()) - 0.5, Float(generator.next()) - 0.5) + SIMD3(0, 0.01, 0))
        galaxy.orientation = simd_quatf(angle: Float(generator.next()) * 2 * .pi, axis: axis)
        return galaxy
    }

    /// Camera-facing text label; add the returned entity to `Stage.billboards`.
    static func label(_ text: String, size: CGFloat = 0.016, color: UIColor = .white, weight: UIFont.Weight = .semibold) -> Entity {
        let base = UIFont.systemFont(ofSize: size, weight: weight)
        let font = base.fontDescriptor.withDesign(.rounded).map { UIFont(descriptor: $0, size: size) } ?? base
        let mesh = MeshResource.generateText(text, extrusionDepth: 0.0002, font: font,
                                             containerFrame: .zero, alignment: .center,
                                             lineBreakMode: .byWordWrapping)
        let model = ModelEntity(mesh: mesh, materials: [UnlitMaterial(color: color)])
        let bounds = mesh.bounds
        model.position = SIMD3(-bounds.center.x, -bounds.center.y, 0)
        let holder = Entity()
        holder.addChild(model)
        return holder
    }

    // MARK: Meshes

    /// A thin tube bent into a circle (or part of one) lying flat in the XZ plane.
    static func tube(radius: Float, thickness: Float, arc: Float = 2 * .pi, segments: Int = 160, sides: Int = 6) -> MeshResource {
        var positions: [SIMD3<Float>] = []
        var normals: [SIMD3<Float>] = []
        var indices: [UInt32] = []
        for i in 0...segments {
            let a = arc * Float(i) / Float(segments)
            let centre = SIMD3(cos(a) * radius, 0, -sin(a) * radius)
            let outward = SIMD3(cos(a), 0, -sin(a))
            for j in 0..<sides {
                let b = 2 * Float.pi * Float(j) / Float(sides)
                let normal = outward * cos(b) + SIMD3(0, 1, 0) * sin(b)
                positions.append(centre + normal * thickness)
                normals.append(normal)
            }
        }
        for i in 0..<segments {
            for j in 0..<sides {
                let a = UInt32(i * sides + j)
                let b = UInt32(i * sides + (j + 1) % sides)
                let c = UInt32((i + 1) * sides + j)
                let d = UInt32((i + 1) * sides + (j + 1) % sides)
                indices += [a, c, b, b, c, d]
            }
        }
        var descriptor = MeshDescriptor(name: "tube")
        descriptor.positions = MeshBuffer(positions)
        descriptor.normals = MeshBuffer(normals)
        descriptor.primitives = .triangles(indices)
        return (try? MeshResource.generate(from: [descriptor])) ?? .generateBox(size: 0.001)
    }

    /// Many stars in one mesh. Each is a tiny octahedron so it reads as a point from any side.
    static func starCloud(_ stars: [(position: SIMD3<Float>, size: Float)]) -> MeshResource {
        var positions: [SIMD3<Float>] = []
        var indices: [UInt32] = []
        positions.reserveCapacity(stars.count * 6)
        indices.reserveCapacity(stars.count * 24)
        let faces: [UInt32] = [0, 2, 4, 2, 1, 4, 1, 3, 4, 3, 0, 4, 2, 0, 5, 1, 2, 5, 3, 1, 5, 0, 3, 5]
        for star in stars {
            let base = UInt32(positions.count)
            let p = star.position, r = star.size
            positions += [p + SIMD3(r, 0, 0), p - SIMD3(r, 0, 0), p + SIMD3(0, r, 0),
                          p - SIMD3(0, r, 0), p + SIMD3(0, 0, r), p - SIMD3(0, 0, r)]
            indices += faces.map { base + $0 }
        }
        var descriptor = MeshDescriptor(name: "starCloud")
        descriptor.positions = MeshBuffer(positions)
        descriptor.primitives = .triangles(indices)
        return (try? MeshResource.generate(from: [descriptor])) ?? .generateBox(size: 0.001)
    }

    /// Thin tubes that follow arbitrary paths, all in one mesh. Draw with face culling off.
    static func polyTubes(_ paths: [[SIMD3<Float>]], thickness: Float, sides: Int = 5) -> MeshResource {
        var positions: [SIMD3<Float>] = []
        var normals: [SIMD3<Float>] = []
        var indices: [UInt32] = []
        for path in paths where path.count > 1 {
            let base = UInt32(positions.count)
            var normal = SIMD3<Float>(0, 1, 0)
            for i in path.indices {
                let tangent = simd_normalize(path[min(i + 1, path.count - 1)] - path[max(i - 1, 0)])
                if i == 0 {
                    let reference: SIMD3<Float> = abs(tangent.y) < 0.9 ? SIMD3(0, 1, 0) : SIMD3(1, 0, 0)
                    normal = simd_normalize(simd_cross(tangent, reference))
                } else {
                    // Carry the previous frame along the curve so the tube never twists.
                    let projected = normal - tangent * simd_dot(normal, tangent)
                    if simd_length(projected) > 1e-5 { normal = simd_normalize(projected) }
                }
                let binormal = simd_cross(tangent, normal)
                for j in 0..<sides {
                    let angle = 2 * Float.pi * Float(j) / Float(sides)
                    let n = normal * cos(angle) + binormal * sin(angle)
                    positions.append(path[i] + n * thickness)
                    normals.append(n)
                }
            }
            for i in 0..<(path.count - 1) {
                for j in 0..<sides {
                    let a = base + UInt32(i * sides + j)
                    let b = base + UInt32(i * sides + (j + 1) % sides)
                    let c = base + UInt32((i + 1) * sides + j)
                    let d = base + UInt32((i + 1) * sides + (j + 1) % sides)
                    indices += [a, c, b, b, c, d]
                }
            }
        }
        var descriptor = MeshDescriptor(name: "polyTubes")
        descriptor.positions = MeshBuffer(positions)
        descriptor.normals = MeshBuffer(normals)
        descriptor.primitives = .triangles(indices)
        return (try? MeshResource.generate(from: [descriptor])) ?? .generateBox(size: 0.001)
    }

    /// Flat ring in the XZ plane. u = 0 on the inner edge, 1 on the outer edge.
    static func annulus(inner: Float, outer: Float, segments: Int = 160) -> MeshResource {
        var positions: [SIMD3<Float>] = []
        var normals: [SIMD3<Float>] = []
        var uvs: [SIMD2<Float>] = []
        var indices: [UInt32] = []
        for i in 0...segments {
            let a = 2 * Float.pi * Float(i) / Float(segments)
            let dir = SIMD3(cos(a), 0, -sin(a))
            positions += [dir * inner, dir * outer]
            normals += [SIMD3(0, 1, 0), SIMD3(0, 1, 0)]
            let v = Float(i) / Float(segments)
            uvs += [SIMD2(0, v), SIMD2(1, v)]
        }
        for i in 0..<segments {
            let a = UInt32(i * 2), b = a + 1, c = a + 2, d = a + 3
            indices += [a, b, c, b, d, c]
        }
        var descriptor = MeshDescriptor(name: "annulus")
        descriptor.positions = MeshBuffer(positions)
        descriptor.normals = MeshBuffer(normals)
        descriptor.textureCoordinates = MeshBuffer(uvs)
        descriptor.primitives = .triangles(indices)
        return (try? MeshResource.generate(from: [descriptor])) ?? .generateBox(size: 0.001)
    }
}

extension UIColor {
    convenience init(_ rgb: SIMD3<Float>) {
        self.init(red: CGFloat(rgb.x), green: CGFloat(rgb.y), blue: CGFloat(rgb.z), alpha: 1)
    }
}

extension simd_quatf {
    static let identity = simd_quatf(angle: 0, axis: SIMD3(0, 1, 0))
}
