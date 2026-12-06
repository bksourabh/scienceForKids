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

    static func glow(_ color: UIColor, alpha: CGFloat = 1) -> UnlitMaterial {
        var material = UnlitMaterial(color: color.withAlphaComponent(alpha))
        if alpha < 1 { material.blending = .transparent(opacity: .init(floatLiteral: Float(alpha))) }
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
