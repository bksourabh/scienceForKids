import Foundation

struct QuizQuestion: Identifiable, Hashable {
    /// The lesson that teaches the answer; nil for general questions about the topic.
    let lesson: Lesson?
    let prompt: String
    let options: [String]
    let correctIndex: Int
    let explanation: String

    var id: String { prompt }
}

enum Quiz {
    static let roundLength = 8

    /// A fresh round for a topic: questions drawn evenly from each of its lessons, with the answers shuffled.
    static func makeRound(for topic: ScienceTopic) -> [QuizQuestion] {
        var groups = Dictionary(grouping: bank.filter { $0.topic == topic }, by: \.lesson).values.map { $0.shuffled() }.shuffled()
        var picked: [Entry] = []
        while picked.count < roundLength, groups.contains(where: { !$0.isEmpty }) {
            for i in groups.indices where picked.count < roundLength && !groups[i].isEmpty {
                picked.append(groups[i].removeLast())
            }
        }
        return picked.shuffled().map { entry in
            let options = ([entry.answer] + entry.wrong).shuffled()
            return QuizQuestion(lesson: entry.lesson, prompt: entry.prompt, options: options,
                                correctIndex: options.firstIndex(of: entry.answer) ?? 0, explanation: entry.why)
        }
    }

    private struct Entry {
        let lesson: Lesson?
        let prompt: String
        let answer: String
        let wrong: [String]
        let why: String

        /// General questions (no lesson) belong to the solar system.
        var topic: ScienceTopic { lesson?.topic ?? .solarSystem }
    }

