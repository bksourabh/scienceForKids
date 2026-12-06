import SwiftUI

struct BodyFact: Identifiable, Hashable {
    let label: String
    let value: String
    let symbol: String
    var id: String { label }
}

/// One body of the solar system: how it is drawn and what we teach about it.
struct CelestialBody: Identifiable, Hashable {
    let id: String
    let name: String
    let kind: String
    let tagline: String
    let story: String
    let texture: String
    let nightTexture: String?
    let cloudTexture: String?
    /// Display radius in metres at stage scale 1 (stylised, not to scale).
    let radius: Float
    /// Display orbit radius in metres at stage scale 1.
    let orbitRadius: Float
    let periodYears: Double
    /// Seconds per spin in the model; negative spins backwards.
    let spinSeconds: Double
    let tiltDegrees: Float
    let atmosphere: SIMD3<Float>
    let tint: Color
    let facts: [BodyFact]

    static func == (a: CelestialBody, b: CelestialBody) -> Bool { a.id == b.id }
    func hash(into hasher: inout Hasher) { hasher.combine(id) }
}

extension CelestialBody {
    static let sun = CelestialBody(
        id: "sun", name: "Sun", kind: "Star",
        tagline: "Our very own star",
        story: "The Sun is a giant ball of glowing gas. It is so big that more than a million Earths could fit inside, and its light takes about 8 minutes to reach us.",
        texture: "2k_sun", nightTexture: nil, cloudTexture: nil,
        radius: 0.075, orbitRadius: 0, periodYears: 1, spinSeconds: 60, tiltDegrees: 7.25,
        atmosphere: .zero, tint: Color(red: 1.0, green: 0.72, blue: 0.2),
        facts: [
            BodyFact(label: "Width", value: "1.39 million km", symbol: "ruler"),
            BodyFact(label: "Surface", value: "5,500 °C", symbol: "thermometer.sun"),
            BodyFact(label: "Age", value: "4.6 billion yrs", symbol: "hourglass"),
            BodyFact(label: "Made of", value: "Hydrogen, helium", symbol: "atom"),
        ])

    static let earth = CelestialBody(
        id: "earth", name: "Earth", kind: "Rocky planet",
        tagline: "Home sweet home",
        story: "Earth is the only place we know with oceans of liquid water and living things. It leans a little to one side, and that lean gives us our seasons.",
        texture: "2k_earth_daymap", nightTexture: "2k_earth_nightmap", cloudTexture: "2k_earth_clouds",
        radius: 0.023, orbitRadius: 0.245, periodYears: 1.0, spinSeconds: 5, tiltDegrees: 23.44,
        atmosphere: SIMD3(0.28, 0.52, 1.0), tint: Color(red: 0.3, green: 0.62, blue: 1.0),
        facts: [
            BodyFact(label: "Width", value: "12,742 km", symbol: "ruler"),
            BodyFact(label: "From Sun", value: "150 million km", symbol: "sun.max"),
            BodyFact(label: "One day", value: "24 hours", symbol: "clock"),
            BodyFact(label: "One year", value: "365.25 days", symbol: "calendar"),
            BodyFact(label: "Moons", value: "1", symbol: "moon"),
            BodyFact(label: "Tilt", value: "23.4°", symbol: "angle"),
        ])

    static let moon = CelestialBody(
        id: "moon", name: "Moon", kind: "Moon of Earth",
        tagline: "Earth's companion",
        story: "The Moon circles Earth about once a month. It always shows us the same face, and its pull makes the ocean tides.",
        texture: "2k_moon", nightTexture: nil, cloudTexture: nil,
        radius: 0.0065, orbitRadius: 0.042, periodYears: 27.3 / 365.25, spinSeconds: 0, tiltDegrees: 6.7,
        atmosphere: .zero, tint: Color(white: 0.8),
        facts: [
            BodyFact(label: "Width", value: "3,474 km", symbol: "ruler"),
            BodyFact(label: "From Earth", value: "384,400 km", symbol: "globe.americas"),
            BodyFact(label: "One orbit", value: "27.3 days", symbol: "calendar"),
        ])

