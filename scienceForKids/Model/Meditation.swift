import Foundation

/// The guided meditation of the Spiritual Science topic: what the voice says, and when.
/// The same words and times are in docs/js/data/meditation.js, so edit both together.
///
/// The meditation is one film made of chapters. `length` is how long a chapter lasts in seconds and
/// each line's `at` is when the voice starts it, counted from the start of its chapter. After
/// changing any words or times, record them (tools/narration/generate.py), run
/// `node tools/narration/collect.mjs --check` to compare with the website, and
/// `generate.py --timing` to make sure no line runs into the next.
enum Meditation {
    struct Line: Hashable {
        let at: Double
        let text: String
    }

    struct Chapter: Identifiable, Hashable {
        let id: String
        let title: String
        let length: Double
        let summary: String
        let lines: [Line]
        /// Filled in by `chapters`: the place in the list, and the second of the film at which the chapter starts.
        var index = 0
        var start = 0.0
    }

    static let title = "Guided Meditation"
    static let summary = "A journey of light, from your room to the home of souls"

    private static let script: [Chapter] = [
        Chapter(id: "sit", title: "Sitting still", length: 36,
                summary: "Sit comfortably and let your body become still.",
                lines: [
                    Line(at: 2, text: "Welcome. Sit comfortably, and let your body become still."),
                    Line(at: 10.5, text: "Watch the picture, and let each thought become your own."),
                    Line(at: 19, text: "I sit quietly. My breath is slow and gentle."),
                    Line(at: 27, text: "My hands are resting. My face is soft. I am calm."),
                ]),
        Chapter(id: "light", title: "The light within", length: 31,
                summary: "Find the tiny point of light at the centre of the forehead.",
                lines: [
                    Line(at: 1.5, text: "I turn my attention to the centre of my forehead."),
                    Line(at: 10, text: "Here, deep inside, shines a tiny point of light."),
                    Line(at: 19.5, text: "It is small like a star, and full of power."),
                ]),
        Chapter(id: "soul", title: "I am a soul", length: 50,
                summary: "I am not this body. I am the light inside.",
                lines: [
                    Line(at: 2, text: "I am not this body. I am a soul."),
                    Line(at: 11, text: "My body is like clothes that I wear. I am the tiny light inside."),
                    Line(at: 22.5, text: "I see with these eyes, and hear with these ears. But I am the light that shines within."),
                    Line(at: 37, text: "I am a peaceful soul. I am a loving soul."),
                ]),
        Chapter(id: "wish", title: "A wish to fly home", length: 30,
                summary: "A wish to meet the Supreme Soul, the ocean of peace and love.",
                lines: [
                    Line(at: 2, text: "Now a thought rises in me."),
                    Line(at: 8.5, text: "I would like to fly home, and meet God, the Supreme Soul: the ocean of peace, the ocean of love."),
                ]),
        Chapter(id: "leave", title: "Leaving the body", length: 33,
                summary: "Float up, out of the body and through the roof.",
                lines: [
                    Line(at: 1.5, text: "Light as a thought, I float up, out of my body."),
                    Line(at: 11.5, text: "I rise through the roof, into the quiet night sky."),
                    Line(at: 22.5, text: "My home grows small below me."),
                ]),
        Chapter(id: "earth", title: "Leaving the Earth", length: 25,
                summary: "Rise above the clouds and see the whole Earth.",
                lines: [
                    Line(at: 0.5, text: "Higher and higher I fly, through the clouds and out into space."),
                    Line(at: 11.5, text: "The whole Earth is a beautiful blue ball beneath me."),
                ]),
        Chapter(id: "planets", title: "Past the planets", length: 31,
                summary: "Fly past the Moon, the planets and the Sun.",
                lines: [
                    Line(at: 2, text: "I fly past the Moon, past the Sun, past every planet."),
                    Line(at: 15, text: "The whole solar system becomes a tiny speck of light."),
                ]),
        Chapter(id: "stars", title: "Past the stars", length: 42,
                summary: "Leave the Milky Way and all the galaxies behind.",
                lines: [
                    Line(at: 2, text: "I fly on, past the stars of our galaxy, the Milky Way."),
                    Line(at: 14, text: "Past galaxy after galaxy, more than anyone could count."),
                    Line(at: 28, text: "I travel beyond everything that eyes can see."),
                ]),
        Chapter(id: "angels", title: "The world of white light", length: 40,
                summary: "Pass through a world of white light, where angels live.",
                lines: [
                    Line(at: 3, text: "Now I enter a world of soft white light."),
                    Line(at: 11, text: "Here live the angels and holy spirits: gentle guardians made of light."),
                    Line(at: 22, text: "They smile at me, and bless me as I pass."),
                    Line(at: 30.5, text: "It is silent and beautiful. And still I travel on."),
                ]),
        Chapter(id: "home", title: "The home of souls", length: 44,
                summary: "Arrive in Paramdham, the golden red home of all souls.",
                lines: [
                    Line(at: 4, text: "At last I come to a world of warm, golden red light."),
                    Line(at: 13, text: "This is Paramdham, the home of all souls."),
                    Line(at: 22, text: "All around me, souls shine like tiny stars, silent and still."),
                    Line(at: 33, text: "I am home. Here there is perfect peace."),
                ]),
        Chapter(id: "supreme", title: "With the Supreme Soul", length: 154,
                summary: "Rest in the light of the Supreme Soul, and ask for wisdom, courage and guidance.",
                lines: [
                    Line(at: 2, text: "Before me shines the brightest light of all."),
                    Line(at: 10, text: "This is God, the Supreme Soul: the ocean of peace, the ocean of love."),
                    Line(at: 23, text: "I look at this light, and peace pours into me."),
                    Line(at: 44, text: "Love fills me, warm and bright, like sunshine."),
                    Line(at: 66, text: "Quietly, I ask: sweet Supreme Soul, give me a clear and wise mind."),
                    Line(at: 82, text: "Give me courage to do what is right."),
                    Line(at: 96, text: "Guide me, and stay with me always."),
                    Line(at: 122, text: "I am full of peace. I am full of love. I am full of strength."),
                ]),
        Chapter(id: "return", title: "The journey back", length: 58,
                summary: "Carry the peace back, all the way home.",
                lines: [
                    Line(at: 1.5, text: "Now it is time to return. I take this peace and love with me."),
                    Line(at: 13, text: "I fly back through the world of white light, past the angels."),
                    Line(at: 24, text: "Past the galaxies, the stars and the Sun, to the blue Earth."),
                    Line(at: 36, text: "Down through the clouds, down to my home, and gently back into my body."),
                ]),
        Chapter(id: "awake", title: "Opening my eyes", length: 40,
                summary: "Open your eyes, calm and full of love.",
                lines: [
                    Line(at: 2, text: "I am a peaceful soul, sitting here in my body."),
                    Line(at: 10.5, text: "I take a slow, deep breath, and gently open my eyes."),
                    Line(at: 21, text: "I will share this peace and love with everyone I meet."),
                    Line(at: 31, text: "Om shanti."),
                ]),
    ]