    private static let bank: [Entry] = [
        // Lesson 1 — Earth's trip around the Sun
        Entry(lesson: .orbit, prompt: "How long does Earth take to travel once around the Sun?",
              answer: "About 365 days", wrong: ["24 hours", "About 30 days", "10 years"],
              why: "One lap around the Sun is one year: 365 days and about 6 hours."),
        Entry(lesson: .orbit, prompt: "Why do we add a leap day every four years?",
              answer: "A trip around the Sun takes about 6 hours more than 365 days",
              wrong: ["The Moon slows Earth down", "Earth stops for a day", "February is too short"],
              why: "Those extra 6 hours add up to one whole day every four years."),
        Entry(lesson: .orbit, prompt: "How fast does Earth move along its orbit?",
              answer: "About 30 km every second", wrong: ["About 30 km every hour", "As fast as a car", "It does not move"],
              why: "Earth races along at about 107,000 km/h, and we never feel it."),
        Entry(lesson: .orbit, prompt: "When is Earth closest to the Sun?",
              answer: "Early January", wrong: ["Early July", "In March", "It is always the same distance"],
              why: "Earth is closest in early January, so distance is not what makes summer hot."),
        Entry(lesson: .orbit, prompt: "What is the path Earth follows around the Sun called?",
              answer: "An orbit", wrong: ["An axis", "An equator", "A horizon"],
              why: "An orbit is the path one object follows around another in space."),

        // Lesson 2 — Spin, sunrise and sunset
        Entry(lesson: .rotation, prompt: "How long does Earth take to spin around once?",
              answer: "24 hours", wrong: ["12 hours", "One week", "365 days"],
              why: "One full turn on its axis takes 24 hours: one day."),
        Entry(lesson: .rotation, prompt: "Why do we have day and night?",
              answer: "Earth spins, so each place turns towards the Sun and then away",
              wrong: ["The Sun travels around Earth", "The Sun switches off at night", "The Moon blocks the Sun every night"],
              why: "The Sun lights only half of Earth at a time, and the spin carries us through both halves."),
        Entry(lesson: .rotation, prompt: "Where does the Sun appear in the morning?",
              answer: "In the east", wrong: ["In the west", "In the north", "Straight overhead"],
              why: "Earth turns towards the east, so we meet the sunlight from that side first."),
        Entry(lesson: .rotation, prompt: "Seen from above the North Pole, which way does Earth turn?",
              answer: "Anticlockwise, towards the east", wrong: ["Clockwise, towards the west", "It flips back and forth", "It does not turn"],
              why: "Earth spins anticlockwise when you look down on the North Pole."),
        Entry(lesson: .rotation, prompt: "The Sun seems to cross the sky each day. What is really moving?",
              answer: "We are, as Earth spins", wrong: ["The Sun, around Earth", "The clouds", "The sky itself"],
              why: "The Sun stays put. The ground carries you around, so the Sun appears to move."),

        // Lesson 3 — Seasons and daylight
        Entry(lesson: .seasons, prompt: "What causes the seasons?",
              answer: "The lean of Earth's axis", wrong: ["Earth's distance from the Sun", "The Moon", "Earth speeding up and slowing down"],
              why: "Earth's axis leans by 23.4°, so each half takes a turn leaning towards the Sun."),
        Entry(lesson: .seasons, prompt: "In June, which half of Earth leans towards the Sun?",
              answer: "The northern half", wrong: ["The southern half", "Both halves", "Neither half"],
              why: "The north leans into the sunlight in June, which gives it long summer days."),
        Entry(lesson: .seasons, prompt: "When it is summer in London, what season is it in Melbourne?",
              answer: "Winter", wrong: ["Summer", "Spring", "Autumn"],
              why: "South of the equator the seasons are flipped."),
        Entry(lesson: .seasons, prompt: "What is special about an equinox?",
              answer: "Day and night are about the same length everywhere",
              wrong: ["It is the longest day of the year", "The Sun does not rise", "Earth is closest to the Sun"],
              why: "In March and September neither half leans towards the Sun, so day and night are both about 12 hours."),
        Entry(lesson: .seasons, prompt: "Where does the length of the day change the least through the year?",
              answer: "Near the equator", wrong: ["Near the North Pole", "Near the South Pole", "In London"],
              why: "Near the equator, days stay close to 12 hours long all year."),

        // Lesson 4 — Earth's magnetic field
        Entry(lesson: .magnet, prompt: "What makes Earth's magnetic field?",
              answer: "Liquid iron swirling deep inside Earth",
              wrong: ["The Moon pulling on the oceans", "Wind blowing around the planet", "Magnets buried at the North Pole"],
              why: "Moving liquid iron around Earth's core makes the field."),
        Entry(lesson: .magnet, prompt: "Why does a compass needle point north?",
              answer: "It is a tiny magnet that lines up with Earth's magnetic field",
              wrong: ["It is pulled by the North Star", "It follows the Sun", "It always points uphill"],
              why: "The needle is a small magnet, so it swings round to follow the field lines."),
        Entry(lesson: .magnet, prompt: "What is the solar wind?",
              answer: "A stream of tiny, fast particles from the Sun",
              wrong: ["Air blowing from the Sun to Earth", "Hot wind in the desert", "Light from the Moon"],
              why: "The Sun blows out a steady stream of tiny particles in every direction."),
        Entry(lesson: .magnet, prompt: "What does Earth's magnetic field do to the solar wind?",
              answer: "Pushes most of it around the planet, like a shield",
              wrong: ["Pulls all of it down to the ground", "Turns it into rain", "Nothing at all"],
              why: "The field steers most of the particles around Earth and keeps our air safe."),
        Entry(lesson: .magnet, prompt: "Where are you most likely to see an aurora?",
              answer: "Near the North and South Poles", wrong: ["At the equator", "Only over the oceans", "Anywhere at midday"],
              why: "Particles slip in near the magnetic poles and make the air glow there."),

        // The planets
        Entry(lesson: nil, prompt: "Which is the largest planet in our solar system?",
              answer: "Jupiter", wrong: ["Saturn", "Earth", "Neptune"],
              why: "Jupiter is so big that more than 1,000 Earths could fit inside it."),
        Entry(lesson: nil, prompt: "Which planet is closest to the Sun?",
              answer: "Mercury", wrong: ["Venus", "Mars", "Earth"],
              why: "Mercury is the closest planet and also the smallest."),
        Entry(lesson: nil, prompt: "Which planet is famous for its bright rings?",
              answer: "Saturn", wrong: ["Mars", "Mercury", "Venus"],
              why: "Saturn's rings are made of countless pieces of ice and rock."),
        Entry(lesson: nil, prompt: "What is the Sun?",
              answer: "A star", wrong: ["A planet", "A moon", "A comet"],
              why: "The Sun is a star: a giant ball of glowing gas, and the closest star to us."),

        // The Universe — the Big Bang
        Entry(lesson: .bigBang, prompt: "About how old is the universe?",
              answer: "13.8 billion years", wrong: ["4.6 billion years", "One million years", "2,000 years"],
              why: "The universe began about 13.8 billion years ago. The Sun and Earth are much younger."),
        Entry(lesson: .bigBang, prompt: "What was the universe like at the very start?",
              answer: "Tiny and unbelievably hot", wrong: ["Huge and freezing cold", "Full of planets", "Exactly like today"],
              why: "Everything was squeezed into a speck smaller than a grain of sand, and it was incredibly hot."),
        Entry(lesson: .bigBang, prompt: "What really happened in the Big Bang?",
              answer: "Space itself stretched, everywhere at once",
              wrong: ["A bomb went off in empty space", "Two planets crashed together", "A giant star burned out"],
              why: "It was not a blast into empty space. Space itself grew, like a balloon being blown up."),
        Entry(lesson: .bigBang, prompt: "Which of these formed first?",
              answer: "The first atoms", wrong: ["The first stars", "The Sun", "Earth"],
              why: "Atoms formed after about 380,000 years. The first stars came much later, and the Sun later still."),
        Entry(lesson: .bigBang, prompt: "What is happening to the universe today?",
              answer: "It is still getting bigger", wrong: ["It is shrinking", "It has stopped changing", "It is spinning like a top"],
              why: "Galaxies are still moving apart, so the universe keeps growing."),

        // The Universe — galaxies
        Entry(lesson: .galaxies, prompt: "What is a galaxy?",
              answer: "A giant family of stars, gas and dust held together by gravity",
              wrong: ["A very big planet", "A cloud in Earth's sky", "A group of moons"],
              why: "A galaxy can hold hundreds of billions of stars, all held together by gravity."),
        Entry(lesson: .galaxies, prompt: "What is a light-year?",
              answer: "The distance light travels in one year",
              wrong: ["The time Earth takes to go around the Sun", "A year with extra daylight", "How long a star lives"],
              why: "A light-year is a distance: about 9.5 trillion km."),
        Entry(lesson: .galaxies, prompt: "Which type of galaxy has curling arms?",
              answer: "A spiral galaxy", wrong: ["An elliptical galaxy", "An irregular galaxy", "No galaxy has arms"],
              why: "Spiral galaxies look like pinwheels, with arms curling out from the centre."),
        Entry(lesson: .galaxies, prompt: "What shape is an elliptical galaxy?",
              answer: "A smooth ball or oval", wrong: ["A pinwheel", "A flat ring", "A square"],
              why: "Elliptical galaxies are smooth ovals with no arms."),
        Entry(lesson: .galaxies, prompt: "About how many galaxies are there in the universe?",
              answer: "Hundreds of billions, maybe more", wrong: ["Just one", "About one hundred", "A few thousand"],
              why: "Wherever telescopes look, they find more galaxies."),

        // The Universe — the Milky Way
        Entry(lesson: .milkyWay, prompt: "What is the name of our galaxy?",
              answer: "The Milky Way", wrong: ["Andromeda", "Triangulum", "The Solar System"],
              why: "We live in the Milky Way. The solar system is just a tiny part of it."),
        Entry(lesson: .milkyWay, prompt: "Where is the Sun in the Milky Way?",
              answer: "A little over halfway out from the centre", wrong: ["Right in the middle", "On the very edge", "Outside the galaxy"],
              why: "The Sun is about 26,000 light-years from the centre, in the Orion Arm."),
        Entry(lesson: .milkyWay, prompt: "How long does the Sun take to go once around the galaxy?",
              answer: "About 230 million years", wrong: ["One year", "About 1,000 years", "24 hours"],
              why: "Even at 220 km every second, one lap takes around 230 million years."),
        Entry(lesson: .milkyWay, prompt: "Why does the Milky Way look like a pale band across the night sky?",
              answer: "We see its flat disc from the inside",
              wrong: ["It is a long, thin cloud above Earth", "It is the trail of a comet", "The Moon lights it up"],
              why: "We live inside the disc, so its stars line up into a band around us."),
        Entry(lesson: .milkyWay, prompt: "What sits at the very centre of the Milky Way?",
              answer: "A giant black hole", wrong: ["The Sun", "Earth", "Nothing at all"],
              why: "It is called Sagittarius A* and has the mass of about 4 million Suns."),

        // The Universe — Andromeda and our neighbours
        Entry(lesson: .andromeda, prompt: "What is Andromeda?",
              answer: "The nearest big galaxy to ours", wrong: ["A planet", "A star near the Sun", "A black hole"],
              why: "Andromeda is a huge spiral galaxy about 2.5 million light-years away."),
        Entry(lesson: .andromeda, prompt: "How far away is the Andromeda galaxy?",
              answer: "About 2.5 million light-years", wrong: ["About 8 light-minutes", "About 4 light-years", "About 100 light-years"],
              why: "Its light takes 2.5 million years to reach us."),
        Entry(lesson: .andromeda, prompt: "What is the Local Group?",
              answer: "Our family of more than 50 nearby galaxies",
              wrong: ["The planets nearest Earth", "The stars in Orion", "A team of astronomers"],
              why: "The Milky Way, Andromeda and Triangulum are its biggest members."),
        Entry(lesson: .andromeda, prompt: "Which way is Andromeda moving?",
              answer: "Towards the Milky Way", wrong: ["Away from the Milky Way", "It is not moving", "In a circle around the Sun"],
              why: "The two galaxies are closing in at about 110 km every second."),
        Entry(lesson: .andromeda, prompt: "If two galaxies meet, what happens to most of their stars?",
              answer: "They pass by without hitting, because stars are so far apart",
              wrong: ["They all smash into each other", "They all explode", "They turn into planets"],
              why: "Galaxies are mostly empty space, so they blend together rather than crash."),

        // The Universe — nebulae
        Entry(lesson: .nebula, prompt: "What is a nebula?",
              answer: "A giant cloud of gas and dust in space", wrong: ["A kind of planet", "A very fast comet", "A hole in space"],
              why: "The word nebula means cloud. Some are light-years across."),
        Entry(lesson: .nebula, prompt: "What can happen inside a nebula?",
              answer: "New stars are born", wrong: ["It rains water", "Planets shrink", "Light stops moving"],
              why: "Gravity pulls gas into clumps that heat up and become new stars."),
        Entry(lesson: .nebula, prompt: "What does a star like our Sun leave behind at the end of its life?",
              answer: "A planetary nebula", wrong: ["A new galaxy", "A black hole", "A comet"],
              why: "It gently puffs its outer layers into space as a glowing shell."),
        Entry(lesson: .nebula, prompt: "What is a supernova?",
              answer: "The explosion of a giant star", wrong: ["A very bright planet", "A new moon", "A kind of telescope"],
              why: "Giant stars end with an enormous explosion. The Crab Nebula is what one left behind."),
        Entry(lesson: .nebula, prompt: "What makes many nebulae glow pink and red?",
              answer: "Hydrogen gas lit up by hot young stars", wrong: ["Red paint", "Fire burning in space", "Light from Mars"],
              why: "Hot young stars make the hydrogen around them glow."),

        // The Universe — stars
        Entry(lesson: .stars, prompt: "What makes a star shine?",
              answer: "Fusion: squeezing hydrogen into helium",
              wrong: ["Burning wood and coal", "Light bouncing off planets", "Lightning inside clouds"],
              why: "Deep inside a star, hydrogen is squeezed into helium. That gives out light and heat."),
        Entry(lesson: .stars, prompt: "Which colour of star is the hottest?",
              answer: "Blue", wrong: ["Red", "Yellow", "Orange"],
              why: "Red stars are the coolest and blue stars are the hottest. Our yellow Sun is in between."),
        Entry(lesson: .stars, prompt: "What pulls a cloud of gas together to make a star?",
              answer: "Gravity", wrong: ["Wind", "Magnets", "Sunlight"],
              why: "Gravity pulls a clump of gas into a ball that heats up until it starts to shine."),
        Entry(lesson: .stars, prompt: "What will our Sun become near the end of its life?",
              answer: "A red giant, then a white dwarf", wrong: ["A black hole", "A new planet", "A comet"],
              why: "The Sun will swell into a red giant, shed its outer layers and leave a white dwarf."),
        Entry(lesson: .stars, prompt: "Which stars live the longest?",
              answer: "Small, cool red stars", wrong: ["Giant blue stars", "The brightest stars", "All stars live equally long"],
              why: "Small stars use their fuel slowly and can shine for trillions of years. Giant stars burn out in a few million."),

        // The Universe — black holes
        Entry(lesson: .blackHole, prompt: "Why does a black hole look black?",
              answer: "Not even light can escape from it", wrong: ["It is covered in dark dust", "It is very cold", "It is painted by shadows"],
              why: "Its gravity is so strong that light cannot get out, so there is nothing to see."),
        Entry(lesson: .blackHole, prompt: "How does a black hole usually form?",
              answer: "A star much bigger than the Sun collapses",
              wrong: ["Two planets collide", "A comet melts", "The Moon blocks the Sun"],
              why: "When a giant star runs out of fuel, its centre is crushed into a tiny space."),
        Entry(lesson: .blackHole, prompt: "What is the edge of a black hole called?",
              answer: "The event horizon", wrong: ["The equator", "The orbit", "The corona"],
              why: "The event horizon is the point of no return."),
        Entry(lesson: .blackHole, prompt: "Will our Sun turn into a black hole?",
              answer: "No, it is too small", wrong: ["Yes, next year", "Yes, in a million years", "It already is one"],
              why: "Only stars much more massive than the Sun can become black holes."),
        Entry(lesson: .blackHole, prompt: "If we cannot see a black hole, how do we find one?",
              answer: "By the hot, glowing gas circling around it",
              wrong: ["By its bright surface", "By its loud sound", "By its smell"],
              why: "Gas spiralling in gets so hot that it shines brightly."),
    ]
}
