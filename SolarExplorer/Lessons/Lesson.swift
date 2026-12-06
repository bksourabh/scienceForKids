import SwiftUI

struct LessonStep: Hashable {
    let title: String
    let text: String
}

enum Lesson: String, CaseIterable, Identifiable, Hashable {
    case orbit
    case rotation
    case seasons

    var id: String { rawValue }

    var number: Int {
        switch self {
        case .orbit: 1
        case .rotation: 2
        case .seasons: 3
        }
    }

    var title: String {
        switch self {
        case .orbit: "Earth's Trip Around the Sun"
        case .rotation: "Spin, Sunrise and Sunset"
        case .seasons: "Seasons and Daylight"
        }
    }

    var shortTitle: String {
        switch self {
        case .orbit: "Trip Around the Sun"
        case .rotation: "Sunrise & Sunset"
        case .seasons: "Seasons & Daylight"
        }
    }

    var summary: String {
        switch self {
        case .orbit: "Why a year is a year, and how fast we are really moving."
        case .rotation: "How Earth's spin makes day, night, and a Sun that rises in the east."
        case .seasons: "Why summer days are long, winter days are short, and sunrise keeps shifting."
        }
    }

    var symbol: String {
        switch self {
        case .orbit: "globe.americas.fill"
        case .rotation: "sunrise.fill"
        case .seasons: "leaf.fill"
        }
    }

    var colors: [Color] {
        switch self {
        case .orbit: [Theme.sky, Color(red: 0.25, green: 0.4, blue: 0.95)]
        case .rotation: [Theme.gold, Theme.ember]
        case .seasons: [Theme.mint, Color(red: 0.15, green: 0.6, blue: 0.55)]
        }
    }

    var steps: [LessonStep] {
        switch self {
        case .orbit:
            [
                LessonStep(title: "Earth is on a journey",
                           text: "Our planet never stops moving. It travels around the Sun along a path called an orbit. Drag the scene to look from any side."),
                LessonStep(title: "One lap is one year",
                           text: "A full trip takes 365 days and about 6 hours. Those extra hours add up to one more day every four years — a leap day! Slide through the year below."),
                LessonStep(title: "Faster than any rocket",
                           text: "Earth races along at about 30 km every second. That is 107,000 km/h, and you are riding along right now without feeling a thing."),
                LessonStep(title: "Almost a circle",
                           text: "The orbit is a very slightly squashed circle. Earth is closest to the Sun in early January and farthest in early July — so distance is not what makes summer hot."),
                LessonStep(title: "The leaning planet",
                           text: "Earth's axis leans over by 23.4° and keeps pointing the same way all year, towards the North Star. Remember this lean: it is the secret behind the seasons."),
            ]
        case .rotation:
            [
                LessonStep(title: "Earth spins like a top",
                           text: "Earth turns around an invisible line called its axis, which runs from the North Pole to the South Pole. One full turn takes 24 hours: one day."),
                LessonStep(title: "Day side, night side",
                           text: "The Sun can only light half of Earth at a time. Where it shines it is day; the other half is in Earth's own shadow, and that is night. Watch the pin ride through both."),
                LessonStep(title: "Which way does it turn?",
                           text: "Seen from above the North Pole, Earth turns anticlockwise — towards the east. At the equator the ground moves at about 1,670 km/h!"),
                LessonStep(title: "Sunrise in the east",
                           text: "Because the ground carries you eastwards, you turn to face the Sun from that side first. So the Sun appears over the eastern horizon. Watch the sky view below."),
                LessonStep(title: "Sunset in the west",
                           text: "You keep turning. The Sun climbs highest at noon, then sinks towards the west as you turn away from it. The Sun did not move across the sky — you did!"),
            ]
        case .seasons:
            [
                LessonStep(title: "The lean changes everything",
                           text: "Earth's lean always points the same way. So for part of the year the north half leans towards the Sun, and half a year later it leans away."),
                LessonStep(title: "June: long summer days",
                           text: "In June the north leans into the sunlight. Your town spends more of each spin in the light, so the Sun rises early, sets late and climbs high. That is summer."),
                LessonStep(title: "December: short winter days",
                           text: "Six months later the north leans away. The pink circle shows your town's path — most of it is now in the dark. Late sunrise, early sunset: winter."),
                LessonStep(title: "Equal day and night",
                           text: "In March and September neither half leans towards the Sun. Day and night are both about 12 hours long everywhere on Earth. These days are called equinoxes."),
                LessonStep(title: "It depends where you live",
                           text: "Near the equator, daylight hardly changes. Far north the Sun may not set at all in summer! South of the equator the seasons are flipped. Try the cities below."),
            ]
        }
    }
}
