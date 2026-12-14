import RealityKit
import UIKit

/// Earth with its magnetic field: looping field lines, a compass that follows them,
/// the solar wind being steered around the planet, and auroras at the magnetic poles.
@MainActor
final class MagneticFieldStage: Stage {
    enum FieldStyle { case hidden, dipole, windswept }

    /// Where the field's axis comes out of the ground in the north.
    static let magneticPole = (latitude: 80.7, longitude: -72.7)
    static let compassLongitude = 20.0

    let earth: BodyNode
    /// A point between the Sun and Earth, for framing the solar wind.
    let windFocus = Entity()

    var fieldStyle: FieldStyle = .dipole { didSet { applyVisibility() } }
    var showCompass = false { didSet { applyVisibility() } }
    var showWind = false { didSet { applyVisibility() } }
    var shieldOn = true { didSet { applyVisibility() } }
    var showAurora = false { didSet { applyVisibility() } }
    var showShieldOutline = true { didSet { applyVisibility() } }
    /// Latitude of the compass along its meridian, in degrees.
    var compassLatitude: Double = 35 { didSet { placeCompass() } }
    /// 0 = quiet Sun, 1 = solar storm.
    var storm: Float = 0.3 { didSet { sizeAuroras() } }
    var isSpinning = true

    /// How far the compass needle tips below level, in degrees (negative: the red end tips up).
    private(set) var compassDip: Double = 0

    private let radius: Float = 0.13
    private let sunX: Float = -0.85
    private let nose: Float = 0.36
    private let tailX: Float = 0.8
    private let magneticNorth: SIMD3<Float>

    private let magneticFrame = Entity()
    private let dipole = Entity()
    private let swept = Entity()
    private let shieldOutline = Entity()
    private let wind = Entity()
    private let compass = Entity()
    private let needle = Entity()
    private let compassStem: ModelEntity
    private var compassLabel: Entity?
    private var auroras: [(group: Entity, sign: Float)] = []

    private struct Particle {
        var x: Float
        var offset: Float
        var angle: Float
        var pace: Float
    }
    private var particles: [Particle] = []
    private var dots: [ModelEntity] = []
    private var time: Float = 0

    override init() {
        earth = BodyNode(body: .earth, radius: radius)
        magneticNorth = BodyNode.surfacePoint(latitude: Self.magneticPole.latitude, longitude: Self.magneticPole.longitude)
        compassStem = ModelEntity(mesh: .generateBox(size: SIMD3(0.003, 0.06, 0.003)), materials: [SceneAssets.glow(.white)])
        super.init()

        defaultPose = CameraPose(yaw: -0.35, pitch: 0.3, distance: 1.5)
        distanceRange = 0.4...4.0
        arScale = 0.55
        arLift = 0.35

        addSun(radius: 0.09, coronaScale: 3.0, at: SIMD3(sunX, 0, 0))
        windFocus.position = SIMD3(-0.12, 0, 0)
        root.addChild(windFocus)

        // Lean the pole towards the viewer so sunlight arrives side-on.
        earth.tilt.orientation = simd_quatf(angle: Float(Astronomy.obliquityDegrees) * .pi / 180, axis: SIMD3(1, 0, 0))
        root.addChild(earth.root)
        bodies.append(earth)
        earth.addAxisLine()
        addLabel("North Pole", size: 0.024, at: SIMD3(0, radius * 1.7, 0), to: earth.tilt)

        magneticFrame.orientation = simd_quatf(from: SIMD3(0, 1, 0), to: magneticNorth)
        earth.spinFrame.addChild(magneticFrame)

        buildDipole()
        buildSweptField()
        buildShieldOutline()
        buildWind()
        buildCompass()
        buildAuroras()

        applyVisibility()
        placeCompass()
        sizeAuroras()
    }

