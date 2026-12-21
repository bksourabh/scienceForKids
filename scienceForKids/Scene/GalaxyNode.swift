import RealityKit
import UIKit

/// A procedurally built galaxy: thousands of stars in a few colour groups plus soft glows.
/// It lies flat in the XZ plane; turn `root` to tilt it and `spin` to rotate it.
@MainActor
final class GalaxyNode {
    enum Kind: String, CaseIterable, Identifiable {
        case spiral, barred, elliptical, irregular
        var id: String { rawValue }
    }

    let kind: Kind
    let radius: Float
    let root = Entity()
    let spin = Entity()
    /// Glows that must face the camera; hand these to `Stage.billboards`.
    private(set) var billboards: [Entity] = []

    private static let tints: [SIMD3<Float>] = [
        SIMD3(0.7, 0.82, 1),     // young blue-white stars
        SIMD3(1, 1, 1),
        SIMD3(1, 0.9, 0.66),     // older yellow stars
        SIMD3(1, 0.72, 0.45),
        SIMD3(1, 0.48, 0.68),    // glowing gas where stars are being born
    ]

    init(kind: Kind, radius: Float, stars count: Int = 5200, seed: UInt64 = 1) {
        self.kind = kind
        self.radius = radius
        root.addChild(spin)

        var generator = SeededGenerator(seed: seed)
        func random() -> Float { Float(generator.next()) }
        func gauss() -> Float {
            let u = max(random(), 1e-6), v = random()
            return (-2 * log(u)).squareRoot() * cos(2 * .pi * v)
        }

        var groups = [[(position: SIMD3<Float>, size: Float)]](repeating: [], count: GalaxyNode.tints.count)
        let R = radius
        let baseSize = R * 0.0047
        func add(_ position: SIMD3<Float>, tint: Int, boost: Float = 1) {
            let r = random()
            groups[tint].append((position, baseSize * boost * (0.55 + 1.5 * r * r * r * r)))
        }

        switch kind {
        case .spiral, .barred:
            let barred = kind == .barred
            for _ in 0..<count {
                let pick = random()
                if pick < 0.2 {
                    // Central bulge of old stars.
                    let p = SIMD3(gauss() * 0.085, gauss() * 0.055, gauss() * 0.085) * R
                    add(p, tint: random() < 0.6 ? 2 : 3)
                } else if barred && pick < 0.33 {
                    let p = SIMD3(max(-0.3, min(0.3, gauss() * 0.15)), gauss() * 0.025, gauss() * 0.035) * R
                    add(p, tint: random() < 0.7 ? 2 : 3)
                } else if pick < 0.5 {
                    // Smooth disc between the arms.
                    let r = R * pow(random(), 0.7) * 0.97
                    let angle = random() * 2 * .pi
                    add(SIMD3(r * cos(angle), gauss() * 0.013 * R, -r * sin(angle)), tint: random() < 0.5 ? 1 : 2, boost: 0.8)
                } else {
                    let inner: Float = barred ? 0.24 : 0.1
                    let t = pow(random(), 0.8)
                    let r = R * (inner + (1 - inner) * t)
                    let arm = Float(Int(random() * 2)) * .pi
                    let winding: Float = barred ? 3.7 : 4.5
                    let angle = arm + winding * t.squareRoot() + gauss() * (0.13 + 0.1 * t)
                    let p = SIMD3(r * cos(angle), gauss() * 0.012 * R, -r * sin(angle))
                    let colour = random()
                    if colour < 0.07 { add(p, tint: 4, boost: 1.7) } else { add(p, tint: colour < 0.72 ? 0 : 1) }
                }
            }
        case .elliptical:
            for _ in 0..<count {
                let p = SIMD3(gauss() * 0.33, gauss() * 0.22, gauss() * 0.27) * R
                let colour = random()
                add(p, tint: colour < 0.5 ? 2 : colour < 0.85 ? 3 : 1)
            }
        case .irregular:
            let clumps = (0..<6).map { _ in
                (centre: SIMD3(gauss() * 0.3, gauss() * 0.08, gauss() * 0.3) * R, spread: R * (0.1 + 0.2 * random()))
            }
            for _ in 0..<count {
                let clump = clumps[Int(random() * 5.99)]
                let p = clump.centre + SIMD3(gauss(), gauss() * 0.5, gauss()) * clump.spread
                let colour = random()
                if colour < 0.1 { add(p, tint: 4, boost: 1.7) } else { add(p, tint: colour < 0.65 ? 0 : 1) }
            }
        }

        for (index, group) in groups.enumerated() where !group.isEmpty {
            var material = UnlitMaterial(color: UIColor(GalaxyNode.tints[index]))
            material.faceCulling = .none
            spin.addChild(ModelEntity(mesh: SceneAssets.starCloud(group), materials: [material]))
        }

        // Soft light from the countless stars too faint to draw one by one.
        switch kind {
        case .spiral, .barred:
            spin.addChild(SceneAssets.glowDisc(size: R * 2.5, color: UIColor(SIMD3(0.45, 0.56, 0.95)), strength: 0.3, falloff: 1.5))
            addGlow(size: R * 0.75, color: UIColor(SIMD3(1, 0.86, 0.62)), strength: 0.95, falloff: 2.6, core: 0.7)
        case .elliptical:
            addGlow(size: R * 1.9, color: UIColor(SIMD3(1, 0.82, 0.58)), strength: 0.6, falloff: 2.2, core: 0.5)
        case .irregular:
            addGlow(size: R * 1.5, color: UIColor(SIMD3(0.5, 0.6, 1)), strength: 0.22, falloff: 1.6)
        }
    }

    private func addGlow(size: Float, color: UIColor, strength: Float, falloff: Float, core: Float = 0) {
        let sprite = SceneAssets.glowSprite(size: size, color: color, strength: strength, falloff: falloff, core: core)
        spin.addChild(sprite)
        billboards.append(sprite)
    }
}
