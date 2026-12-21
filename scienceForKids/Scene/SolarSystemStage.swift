import RealityKit
import UIKit

/// The Sun, the eight planets, the Moon, the asteroid belt and three spacecraft. Sizes and distances are stylised
/// so everything is visible at once; orbital periods keep their real ratios.
@MainActor
final class SolarSystemStage: Stage {
    /// Earth years that pass per second.
    var yearsPerSecond: Double = 1.0 / 24.0
    var isPaused = false
    var showLabels = true { didSet { applyLabels() } }
    var showOrbits = true { didSet { applyOrbitVisibility() } }
    /// Orbit paths get in the way of a close-up, so the 3D view hides them while a body is in focus.
    var isCloseUp = false { didSet { applyOrbitVisibility() } }
    /// The body being visited: decides which names show, how close you can zoom and how fast time runs.
    var selectedID: String? {
        didSet {
            let object = objects.first { $0.id == selectedID }
            distanceRange = (object.map { $0.focus.distance * 0.55 } ?? 0.07)...6
            voyagerLight.isEnabled = selectedID != "voyager"
            applyLabels()
        }
    }

    /// Close to Earth these names would sit on top of each other, so they wait until you visit.
    private static let nearEarth: Set<String> = ["earth", "iss", "webb"]
    /// Visiting a spacecraft slows the planets down. For the station it is enough that one Earth day lasts 16 laps.
    private static let slowed: [String: Float] = ["iss": 1.0 / 96, "webb": 0.25]
    /// Seconds per lap of the Space Station: seen from afar, and while visiting it.
    private static let lap: (afar: Float, visiting: Float) = (4, 30)

    private var years: Double = 0
    private var orbitLines: [Entity] = []
    private var labels: [Entity] = []
    private var planets: [(node: BodyNode, phase: Double)] = []
    private var moon: BodyNode?
    private weak var earth: BodyNode?