    override func update(dt: Float) {
        time += dt
        earth.cloudAngle += dt * 0.012
        if isSpinning {
            earth.spinAngle += dt * 0.12
        } else {
            // Turn the compass's meridian to the sunlit side facing the viewer.
            let target = -Float.pi / 2 - Float(Self.compassLongitude * .pi / 180) - 0.6
            var delta = (target - earth.spinAngle).truncatingRemainder(dividingBy: 2 * .pi)
            if delta > .pi { delta -= 2 * .pi }
            if delta < -.pi { delta += 2 * .pi }
            earth.spinAngle += delta * (1 - exp(-dt * 4))
        }

        if showAurora {
            for (index, aurora) in auroras.enumerated() {
                aurora.group.orientation = simd_quatf(angle: time * 0.4 * aurora.sign, axis: SIMD3(0, 1, 0))
                for (layer, ring) in aurora.group.children.enumerated() {
                    let flicker = 1 + 0.05 * sin(time * (2.1 + Float(layer)) + Float(index + layer) * 1.7)
                    ring.scale.y = ring.scale.x * flicker * 1.6
                }
            }
        }

        guard showWind else { return }
        let speed = 0.26 * (1 + 1.3 * storm)
        for i in particles.indices {
            particles[i].x += dt * speed * particles[i].pace
            var position = windPosition(particles[i])
            if particles[i].x > tailX || (!shieldOn && simd_length(position) < radius) {
                particles[i].x = sunX + 0.08
                position = windPosition(particles[i])
            }
            dots[i].position = position
        }
    }

    // MARK: State

    private func applyVisibility() {
        dipole.isEnabled = fieldStyle == .dipole
        swept.isEnabled = fieldStyle == .windswept && shieldOn
        shieldOutline.isEnabled = showWind && shieldOn && showShieldOutline
        wind.isEnabled = showWind
        compass.isEnabled = showCompass
        compassStem.isEnabled = showCompass
        compassLabel?.isEnabled = showCompass
        for aurora in auroras { aurora.group.isEnabled = showAurora && shieldOn }
    }

    /// Direction of a dipole field at a point on the unit globe (globe coordinates).
    private func fieldDirection(at up: SIMD3<Float>) -> SIMD3<Float> {
        simd_normalize(magneticNorth - 3 * simd_dot(magneticNorth, up) * up)
    }

    private func placeCompass() {
        let up = BodyNode.surfacePoint(latitude: compassLatitude, longitude: Self.compassLongitude)
        let field = fieldDirection(at: up)
        compassDip = Double(asin(max(-1, min(1, -simd_dot(field, up))))) * 180 / .pi
        compass.position = up * (radius + 0.06)
        needle.orientation = simd_quatf(from: SIMD3(0, 1, 0), to: field)
        compassStem.position = up * (radius + 0.03)
        compassStem.orientation = simd_quatf(from: SIMD3(0, 1, 0), to: up)
        compassLabel?.position = up * (radius + 0.125)
    }

    private func sizeAuroras() {
        let colatitude = (17 + 9 * storm) * Float.pi / 180
        for aurora in auroras {
            for (layer, ring) in aurora.group.children.enumerated() {
                let height = radius * (1.02 + 0.03 * Float(layer))
                let size = height * sin(colatitude)
                ring.scale = SIMD3(repeating: size)
                ring.position = SIMD3(0, aurora.sign * height * cos(colatitude), 0)
            }
        }
    }

    // MARK: Solar wind

    /// Radius of the magnetic shield around the Sun–Earth line at a given x.
    private func shieldRadius(x: Float) -> Float {
        let sunward = -x
        guard sunward < nose else { return 0 }
        let flare = sqrt(2 * nose * (nose - sunward))
        let limit = nose * 1.85
        return limit * tanh(flare / limit)
    }

    private func windPosition(_ particle: Particle) -> SIMD3<Float> {
        // Fan out from the Sun, then travel in a straight stream.
        let spread = min(max((particle.x - sunX) / 0.4, 0), 1)
        let eased = spread * spread * (3 - 2 * spread)
        let offset = particle.offset * (0.14 + 0.86 * eased)
        let bulge = shieldOn ? shieldRadius(x: particle.x) : 0
        let distance = sqrt(offset * offset + bulge * bulge)
        return SIMD3(particle.x, distance * cos(particle.angle), distance * sin(particle.angle))
    }

