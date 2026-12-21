import SwiftUI

/// A science subject offered on the landing page. To add one: add a case, describe it here,
/// give its lessons a `topic` in `Lesson`, and add its questions to `Quiz`.
enum ScienceTopic: String, CaseIterable, Identifiable, Hashable {
    case solarSystem
    case universe
    case quantum

    var id: String { rawValue }

    var title: String {
        switch self {
        case .solarSystem: "Our Solar System"
        case .universe: "The Universe"
        case .quantum: "Quantum Physics"
        }
    }

    /// Short description for the landing page card.
    var summary: String {
        switch self {
        case .solarSystem: "Meet the Sun and planets, then find out why we have days, nights and seasons."
        case .universe: "Travel beyond the planets to stars, galaxies, nebulae, black holes and the Big Bang."
        case .quantum: "Shrink down to atoms, quarks and the Higgs boson, and meet the strange rules of the very small."
        }
    }

    /// Introduction at the top of the topic's own page.
    var introduction: String {
        switch self {
        case .solarSystem: "See the Sun and planets up close, then discover why we have days, nights, seasons and a magnetic field."
        case .universe: "From the first moment of time to the galaxy next door: explore the biggest things there are."
        case .quantum: "Everything is made of tiny particles that follow surprising rules. Zoom in to atoms and quarks, then see how they built the universe."
        }
    }

    var footnote: String {
        switch self {
        case .solarSystem: "Sizes and distances are squeezed so everything fits. Planet imagery: Solar System Scope, CC BY 4.0."
        case .universe: "These scenes are models built to show the ideas. Sizes, distances and times are squeezed so everything fits."
        case .quantum: "These scenes are models built to show the ideas. Real atoms and particles are far too small to see, and nothing here is to scale."
        }
    }

    var lessons: [Lesson] { Lesson.allCases.filter { $0.topic == self } }

    var hasExplorer: Bool { self == .solarSystem }

    var highlights: [(symbol: String, text: String)] {
        var items: [(String, String)] = hasExplorer ? [("arkit", "AR"), ("rotate.3d", "3D")] : [("arkit", "AR + 3D")]
        items += [("book.fill", "\(lessons.count) lessons"), ("checkmark.seal.fill", "Quiz")]
        return items
    }

    var quizTitle: String {
        switch self {
        case .solarSystem: "Space Quiz"
        case .universe: "Universe Quiz"
        case .quantum: "Quantum Quiz"
        }
    }

    /// Where the best quiz score for this topic is remembered.
    var bestScoreKey: String {
        switch self {
        case .solarSystem: "quizBestScore"
        case .universe: "quizBestScore.universe"
        case .quantum: "quizBestScore.quantum"
        }
    }

    var quizColors: [Color] {
        switch self {
        case .solarSystem: [Theme.mint, Theme.sky]
        case .universe: [Theme.rose, Theme.violet]
        case .quantum: [Theme.sky, Theme.violet]
        }
    }

    var glow: Color {
        switch self {
        case .solarSystem: Theme.ember
        case .universe: Theme.violet
        case .quantum: Theme.sky
        }
    }
}
