import RealityKit
import UIKit

/// A big Earth spinning in steady sunlight, with a "You" pin so a child can
/// watch one place travel from night into day and back again.
@MainActor
final class EarthRotationStage: Stage {
    let earth: BodyNode
    let observer = City(name: "You", latitude: 28.6, longitude: 77.2)

    /// Sun-clock time at the pin, 0..<24.
    var hours: Double = 4.5 { didSet { applySpin() } }
    var isPlaying = true
    var hoursPerSecond: Double = 1.6

    var showSpinArrow = true { didSet { spinArrow.isEnabled = showSpinArrow } }
    var showCompass = false { didSet { compass.forEach { $0.isEnabled = showCompass } } }
    var showDayNightLabels = false { didSet { dayNight.forEach { $0.isEnabled = showDayNightLabels } } }

    private let spinArrow = Entity()
    private var compass: [Entity] = []
    private var dayNight: [Entity] = []
    private let sunPosition = SIMD3<Float>(-0.82, 0, 0)

    /// Sun's declination as seen from Earth in this scene (zero: an equinox day).
    var declination: Double {
        let toSun = simd_normalize(sunPosition - earth.root.position)
        return Double(asin(simd_dot(earth.axis, toSun)))
    }

    override init() {
        let radius: Float = 0.2
        earth = BodyNode(body: .earth, radius: radius)
        super.init()

        defaultPose = CameraPose(yaw: -0.38, pitch: 0.34, distance: 1.55)
        distanceRange = 0.4...3.5
        arScale = 0.6
        arLift = 0.3

        addSun(radius: 0.1, coronaScale: 3.0, at: sunPosition)

        // Lean the pole towards the viewer so sunlight arrives side-on: an equinox.
        earth.tilt.orientation = simd_quatf(angle: Float(Astronomy.obliquityDegrees) * .pi / 180, axis: SIMD3(1, 0, 0))
        root.addChild(earth.root)
        bodies.append(earth)
        earth.addAxisLine()
        addLabel("North Pole", size: 0.026, at: SIMD3(0, radius * 1.66, 0), to: earth.tilt)

        buildSpinArrow(radius: radius)
        buildPin(radius: radius)
        buildSunRays(radius: radius)

        let dayColor = UIColor(red: 1, green: 0.86, blue: 0.5, alpha: 1)
        let nightColor = UIColor(red: 0.62, green: 0.7, blue: 1, alpha: 1)
        dayNight.append(addLabel("DAY", size: 0.034, color: dayColor, at: SIMD3(-radius * 1.25, -radius * 1.2, 0)))
        dayNight.append(addLabel("NIGHT", size: 0.034, color: nightColor, at: SIMD3(radius * 1.25, -radius * 1.2, 0)))

        compass.forEach { $0.isEnabled = false }
        dayNight.forEach { $0.isEnabled = false }
        applySpin()
    }

    override func update(dt: Float) {
        earth.cloudAngle += dt * 0.012
        guard isPlaying else { return }
        hours = (hours + Double(dt) * hoursPerSecond).truncatingRemainder(dividingBy: 24)
    }

    /// Turn the globe so the pin's sun-clock reads `hours`.
    private func applySpin() {
        let toSun = earth.tilt.orientation.inverse.act(simd_normalize(sunPosition))
        let sunAngle = atan2(-toSun.z, toSun.x)
        let pinAngle = Float(observer.longitude * .pi / 180)
        let hourAngle = Float((hours - 12) / 24 * 2 * .pi)
        earth.spinAngle = sunAngle - pinAngle + hourAngle
    }