    private func buildWind() {
        var generator = SeededGenerator(seed: 11)
        let mesh = MeshResource.generateSphere(radius: 0.0042)
        let materials = [SceneAssets.glow(UIColor(red: 1, green: 0.82, blue: 0.42, alpha: 1)),
                         SceneAssets.glow(UIColor(red: 1, green: 0.62, blue: 0.3, alpha: 1))]
        for i in 0..<170 {
            let particle = Particle(x: sunX + 0.08 + Float(generator.next()) * (tailX - sunX - 0.08),
                                    offset: 0.5 * Float(generator.next()).squareRoot(),
                                    angle: Float(generator.next()) * 2 * .pi,
                                    pace: 0.75 + 0.5 * Float(generator.next()))
            let dot = ModelEntity(mesh: mesh, materials: [materials[i % 2]])
            dot.position = windPosition(particle)
            particles.append(particle)
            dots.append(dot)
            wind.addChild(dot)
        }
        root.addChild(wind)
        addLabel("Solar wind", size: 0.026, color: UIColor(red: 1, green: 0.82, blue: 0.42, alpha: 1),
                 at: SIMD3(-0.5, 0.2, 0), to: wind)
    }

    private func buildShieldOutline() {
        let limit = sqrt(2 * nose * (nose + tailX))
        var paths: [[SIMD3<Float>]] = []
        for k in 0..<3 {
            let angle = Float(k) * .pi / 3
            var path: [SIMD3<Float>] = []
            for i in 0...80 {
                let flare = limit * (Float(i) / 40 - 1)
                let x = flare * flare / (2 * nose) - nose
                let distance = shieldRadius(x: x) * (flare < 0 ? -1 : 1)
                path.append(SIMD3(x, distance * cos(angle), distance * sin(angle)))
            }
            paths.append(path)
        }
        let colour = UIColor(red: 0.5, green: 0.42, blue: 0.95, alpha: 1)
        shieldOutline.addChild(ModelEntity(mesh: SceneAssets.polyTubes(paths, thickness: 0.0011),
                                           materials: [SceneAssets.line(colour)]))
        root.addChild(shieldOutline)
        addLabel("Magnetic shield", size: 0.026, color: UIColor(red: 0.72, green: 0.66, blue: 1, alpha: 1),
                 at: SIMD3(-0.3, -0.3, 0), to: shieldOutline)
    }

    // MARK: Field lines

    /// Dipole field lines around `axis`. Each line obeys r = L·cos²(latitude).
    private func fieldLines(shells: [Float], meridians: Int, axis: SIMD3<Float>) -> [[SIMD3<Float>]] {
        let turn = simd_quatf(from: SIMD3(0, 1, 0), to: axis)
        var paths: [[SIMD3<Float>]] = []
        for shell in shells {
            let limit = acos((1 / shell).squareRoot())
            for m in 0..<meridians {
                let longitude = 2 * Float.pi * (Float(m) + 0.5) / Float(meridians)
                var path: [SIMD3<Float>] = []
                for i in 0...48 {
                    let latitude = limit * (Float(i) / 24 - 1)
                    let r = shell * radius * cos(latitude) * cos(latitude)
                    path.append(turn.act(SIMD3(r * cos(latitude) * cos(longitude), r * sin(latitude), -r * cos(latitude) * sin(longitude))))
                }
                paths.append(path)
            }
        }
        return paths
    }