    private let belt = AsteroidBelt()
    private let webb = SpaceObject.webbTelescope()
    private let stationArm = Entity()
    private var stationAngle: Float = 0
    private var objects: [SpaceObject] = []
    private var objectLabels: [String: Entity] = [:]
    private var vestaLabel: Entity?
    private let voyagerLight = SceneAssets.glowSprite(size: 0.045, color: UIColor(red: 0.75, green: 0.85, blue: 1, alpha: 1),
                                                      strength: 0.95, falloff: 3, core: 1)
    private var rate: Float = 1
    private var lapRate: Float = 1 / SolarSystemStage.lap.afar
    private var litSunPosition: SIMD3<Float>?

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
        addObjects()
        applyLabels()
        place()
    }

    private func addObjects() {
        root.addChild(belt.root)
        root.addChild(webb.root)
        objects = [belt.vesta, webb]

        if let earth {
            // The station's orbit leans 51.6° from the equator. Leaning it the opposite way to Earth's own
            // 23.4° tilt leaves it 28.2° from level.
            let orbit = Entity()
            orbit.orientation = simd_quatf(angle: 28.2 * .pi / 180, axis: SIMD3(0, 0, 1))
            let station = SpaceObject.spaceStation(over: earth.root)
            station.root.position = SIMD3(earth.radius * 1.3, 0, 0)
            earth.root.addChild(orbit)
            orbit.addChild(stationArm)
            stationArm.addChild(station.root)
            objects.append(station)
        }

        // Voyager 1 left to the north, about 35° above the plane of the planets.
        let north: Float = 35 * .pi / 180, around: Float = 2.95
        let voyager = SpaceObject.voyager(at: SIMD3(cos(north) * cos(around), sin(north), -cos(north) * sin(around)) * 0.88)
        root.addChild(voyager.root)
        objects.append(voyager)
        // Too small to see from afar, so a point of light marks it until you visit.
        voyager.root.addChild(voyagerLight)
        billboards.append(voyagerLight)

        let above: [String: Float] = ["asteroidBelt": 0.02, "iss": 0.0075, "webb": 0.0085, "voyager": 0.0155]
        for object in objects {
            let name = CelestialBody.objects.first { $0.id == object.id }?.buttonName ?? object.id
            objectLabels[object.id] = addLabel(name, size: 0.018, at: SIMD3(0, above[object.id] ?? 0.02, 0), to: object.root)
        }
        vestaLabel = addLabel("Vesta", size: 0.018, at: SIMD3(0, 0.009, 0), to: belt.vesta.root)
    }

    private func applyLabels() {
        labels.forEach { $0.isEnabled = showLabels }
        for (id, label) in objectLabels {
            let fits = SolarSystemStage.nearEarth.contains(id)
                ? selectedID.map(SolarSystemStage.nearEarth.contains) ?? false
                : id != "asteroidBelt" || selectedID != id
            label.isEnabled = showLabels && fits
        }
        objectLabels["voyager"]?.position.y = selectedID == "voyager" ? 0.0155 : 0.04   // clear of its light
        vestaLabel?.isEnabled = showLabels && selectedID == "asteroidBelt"
    }

    override func focus(for id: String) -> Focus? {
        objects.first { $0.id == id }?.focus ?? super.focus(for: id)
    }

    override func frame(camera: Transform, labelReference: Float, labelScale: Float) {
        super.frame(camera: camera, labelReference: labelReference, labelScale: labelScale)
        // A close-up can put the camera inside the asteroid belt or right beside another planet, which would then
        // loom in front of the one being visited. Whatever gets in the way like that steps aside.
        let eye = root.convert(position: camera.translation, from: nil)
        let visited = planets.first { $0.node.body.id == selectedID }?.node
        let reach = visited.map { simd_distance(eye, $0.root.position) }
        for (node, _) in planets {
            var looms = false
            if let visited, let reach, node !== visited {
                let distance = simd_distance(eye, node.root.position)
                looms = distance < reach && node.radius / distance > 0.25 * visited.radius / reach
            }
            node.root.isEnabled = !looms
        }
        let toRing = simd_length(SIMD2(simd_length(SIMD2(eye.x, eye.z)) - AsteroidBelt.middle, eye.y))
        belt.root.isEnabled = selectedID == nil || selectedID == "asteroidBelt" || toRing > max(reach ?? 0, 0.12)
        // Spacecraft and asteroids are lit from the Sun's position, which only moves in AR.
        guard let position = sun?.root.position(relativeTo: nil) else { return }
        if let litSunPosition, simd_distance_squared(position, litSunPosition) < 1e-8 { return }
        litSunPosition = position
        for object in objects { SolarSystemStage.light(object.model, from: position) }
        SolarSystemStage.light(belt.root, from: position)
    }

    private static func light(_ entity: Entity, from sun: SIMD3<Float>) {
        if let model = entity as? ModelEntity, var material = model.model?.materials.first as? CustomMaterial {
            let shine = material.custom.value.w
            // Text and glow sprites have no shader of this kind; only touch what `craftMaterial` made.
            if model.name == "craft" {
                material.custom.value = SIMD4(sun.x, sun.y, sun.z, shine)
                model.model?.materials = [material]
            }
        }
        entity.children.forEach { light($0, from: sun) }
    }

    private func applyOrbitVisibility() {
        orbitLines.forEach { $0.isEnabled = showOrbits && !isCloseUp }
    }

    override func update(dt: Float) {
        guard !isPaused else { return }
        let k = 1 - exp(-dt * 4)
        rate += ((selectedID.flatMap { SolarSystemStage.slowed[$0] } ?? 1) - rate) * k
        lapRate += (1 / (selectedID == "iss" ? SolarSystemStage.lap.visiting : SolarSystemStage.lap.afar) - lapRate) * k
        stationAngle = (stationAngle + dt * 2 * .pi * lapRate).truncatingRemainder(dividingBy: 2 * .pi)
        belt.update(years: years, dt: dt)
        let dt = dt * rate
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
        stationArm.orientation = simd_quatf(angle: stationAngle, axis: SIMD3(0, 1, 0))
        if let earth {
            // Webb goes round the Sun in step with Earth, on the far side of it, making a slow loop of its own.
            let centre = earth.root.position
            let loop = Float((4 * .pi * years).truncatingRemainder(dividingBy: 2 * .pi))
            webb.root.orientation = simd_quatf(angle: atan2(-centre.z, centre.x), axis: SIMD3(0, 1, 0))
            webb.root.position = centre + webb.root.orientation.act(SIMD3(0.056, sin(loop) * 0.01, cos(loop) * 0.012))
        }
        if let moon {
            // Slowed relative to the planets so it does not blur into a ring.
            let angle = Float((2 * .pi * years / (moon.body.periodYears * 3)).truncatingRemainder(dividingBy: 2 * .pi))
            moon.root.position = Stage.orbitPosition(radius: moon.body.orbitRadius, angle: angle)
            moon.spinAngle = angle + .pi   // same face always towards Earth
        }
    }
}