    private func buildSpinArrow(radius: Float) {
        let colour = UIColor(red: 0.45, green: 0.95, blue: 0.85, alpha: 1)
        let arcRadius = radius * 0.5
        let sweep: Float = 1.55 * .pi
        let arc = ModelEntity(mesh: SceneAssets.tube(radius: arcRadius, thickness: 0.0035, arc: sweep, segments: 72),
                              materials: [SceneAssets.glow(colour)])
        let head = ModelEntity(mesh: .generateCone(height: 0.03, radius: 0.012), materials: [SceneAssets.glow(colour)])
        head.position = SIMD3(cos(sweep) * arcRadius, 0, -sin(sweep) * arcRadius)
        // Point the cone along the direction of travel (counter-clockwise from above).
        let tangent = SIMD3(-sin(sweep), 0, -cos(sweep))
        head.orientation = simd_quatf(from: SIMD3(0, 1, 0), to: tangent)
        spinArrow.addChild(arc)
        spinArrow.addChild(head)
        spinArrow.position = SIMD3(0, radius * 1.3, 0)
        earth.tilt.addChild(spinArrow)
    }

    private func buildPin(radius: Float) {
        let pink = UIColor(red: 1, green: 0.32, blue: 0.5, alpha: 1)
        let up = BodyNode.surfacePoint(latitude: observer.latitude, longitude: observer.longitude)
        let east = BodyNode.eastDirection(longitude: observer.longitude)

        let stem = ModelEntity(mesh: .generateBox(size: SIMD3(0.003, 0.03, 0.003)), materials: [SceneAssets.glow(.white)])
        stem.position = up * (radius + 0.015)
        stem.orientation = simd_quatf(from: SIMD3(0, 1, 0), to: up)
        let head = ModelEntity(mesh: .generateSphere(radius: 0.011), materials: [SceneAssets.glow(pink)])
        head.position = up * (radius + 0.034)
        earth.spinFrame.addChild(stem)
        earth.spinFrame.addChild(head)
        addLabel("You", size: 0.028, color: .white, at: up * (radius + 0.062), to: earth.spinFrame)

        let eastColor = UIColor(red: 1, green: 0.75, blue: 0.3, alpha: 1)
        let westColor = UIColor(red: 0.75, green: 0.6, blue: 1, alpha: 1)
        for (direction, text, colour) in [(east, "East", eastColor), (-east, "West", westColor)] {
            let tip = simd_normalize(up + direction * 0.42)
            let arrow = ModelEntity(mesh: .generateCone(height: 0.022, radius: 0.008), materials: [SceneAssets.glow(colour)])
            arrow.position = tip * (radius + 0.012)
            arrow.orientation = simd_quatf(from: SIMD3(0, 1, 0), to: simd_normalize(direction - tip * simd_dot(direction, tip)))
            let shaft = simd_normalize(up + direction * 0.2)
            let bar = ModelEntity(mesh: .generateBox(size: SIMD3(0.003, 0.05, 0.003)), materials: [SceneAssets.glow(colour)])
            bar.position = shaft * (radius + 0.012)
            bar.orientation = simd_quatf(from: SIMD3(0, 1, 0), to: simd_normalize(direction - shaft * simd_dot(direction, shaft)))
            earth.spinFrame.addChild(arrow)
            earth.spinFrame.addChild(bar)
            let label = addLabel(text, size: 0.026, color: colour, at: simd_normalize(up + direction * 0.62) * (radius + 0.03), to: earth.spinFrame)
            compass += [arrow, bar, label]
        }
    }

    private func buildSunRays(radius: Float) {
        let colour = UIColor(red: 1, green: 0.85, blue: 0.45, alpha: 1)
        let start: Float = -0.66, end: Float = -radius * 1.5
        for (y, z) in [(0.12, 0.0), (-0.12, 0.0), (0.0, 0.13), (0.0, -0.13), (0.0, 0.0)] as [(Float, Float)] {
            let ray = ModelEntity(mesh: .generateBox(size: SIMD3(end - start, 0.002, 0.002)),
                                  materials: [SceneAssets.glow(colour, alpha: 0.35)])
            ray.position = SIMD3((start + end) / 2, y, z)
            root.addChild(ray)
        }
    }
}
