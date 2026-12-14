import Foundation

/// Small, self-contained Sun/Earth geometry used by the lessons.
/// Times are "sun-clock" hours: 12:00 is the moment the Sun is highest.
enum Astronomy {
    static let obliquityDegrees = 23.44
    static let daysPerYear = 365.25
    static let juneSolsticeDay = 172.0
    static let orbitCircumferenceKm = 940_000_000.0
    static let orbitalSpeedKmPerSecond = 29.78

    /// Sun's declination in radians for a day of the year (1...365).
    static func declination(dayOfYear: Double) -> Double {
        let g = 2 * Double.pi / 365 * (dayOfYear - 1)
        return 0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g)
            - 0.006758 * cos(2 * g) + 0.000907 * sin(2 * g)
            - 0.002697 * cos(3 * g) + 0.00148 * sin(3 * g)
    }

    /// Distance from the Sun in millions of km (closest in early January).
    static func sunDistanceMillionKm(dayOfYear: Double) -> Double {
        let meanAnomaly = 2 * Double.pi * (dayOfYear - 3) / daysPerYear
        return 149.6 * (1 - 0.0167 * cos(meanAnomaly))
    }

    enum DayKind { case normal, midnightSun, polarNight }

    struct SunTimes {
        var kind: DayKind
        var sunrise: Double   // hours
        var sunset: Double    // hours
        var daylight: Double  // hours
    }

    static func sunTimes(latitude: Double, dayOfYear: Double) -> SunTimes {
        let phi = latitude * .pi / 180
        let delta = declination(dayOfYear: dayOfYear)
        // -0.833° accounts for the Sun's size and bending of light by the air.
        let cosH = (cos(90.833 * .pi / 180) - sin(phi) * sin(delta)) / (cos(phi) * cos(delta))
        if cosH <= -1 { return SunTimes(kind: .midnightSun, sunrise: 0, sunset: 24, daylight: 24) }
        if cosH >= 1 { return SunTimes(kind: .polarNight, sunrise: 12, sunset: 12, daylight: 0) }
        let halfDay = acos(cosH) * 12 / .pi
        return SunTimes(kind: .normal, sunrise: 12 - halfDay, sunset: 12 + halfDay, daylight: 2 * halfDay)
    }

    /// Sun's place in the sky. `hourAngle` is 0 at noon, negative in the morning (radians).
    /// Azimuth is measured clockwise from north (east = 90°).
    static func sunPosition(latitude: Double, declination: Double, hourAngle: Double) -> (altitude: Double, azimuth: Double) {
        let phi = latitude * .pi / 180
        let sinAlt = sin(phi) * sin(declination) + cos(phi) * cos(declination) * cos(hourAngle)
        let east = -cos(declination) * sin(hourAngle)
        let north = sin(declination) * cos(phi) - cos(declination) * sin(phi) * cos(hourAngle)
        var az = atan2(east, north)
        if az < 0 { az += 2 * .pi }
        return (asin(max(-1, min(1, sinAlt))), az)
    }

    // MARK: Formatting

    private static let monthLengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    static let monthNames = ["January", "February", "March", "April", "May", "June",
                             "July", "August", "September", "October", "November", "December"]
    static let monthShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    static func monthAndDay(dayOfYear: Double) -> (month: Int, day: Int) {
        var d = Int(dayOfYear.rounded(.down))
        d = ((d - 1) % 365 + 365) % 365 + 1
        for (i, len) in monthLengths.enumerated() {
            if d <= len { return (i, d) }
            d -= len
        }
        return (11, 31)
    }

    /// Day of the year on which a month (0-based) starts.
    static func firstDay(ofMonth month: Int) -> Double {
        Double(monthLengths.prefix(month).reduce(0, +) + 1)
    }

    static func dateString(dayOfYear: Double) -> String {
        let (m, d) = monthAndDay(dayOfYear: dayOfYear)
        return "\(monthNames[m]) \(d)"
    }

    static func clockString(hours: Double) -> String {
        var total = Int((hours * 60).rounded())
        total = ((total % 1440) + 1440) % 1440
        let h = total / 60, m = total % 60
        let h12 = h % 12 == 0 ? 12 : h % 12
        return String(format: "%d:%02d %@", h12, m, h < 12 ? "AM" : "PM")
    }

    static func durationString(hours: Double) -> String {
        let total = Int((hours * 60).rounded())
        return "\(total / 60)h \(String(format: "%02d", total % 60))m"
    }

    static func seasonName(dayOfYear: Double, northern: Bool) -> String {
        let d = dayOfYear
        let index: Int
        if d >= 80 && d < 172 { index = 0 } else if d >= 172 && d < 266 { index = 1 } else if d >= 266 && d < 355 { index = 2 } else { index = 3 }
        let north = ["Spring", "Summer", "Autumn", "Winter"]
        let south = ["Autumn", "Winter", "Spring", "Summer"]
        return northern ? north[index] : south[index]
    }
}

struct City: Identifiable, Hashable {
    let name: String
    let latitude: Double
    let longitude: Double
    var id: String { name }

    var latitudeLabel: String {
        String(format: "%.0f°%@", abs(latitude), latitude >= 0 ? "N" : "S")
    }

    static let all: [City] = [
        City(name: "Singapore", latitude: 1.35, longitude: 103.8),
        City(name: "New Delhi", latitude: 28.6, longitude: 77.2),
        City(name: "New York", latitude: 40.7, longitude: -74.0),
        City(name: "London", latitude: 51.5, longitude: -0.1),
        City(name: "Tromsø", latitude: 69.65, longitude: 18.96),
        City(name: "Sydney", latitude: -33.87, longitude: 151.2),
        City(name: "Melbourne", latitude: -37.81, longitude: 144.96),
    ]
}
