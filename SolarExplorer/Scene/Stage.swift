import RealityKit
import UIKit

struct CameraPose {
    var yaw: Float
    var pitch: Float
    var distance: Float
}

/// A self-contained 3D scene that can be shown either in AR or with the virtual camera.
/// Content is authored in metres so that it fits on a table top at scale 1.
@MainActor
class Stage {
    let root = Entity()
    var bodies: [BodyNode] = []
    var sun: SunNode?
    /// Entities kept facing the camera (labels, the corona).
    var billboards: [Entity] = []
    /// Text labels; kept at a steady apparent size however near the camera is.
    private var textLabels: [Entity] = []

    var defaultPose = CameraPose(yaw: 0.5, pitch: 0.45, distance: 2.0)
    var distanceRange: ClosedRange<Float> = 0.08...4.5
    /// Starting size and height above the surface when placed in AR.
    var arScale: Float = 0.6
    var arLift: Float = 0.3

    init() {
        BodyTag.registerComponent()
    }

    /// Advance animation. Called once per rendered frame.
    func update(dt: Float) {}

    /// Called after `update` with the current camera so view-dependent parts can follow.
    func frame(camera: Transform, labelReference: Float) {
        for label in textLabels where label.isEnabled {
            let distance = simd_distance(camera.translation, label.position(relativeTo: nil))
            let scale = min(max(distance / labelReference, 0.12), 2.2)
            label.setScale(SIMD3(repeating: scale), relativeTo: nil)
        }
        let sunPosition = sun?.root.position(relativeTo: nil) ?? root.position(relativeTo: nil)
        for node in bodies {
            let toSun = sunPosition - node.root.position(relativeTo: nil)
            let length = simd_length(toSun)
            if length > 1e-5 { node.setSunDirection(toSun / length) }
        }
        for entity in billboards where entity.isEnabled {
            entity.setOrientation(camera.rotation, relativeTo: nil)
        }
    }

    func node(id: String) -> BodyNode? { bodies.first { $0.body.id == id } }

    /// What the virtual camera should look at, and from how far, for a selected body.
    func focus(for id: String) -> (entity: Entity, distance: Float)? {
        if id == "sun", let sun { return (sun.root, sun.radius * 7) }
        guard let node = node(id: id) else { return nil }
        return (node.root, max(node.radius * 7.5, 0.1))
    }

    // MARK: Building blocks

    @discardableResult
    func addSun(radius: Float, coronaScale: Float = 3.4, at position: SIMD3<Float> = .zero) -> SunNode {
        let node = SunNode(radius: radius, coronaScale: coronaScale)
        node.root.position = position
        root.addChild(node.root)
        billboards.append(node.corona)
        sun = node
        return node
    }

    @discardableResult
    func addOrbitLine(radius: Float, brightness: CGFloat = 0.42, to parent: Entity? = nil) -> ModelEntity {
        // Opaque on purpose: drawn before the glow layers, so it never sorts wrongly against them.
        let line = ModelEntity(mesh: SceneAssets.tube(radius: radius, thickness: 0.0006),
                               materials: [SceneAssets.glow(UIColor(white: brightness, alpha: 1))])
        (parent ?? root).addChild(line)
        return line
    }

    @discardableResult
    func addLabel(_ text: String, size: CGFloat = 0.016, color: UIColor = .white, at position: SIMD3<Float>, to parent: Entity? = nil) -> Entity {
        let label = SceneAssets.label(text, size: size, color: color)
        label.position = position
        (parent ?? root).addChild(label)
        billboards.append(label)
        textLabels.append(label)
        return label
    }

    /// Position on a circular orbit, counter-clockwise seen from above the north pole.
    static func orbitPosition(radius: Float, angle: Float) -> SIMD3<Float> {
        SIMD3(cos(angle) * radius, 0, -sin(angle) * radius)
    }
}
