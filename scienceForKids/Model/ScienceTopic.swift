import SwiftUI

/// A science subject offered on the landing page. To add one: add a case, describe it here,
/// give its lessons a `topic` in `Lesson`, and add its questions to `Quiz`.
/// Spiritual Science is different: it has no lessons or quiz, only the guided meditation.
enum ScienceTopic: String, CaseIterable, Identifiable, Hashable {
    case solarSystem
    case universe
    case quantum
    case spiritual

    var id: String { rawValue }

    var title: String {
        switch self {
        case .solarSystem: "Our Solar System"
        case .universe: "The Universe"
        case .quantum: "Quantum Physics"
        case .spiritual: "Spiritual Science"
        }
    }

    /// Short description for the landing page card.
    var summary: String {
        switch self {
        case .solarSystem: "Meet the Sun and planets, then find out why we have days, nights and seasons."
        case .universe: "Travel beyond the planets to stars, galaxies, nebulae, black holes and the Big Bang."
        case .quantum: "Shrink down to atoms, quarks and the Higgs boson, and meet the strange rules of the very small."
        case .spiritual: "Sit still, find the tiny light within, and fly beyond the stars to a world of peace and love."
        }
    }

    /// Introduction at the top of the topic's own page.
    var introduction: String {
        switch self {
        case .solarSystem: "See the Sun and planets up close, then discover why we have days, nights, seasons and a magnetic field."
        case .universe: "From the first moment of time to the galaxy next door: explore the biggest things there are."
        case .quantum: "Everything is made of tiny particles that follow surprising rules. Zoom in to atoms and quarks, then see how they built the universe."
        case .spiritual: "Science looks outwards, at the world. Meditation looks inwards, at the one who is looking. Sit still and take a journey of light, far beyond the stars and home again."
        }
    }

    var footnote: String {
        switch self {
        case .solarSystem: "Sizes and distances are squeezed so everything fits. Planet imagery: Solar System Scope, CC BY 4.0."
        case .universe: "These scenes are models built to show the ideas. Sizes, distances and times are squeezed so everything fits."
        case .quantum: "These scenes are models built to show the ideas. Real atoms and particles are far too small to see, and nothing here is to scale."
        case .spiritual: "A guided meditation inspired by Raja Yoga. The journey is a picture to hold in your mind, a way to feel calm and loved. It is not a map of outer space."
        }
    }

    var lessons: [Lesson] { Lesson.allCases.filter { $0.topic == self } }

    var hasExplorer: Bool { self == .solarSystem }

    /// This topic offers the guided meditation (`Meditation`) in place of lessons and a quiz.
    var isMeditation: Bool { self == .spiritual }

    var hasQuiz: Bool { !isMeditation }

    var highlights: [(symbol: String, text: String)] {
        if isMeditation {
            return [("sparkles", "Guided meditation"), ("timer", Meditation.minutes), ("speaker.wave.2.fill", "Voice guide")]
        }
        var items: [(String, String)] = hasExplorer ? [("arkit", "AR"), ("rotate.3d", "3D")] : [("arkit", "AR + 3D")]
        items += [("book.fill", "\(lessons.count) lessons"), ("checkmark.seal.fill", "Quiz")]
        return items
    }

    var quizTitle: String {
        switch self {
        case .solarSystem: "Space Quiz"
        case .universe: "Universe Quiz"
        case .quantum: "Quantum Quiz"
        case .spiritual: ""
        }
    }

    /// Where the best quiz score for this topic is remembered.
    var bestScoreKey: String {
        switch self {
        case .solarSystem: "quizBestScore"
        case .universe: "quizBestScore.universe"
        case .quantum: "quizBestScore.quantum"
        case .spiritual: "quizBestScore.spiritual"
        }
    }

    var quizColors: [Color] {
        switch self {
        case .solarSystem: [Theme.mint, Theme.sky]
        case .universe: [Theme.rose, Theme.violet]
        case .quantum: [Theme.sky, Theme.violet]
        case .spiritual: [Theme.gold, Theme.ember]
        }
    }

    var glow: Color {
        switch self {
        case .solarSystem: Theme.ember
        case .universe: Theme.violet
        case .quantum: Theme.sky
        case .spiritual: Color(red: 1, green: 0.71, blue: 0.37)
        }
    }
}