    static let chapters: [Chapter] = {
        var start = 0.0
        return script.enumerated().map { index, chapter in
            var placed = chapter
            placed.index = index
            placed.start = start
            start += chapter.length
            return placed
        }
    }()

    /// The length of the whole film in seconds.
    static let total = chapters.reduce(0) { $0 + $1.length }

    /// About how long it takes, for the topic page.
    static let minutes = "\(Int((total / 60).rounded())) minutes"

    static func chapter(id: String?) -> Chapter? {
        chapters.first { $0.id == id }
    }

    /// The chapter playing at a second of the film.
    static func chapter(at time: Double) -> Chapter {
        chapters.last { $0.start <= time } ?? chapters[0]
    }

    /// How long a line stays on the screen: long enough to read it slowly.
    static func captionLength(_ text: String) -> Double {
        2.5 + Double(text.count) * 0.085
    }

    /// The line on the screen at a second of the film, if any, and the second it started.
    static func line(at time: Double) -> (chapter: Chapter, index: Int, line: Line, start: Double)? {
        let chapter = chapter(at: time)
        for (index, line) in chapter.lines.enumerated().reversed() {
            let start = chapter.start + line.at
            guard time >= start else { continue }
            return time < start + captionLength(line.text) ? (chapter, index, line, start) : nil
        }
        return nil
    }
}
