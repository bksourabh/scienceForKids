import RealityKit
import UIKit

/// The Sun, the eight planets and the Moon. Sizes and distances are stylised
/// so everything is visible at once; orbital periods keep their real ratios.
@MainActor
final class SolarSystemStage: Stage {
    /// Earth years that pass per second.
    var yearsPerSecond: Double = 1.0 / 24.0
    var isPaused = false
    var showLabels = true { didSet { labels.forEach { $0.isEnabled = showLabels } } }
    var showOrbits = true { didSet { applyOrbitVisibility() } }
    /// Orbit paths get in the way of a close-up, so the 3D view hides them while a body is in focus.
    var isCloseUp = false { didSet { applyOrbitVisibility() } }

    private var years: Double = 0
    private var orbitLines: [Entity] = []
    private var labels: [Entity] = []
    private var planets: [(node: BodyNode, phase: Double)] = []
    private var moon: BodyNode?
    private weak var earth: BodyNode?

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0.55, pitch: 0.5, distance: 2.3)
        distanceRange = 0.07...6
        arScale = 0.55
        arLift = 0.32

        addSun(radius: CelestialBody.sun.radius)

        let phases: [Double] = [0.9, 2.6, 4.1, 5.5, 0.2, 1.7, 3.3, 4.9]
        for (index, body) in CelestialBody.planets.enumerated() {
            let node = BodyNode(body: body)
            root.addChild(node.root)
            bodies.append(node)
            planets.append((node, phases[index]))
            orbitLines.append(addOrbitLine(radius: body.orbitRadius, brightness: 0.36))
            let offset = body.id == "saturn" ? node.radius * 1.5 : node.radius
            labels.append(addLabel(body.name, size: 0.018, at: SIMD3(0, offset + 0.02, 0), to: node.root))

            if body.id == "earth" {
                earth = node
                let moonNode = BodyNode(body: .moon)
                node.root.addChild(moonNode.root)
                bodies.append(moonNode)
                moon = moonNode
            }
        }
        labels.append(addLabel("Sun", size: 0.02, color: UIColor(red: 1, green: 0.9, blue: 0.6, alpha: 1),
                               at: SIMD3(0, CelestialBody.sun.radius + 0.035, 0)))
        place()
    }

    private func applyOrbitVisibility() {
        orbitLines.forEach { $0.isEnabled = showOrbits && !isCloseUp }
    }

    override func update(dt: Float) {
        guard !isPaused else { return }
        years += Double(dt) * yearsPerSecond
        // Spin is shown at a calm, fixed pace so surfaces stay readable at any orbit speed.
        for (node, _) in planets where node.body.spinSeconds != 0 {
            node.spinAngle += dt * 2 * .pi / Float(node.body.spinSeconds)
        }
        earth?.cloudAngle += dt * 0.05
        sun?.globe.orientation *= simd_quatf(angle: dt * 0.05, axis: SIMD3(0, 1, 0))
        place()
    }

    private func place() {
        for (node, phase) in planets {
            let angle = Float((phase + 2 * .pi * years / node.body.periodYears).truncatingRemainder(dividingBy: 2 * .pi))
            node.root.position = Stage.orbitPosition(radius: node.body.orbitRadius, angle: angle)
        }
        if let moon {
            // Slowed relative to the planets so it does not blur into a ring.
            let angle = Float((2 * .pi * years / (moon.body.periodYears * 3)).truncatingRemainder(dividingBy: 2 * .pi))
            moon.root.position = Stage.orbitPosition(radius: moon.body.orbitRadius, angle: angle)
            moon.spinAngle = angle + .pi   // same face always towards Earth
        }
    }
}