    static let planets: [CelestialBody] = [
        CelestialBody(
            id: "mercury", name: "Mercury", kind: "Rocky planet",
            tagline: "The speedy little one",
            story: "Mercury is the smallest planet and the closest to the Sun. It zips around the Sun in just 88 days, but one day there lasts a very long time.",
            texture: "2k_mercury", nightTexture: nil, cloudTexture: nil,
            radius: 0.011, orbitRadius: 0.135, periodYears: 0.241, spinSeconds: 40, tiltDegrees: 0.03,
            atmosphere: .zero, tint: Color(red: 0.72, green: 0.68, blue: 0.64),
            facts: [
                BodyFact(label: "Width", value: "4,879 km", symbol: "ruler"),
                BodyFact(label: "From Sun", value: "58 million km", symbol: "sun.max"),
                BodyFact(label: "One day", value: "59 Earth days", symbol: "clock"),
                BodyFact(label: "One year", value: "88 Earth days", symbol: "calendar"),
                BodyFact(label: "Moons", value: "0", symbol: "moon"),
            ]),
        CelestialBody(
            id: "venus", name: "Venus", kind: "Rocky planet",
            tagline: "The hottest planet",
            story: "Venus is wrapped in thick clouds that trap heat, making it hotter than an oven. It also spins backwards, so the Sun rises in the west there!",
            texture: "2k_venus_atmosphere", nightTexture: nil, cloudTexture: nil,
            radius: 0.021, orbitRadius: 0.19, periodYears: 0.615, spinSeconds: -60, tiltDegrees: 2.6,
            atmosphere: SIMD3(0.95, 0.75, 0.4), tint: Color(red: 0.95, green: 0.78, blue: 0.45),
            facts: [
                BodyFact(label: "Width", value: "12,104 km", symbol: "ruler"),
                BodyFact(label: "From Sun", value: "108 million km", symbol: "sun.max"),
                BodyFact(label: "One day", value: "243 Earth days", symbol: "clock"),
                BodyFact(label: "One year", value: "225 Earth days", symbol: "calendar"),
                BodyFact(label: "Surface", value: "465 °C", symbol: "thermometer.sun"),
            ]),
        earth,
        CelestialBody(
            id: "mars", name: "Mars", kind: "Rocky planet",
            tagline: "The red planet",
            story: "Mars is red because its soil is full of rusty iron. It has the tallest volcano in the solar system, and robots are exploring it right now.",
            texture: "2k_mars", nightTexture: nil, cloudTexture: nil,
            radius: 0.016, orbitRadius: 0.305, periodYears: 1.881, spinSeconds: 5.2, tiltDegrees: 25.2,
            atmosphere: SIMD3(0.5, 0.26, 0.14), tint: Color(red: 0.94, green: 0.42, blue: 0.26),
            facts: [
                BodyFact(label: "Width", value: "6,779 km", symbol: "ruler"),
                BodyFact(label: "From Sun", value: "228 million km", symbol: "sun.max"),
                BodyFact(label: "One day", value: "24.6 hours", symbol: "clock"),
                BodyFact(label: "One year", value: "687 Earth days", symbol: "calendar"),
                BodyFact(label: "Moons", value: "2", symbol: "moon"),
            ]),
        CelestialBody(
            id: "jupiter", name: "Jupiter", kind: "Gas giant",
            tagline: "King of the planets",
            story: "Jupiter is the biggest planet — all the others could fit inside it. Its Great Red Spot is a storm bigger than Earth that has raged for hundreds of years.",
            texture: "2k_jupiter", nightTexture: nil, cloudTexture: nil,
            radius: 0.05, orbitRadius: 0.42, periodYears: 11.86, spinSeconds: 2.4, tiltDegrees: 3.1,
            atmosphere: SIMD3(0.5, 0.4, 0.3), tint: Color(red: 0.9, green: 0.72, blue: 0.55),
            facts: [
                BodyFact(label: "Width", value: "139,820 km", symbol: "ruler"),
                BodyFact(label: "From Sun", value: "778 million km", symbol: "sun.max"),
                BodyFact(label: "One day", value: "10 hours", symbol: "clock"),
                BodyFact(label: "One year", value: "12 Earth years", symbol: "calendar"),
                BodyFact(label: "Moons", value: "95", symbol: "moon"),
            ]),
        CelestialBody(
            id: "saturn", name: "Saturn", kind: "Gas giant",
            tagline: "Lord of the rings",
            story: "Saturn's beautiful rings are made of billions of pieces of ice and rock. Saturn is so light for its size that it would float in a giant bathtub.",
            texture: "2k_saturn", nightTexture: nil, cloudTexture: nil,
            radius: 0.042, orbitRadius: 0.56, periodYears: 29.46, spinSeconds: 2.6, tiltDegrees: 26.7,
            atmosphere: SIMD3(0.5, 0.42, 0.28), tint: Color(red: 0.93, green: 0.82, blue: 0.58),
            facts: [
                BodyFact(label: "Width", value: "116,460 km", symbol: "ruler"),
                BodyFact(label: "From Sun", value: "1.4 billion km", symbol: "sun.max"),
                BodyFact(label: "One day", value: "10.7 hours", symbol: "clock"),
                BodyFact(label: "One year", value: "29 Earth years", symbol: "calendar"),
                BodyFact(label: "Moons", value: "146", symbol: "moon"),
            ]),
        CelestialBody(
            id: "uranus", name: "Uranus", kind: "Ice giant",
            tagline: "The sideways planet",
            story: "Uranus is tipped right over on its side, so it rolls around the Sun like a ball. It is icy cold and glows a soft blue-green.",
            texture: "2k_uranus", nightTexture: nil, cloudTexture: nil,
            radius: 0.03, orbitRadius: 0.685, periodYears: 84.01, spinSeconds: -4.2, tiltDegrees: 97.8,
            atmosphere: SIMD3(0.35, 0.7, 0.75), tint: Color(red: 0.55, green: 0.88, blue: 0.9),
            facts: [
                BodyFact(label: "Width", value: "50,724 km", symbol: "ruler"),
                BodyFact(label: "From Sun", value: "2.9 billion km", symbol: "sun.max"),
                BodyFact(label: "One day", value: "17 hours", symbol: "clock"),
                BodyFact(label: "One year", value: "84 Earth years", symbol: "calendar"),
                BodyFact(label: "Moons", value: "28", symbol: "moon"),
            ]),
        CelestialBody(
            id: "neptune", name: "Neptune", kind: "Ice giant",
            tagline: "The windy blue world",
            story: "Neptune is the farthest planet from the Sun. It is dark, cold and has the fastest winds in the solar system — faster than a jet plane.",
            texture: "2k_neptune", nightTexture: nil, cloudTexture: nil,
            radius: 0.029, orbitRadius: 0.79, periodYears: 164.8, spinSeconds: 3.9, tiltDegrees: 28.3,
            atmosphere: SIMD3(0.25, 0.42, 1.0), tint: Color(red: 0.32, green: 0.5, blue: 1.0),
            facts: [
                BodyFact(label: "Width", value: "49,244 km", symbol: "ruler"),
                BodyFact(label: "From Sun", value: "4.5 billion km", symbol: "sun.max"),
                BodyFact(label: "One day", value: "16 hours", symbol: "clock"),
                BodyFact(label: "One year", value: "165 Earth years", symbol: "calendar"),
                BodyFact(label: "Moons", value: "16", symbol: "moon"),
            ]),
    ]

    static let all: [CelestialBody] = [sun] + planets
}
