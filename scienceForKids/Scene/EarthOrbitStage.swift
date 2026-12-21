import RealityKit
import UIKit

/// Sun in the middle, a tilted Earth travelling around it through the year.
/// Used by the "trip around the Sun" and "seasons" lessons.
@MainActor
final class EarthOrbitStage: Stage {
    let earth: BodyNode
    let orbitRadius: Float = 0.46

    /// 1...366.25
    var dayOfYear: Double = 80 { didSet { placeEarth() } }
    var isPlaying = true
    var daysPerSecond: Double = 18
    var spinsPerSecond: Float = 0.22

    var showAxis = true { didSet { axisParts.forEach { $0.isEnabled = showAxis } } }
    var showDistanceMarkers = false { didSet { distanceMarkers.forEach { $0.isEnabled = showDistanceMarkers } } }
    var showSeasonMarkers = false { didSet { seasonMarkers.forEach { $0.isEnabled = showSeasonMarkers } } }
    var showSunRay = false { didSet { sunRay.isEnabled = showSunRay } }
    var showCity = false { didSet { cityParts.forEach { $0.isEnabled = showCity } } }

    private var axisParts: [Entity] = []
    private var distanceMarkers: [Entity] = []
    private var seasonMarkers: [Entity] = []
    private var cityParts: [Entity] = []
    private let sunRay: ModelEntity
    private var latitudeRing: ModelEntity?
    private let cityPin: ModelEntity

    init(earthRadius: Float = 0.05) {
        earth = BodyNode(body: .earth, radius: earthRadius)
        sunRay = ModelEntity(mesh: .generateBox(size: SIMD3(1, 0.0022, 0.0022)),
                             materials: [SceneAssets.glow(UIColor(red: 1, green: 0.85, blue: 0.4, alpha: 1), alpha: 0.55)])
        cityPin = ModelEntity(mesh: .generateSphere(radius: earthRadius * 0.085),
                              materials: [SceneAssets.glow(UIColor(red: 1, green: 0.3, blue: 0.45, alpha: 1))])
        super.init()

        defaultPose = CameraPose(yaw: 0.35, pitch: 0.62, distance: 2.35)
        distanceRange = 0.15...4
        arScale = 0.75
        arLift = 0.28

        addSun(radius: 0.085)
        addOrbitLine(radius: orbitRadius, brightness: 0.5)
        root.addChild(earth.root)
        bodies.append(earth)

        axisParts.append(earth.addAxisLine(color: UIColor(white: 1, alpha: 1)))
        let north = addLabel("N", size: 0.026, color: .white,
                             at: SIMD3(0, earthRadius * 1.85, 0), to: earth.tilt)
        axisParts.append(north)

        // Month names around the orbit.
        for month in 0..<12 {
            let mid = Astronomy.firstDay(ofMonth: month) + 14
            let position = Stage.orbitPosition(radius: orbitRadius + 0.075, angle: EarthOrbitStage.angle(forDay: mid))
            addLabel(Astronomy.monthShort[month], size: 0.024, color: UIColor(white: 0.85, alpha: 1), at: position)
            let tickAngle = EarthOrbitStage.angle(forDay: Astronomy.firstDay(ofMonth: month))
            let tick = ModelEntity(mesh: .generateSphere(radius: 0.0038), materials: [SceneAssets.glow(.white, alpha: 0.8)])
            tick.position = Stage.orbitPosition(radius: orbitRadius, angle: tickAngle)
            root.addChild(tick)
        }

        // Closest / farthest points.
        let warm = UIColor(red: 1, green: 0.72, blue: 0.35, alpha: 1)
        for (day, text) in [(3.0, "Closest to Sun\n147 million km"), (185.0, "Farthest from Sun\n152 million km")] {
            let angle = EarthOrbitStage.angle(forDay: day)
            let marker = addLabel(text, size: 0.021, color: warm,
                                  at: Stage.orbitPosition(radius: orbitRadius - 0.11, angle: angle) + SIMD3(0, 0.06, 0))
            distanceMarkers.append(marker)
        }

        // Solstices and equinoxes (named for the northern half of Earth), inside the orbit so they clear the month names.
        let cool = UIColor(red: 0.55, green: 0.85, blue: 1, alpha: 1)
        for (day, text) in [(80.0, "March equinox"), (172.0, "June solstice"), (266.0, "September equinox"), (355.0, "December solstice")] {
            let angle = EarthOrbitStage.angle(forDay: day)
            let marker = addLabel(text, size: 0.021, color: cool,
                                  at: Stage.orbitPosition(radius: orbitRadius - 0.17, angle: angle))
            seasonMarkers.append(marker)
        }

        root.addChild(sunRay)
        earth.spinFrame.addChild(cityPin)
        cityParts.append(cityPin)

        distanceMarkers.forEach { $0.isEnabled = false }
        seasonMarkers.forEach { $0.isEnabled = false }
        sunRay.isEnabled = false
        cityParts.forEach { $0.isEnabled = false }
        placeEarth()
    }

    /// Orbit angle for a day: the north pole leans towards +X, so Earth sits at −X on the June solstice.
    static func angle(forDay day: Double) -> Float {
        Float(Double.pi + 2 * Double.pi * (day - Astronomy.juneSolsticeDay) / Astronomy.daysPerYear)
    }

    func setCity(_ city: City) {
        let r = earth.radius
        latitudeRing?.removeFromParent()
        cityParts.removeAll { $0 === latitudeRing }
        let phi = Float(city.latitude * .pi / 180)
        let ring = ModelEntity(mesh: SceneAssets.tube(radius: cos(phi) * r * 1.012, thickness: r * 0.018, segments: 96),
                               materials: [SceneAssets.glow(UIColor(red: 1, green: 0.4, blue: 0.55, alpha: 1), alpha: 0.9)])
        ring.position = SIMD3(0, sin(phi) * r * 1.012, 0)
        ring.isEnabled = showCity
        earth.tilt.addChild(ring)
        latitudeRing = ring
        cityParts.append(ring)
        cityPin.position = BodyNode.surfacePoint(latitude: city.latitude, longitude: city.longitude) * r * 1.02
    }

    override func update(dt: Float) {
        guard isPlaying else { return }
        var day = dayOfYear + Double(dt) * daysPerSecond
        if day > 366.25 { day -= Astronomy.daysPerYear }
        dayOfYear = day
        earth.spinAngle += dt * spinsPerSecond * 2 * .pi
        earth.cloudAngle += dt * 0.04
    }

    private func placeEarth() {
        let position = Stage.orbitPosition(radius: orbitRadius, angle: EarthOrbitStage.angle(forDay: dayOfYear))
        earth.root.position = position

        // Beam of sunlight from the Sun's surface to Earth's.
        let sunRadius = sun?.radius ?? 0
        let length = max(simd_length(position) - sunRadius - earth.radius * 1.15, 0.01)
        let direction = simd_normalize(position)
        sunRay.scale = SIMD3(length, 1, 1)
        sunRay.position = direction * (sunRadius + length / 2)
        sunRay.orientation = simd_quatf(from: SIMD3(1, 0, 0), to: direction)
    }
}
