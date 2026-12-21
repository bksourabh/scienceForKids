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
    /// Seconds per spin in the model, with Earth's day as 5 seconds. Mercury and Venus turn so
    /// slowly that they are sped up. Negative spins backwards about the tilted axis; a tilt
    /// over 90° already turns the planet backwards, so Uranus is positive.
    let spinSeconds: Double
    let tiltDegrees: Float
    let atmosphere: SIMD3<Float>
    let tint: Color
    let facts: [BodyFact]
    /// Shorter name for buttons and scene labels.
    var shortName: String? = nil
    /// SF Symbol for the button of something that is not a globe.
    var symbol: String? = nil

    var buttonName: String { shortName ?? name }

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
            radius: 0.016, orbitRadius: 0.325, periodYears: 1.881, spinSeconds: 5.2, tiltDegrees: 25.2,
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
            radius: 0.05, orbitRadius: 0.455, periodYears: 11.86, spinSeconds: 2.1, tiltDegrees: 3.1,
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
            radius: 0.042, orbitRadius: 0.595, periodYears: 29.46, spinSeconds: 2.2, tiltDegrees: 26.7,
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
            radius: 0.03, orbitRadius: 0.72, periodYears: 84.01, spinSeconds: 3.6, tiltDegrees: 97.8,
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
            radius: 0.029, orbitRadius: 0.82, periodYears: 164.8, spinSeconds: 3.4, tiltDegrees: 28.3,
            atmosphere: SIMD3(0.25, 0.42, 1.0), tint: Color(red: 0.32, green: 0.5, blue: 1.0),
            facts: [
                BodyFact(label: "Width", value: "49,244 km", symbol: "ruler"),
                BodyFact(label: "From Sun", value: "4.5 billion km", symbol: "sun.max"),
                BodyFact(label: "One day", value: "16 hours", symbol: "clock"),
                BodyFact(label: "One year", value: "165 Earth years", symbol: "calendar"),
                BodyFact(label: "Moons", value: "16", symbol: "moon"),
            ]),
    ]

    /// Everything the explorer can visit, in the order its buttons appear.
    static let all: [CelestialBody] = [sun] + planets + objects
}

// MARK: - Beyond the planets

extension CelestialBody {
    /// Something to visit that is not a globe; `SpaceObjects.swift` builds its model.
    private static func object(id: String, name: String, shortName: String, symbol: String, kind: String,
                               tagline: String, story: String, tint: Color, facts: [BodyFact]) -> CelestialBody {
        CelestialBody(id: id, name: name, kind: kind, tagline: tagline, story: story,
                      texture: "", nightTexture: nil, cloudTexture: nil,
                      radius: 0, orbitRadius: 0, periodYears: 1, spinSeconds: 0, tiltDegrees: 0,
                      atmosphere: .zero, tint: tint, facts: facts, shortName: shortName, symbol: symbol)
    }

    static let objects: [CelestialBody] = [
        object(
            id: "asteroidBelt", name: "Asteroid Belt", shortName: "Asteroid Belt", symbol: "mountain.2.fill", kind: "Ring of space rocks",
            tagline: "Leftovers from long ago",
            story: "More than a million big rocks circle the Sun between Mars and Jupiter. They were left over when the planets were made. They look crowded here, but really they are so far apart that spacecraft fly straight through.",
            tint: Color(red: 0.86, green: 0.72, blue: 0.56),
            facts: [
                BodyFact(label: "Big rocks", value: "Over 1 million", symbol: "mountain.2"),
                BodyFact(label: "Biggest one", value: "Vesta, 530 km", symbol: "ruler"),
                BodyFact(label: "One trip", value: "3 to 6 years", symbol: "calendar"),
                BodyFact(label: "All together", value: "Less than Moon", symbol: "scalemass"),
            ]),
        object(
            id: "iss", name: "International Space Station", shortName: "Space Station", symbol: "house.fill", kind: "Space station",
            tagline: "A home in space",
            story: "Astronauts live and work here, floating from room to room. The station races around Earth every 90 minutes, so the crew can see 16 sunrises a day! On a clear night you can spot it as a bright moving dot.",
            tint: Color(red: 0.62, green: 0.8, blue: 1.0),
            facts: [
                BodyFact(label: "Above Earth", value: "About 400 km", symbol: "arrow.up"),
                BodyFact(label: "One lap", value: "90 minutes", symbol: "clock"),
                BodyFact(label: "Speed", value: "28,000 km/h", symbol: "speedometer"),
                BodyFact(label: "Width", value: "109 m", symbol: "ruler"),
                BodyFact(label: "Usual crew", value: "7 people", symbol: "person.2"),
                BodyFact(label: "Lived in since", value: "2000", symbol: "calendar"),
            ]),
        object(
            id: "webb", name: "James Webb Space Telescope", shortName: "Webb Telescope", symbol: "binoculars.fill", kind: "Space telescope",
            tagline: "Our golden eye in space",
            story: "Webb's giant golden mirror collects infrared light, which our eyes cannot see, from some of the first galaxies. It stays on the night side of Earth, behind a sunshield as big as a tennis court that keeps it icy cold.",
            tint: Color(red: 1.0, green: 0.78, blue: 0.3),
            facts: [
                BodyFact(label: "Mirror", value: "6.5 m, 18 parts", symbol: "ruler"),
                BodyFact(label: "From Earth", value: "1.5 million km", symbol: "globe.americas"),
                BodyFact(label: "Sunshield", value: "5 thin layers", symbol: "square.3.layers.3d"),
                BodyFact(label: "Mirror side", value: "−225 °C", symbol: "thermometer.snowflake"),
                BodyFact(label: "Launched", value: "December 2021", symbol: "calendar"),
            ]),
        object(
            id: "voyager", name: "Voyager 1", shortName: "Voyager 1", symbol: "antenna.radiowaves.left.and.right", kind: "Space probe",
            tagline: "The farthest traveller",
            story: "Voyager 1 is the farthest thing people have ever sent into space. It flew past Jupiter and Saturn, and now it travels among the stars with a golden record of sounds from Earth. Its twin, Voyager 2, is out there too.",
            tint: Color(red: 0.72, green: 0.78, blue: 0.95),
            facts: [
                BodyFact(label: "From Earth", value: "26 billion km", symbol: "globe.americas"),
                BodyFact(label: "Radio message", value: "Takes 1 day", symbol: "antenna.radiowaves.left.and.right"),
                BodyFact(label: "Speed", value: "17 km a second", symbol: "speedometer"),
                BodyFact(label: "Launched", value: "September 1977", symbol: "calendar"),
            ]),
    ]
}