    private func buildDipole() {
        let blue = UIColor(red: 0.36, green: 0.74, blue: 1, alpha: 1)
        let shells: [Float] = [1.6, 2.3, 3.2]
        let lines = fieldLines(shells: shells, meridians: 8, axis: SIMD3(0, 1, 0))
        dipole.addChild(ModelEntity(mesh: SceneAssets.polyTubes(lines, thickness: 0.0012), materials: [SceneAssets.line(blue)]))

        // Arrowheads: outside the planet the field runs from south to north.
        let arrowColour = UIColor(red: 0.62, green: 0.88, blue: 1, alpha: 1)
        let cone = MeshResource.generateCone(height: 0.02, radius: 0.0065)
        for m in 0..<8 {
            let longitude = 2 * Float.pi * (Float(m) + 0.5) / 8
            let arrow = ModelEntity(mesh: cone, materials: [SceneAssets.glow(arrowColour)])
            let r = shells[1] * radius
            arrow.position = SIMD3(r * cos(longitude), 0, -r * sin(longitude))
            dipole.addChild(arrow)
        }

        let pink = UIColor(red: 1, green: 0.42, blue: 0.68, alpha: 1)
        let axisLine = ModelEntity(mesh: .generateBox(size: SIMD3(radius * 0.025, radius * 3.1, radius * 0.025), cornerRadius: radius * 0.012),
                                   materials: [SceneAssets.glow(pink)])
        dipole.addChild(axisLine)
        addLabel("Magnetic axis", size: 0.024, color: pink, at: SIMD3(0, -radius * 1.75, 0), to: dipole)
        magneticFrame.addChild(dipole)
    }

    /// The same field as the solar wind leaves it: squashed towards the Sun, stretched away from it.
    private func buildSweptField() {
        let lines = fieldLines(shells: [1.6, 2.3, 3.2], meridians: 8, axis: earth.axis).map { path in
            path.map { point in
                let factor = 1.1 + 0.5 * tanh(point.x / (2 * radius))
                return SIMD3(point.x * factor, point.y, point.z)
            }
        }
        let blue = UIColor(red: 0.36, green: 0.74, blue: 1, alpha: 1)
        swept.addChild(ModelEntity(mesh: SceneAssets.polyTubes(lines, thickness: 0.0012), materials: [SceneAssets.line(blue)]))
        root.addChild(swept)
    }

    // MARK: Compass and auroras

    private func buildCompass() {
        let red = UIColor(red: 1, green: 0.27, blue: 0.3, alpha: 1)
        let cone = MeshResource.generateCone(height: 0.048, radius: 0.009)
        let north = ModelEntity(mesh: cone, materials: [SceneAssets.glow(red)])
        north.position = SIMD3(0, 0.024, 0)
        let south = ModelEntity(mesh: cone, materials: [SceneAssets.glow(.white)])
        south.position = SIMD3(0, -0.024, 0)
        south.orientation = simd_quatf(angle: .pi, axis: SIMD3(1, 0, 0))
        needle.addChild(north)
        needle.addChild(south)
        compass.addChild(needle)
        compass.addChild(ModelEntity(mesh: .generateSphere(radius: 0.007), materials: [SceneAssets.glow(UIColor(white: 0.8, alpha: 1))]))
        earth.spinFrame.addChild(compass)
        // The stem and label sit in the globe's frame too, but outside the tilting needle.
        earth.spinFrame.addChild(compassStem)
        compassLabel = addLabel("Compass", size: 0.024, at: .zero, to: earth.spinFrame)
    }

    private func buildAuroras() {
        let colours: [(UIColor, CGFloat)] = [
            (UIColor(red: 0.3, green: 1, blue: 0.5, alpha: 1), 0.95),
            (UIColor(red: 0.35, green: 1, blue: 0.75, alpha: 1), 0.6),
            (UIColor(red: 0.75, green: 0.45, blue: 1, alpha: 1), 0.4),
        ]
        let mesh = SceneAssets.tube(radius: 1, thickness: 0.06, segments: 72)
        for sign in [Float(1), -1] {
            let group = Entity()
            for (colour, alpha) in colours {
                group.addChild(ModelEntity(mesh: mesh, materials: [SceneAssets.glow(colour, alpha: alpha)]))
            }
            magneticFrame.addChild(group)
            auroras.append((group, sign))
        }
    }
}
