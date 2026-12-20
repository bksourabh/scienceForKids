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

        // Quantum physics — atoms
        Entry(lesson: .atoms, prompt: "What is in the middle of an atom?",
              answer: "The nucleus",
              wrong: ["An electron cloud", "A molecule", "Empty air"],
              why: "The nucleus is a tight ball of protons and neutrons at the centre of the atom."),
        Entry(lesson: .atoms, prompt: "What decides which element an atom is?",
              answer: "The number of protons",
              wrong: ["Its colour", "How fast it moves", "The number of molecules"],
              why: "One proton makes hydrogen, six make carbon and eight make oxygen."),
        Entry(lesson: .atoms, prompt: "Which particle whizzes around the nucleus?",
              answer: "The electron",
              wrong: ["The proton", "The neutron", "The quark"],
              why: "Light, negatively charged electrons surround the nucleus."),
        Entry(lesson: .atoms, prompt: "What is most of an atom made of?",
              answer: "Empty space",
              wrong: ["Solid metal", "Water", "Light"],
              why: "The nucleus is tens of thousands of times smaller than the atom around it."),

        // Quantum physics — molecules
        Entry(lesson: .molecules, prompt: "What is a molecule?",
              answer: "Two or more atoms joined together",
              wrong: ["A very large atom", "A piece of a proton", "A kind of star"],
              why: "Atoms join up to make molecules, such as water."),
        Entry(lesson: .molecules, prompt: "Which atoms make a molecule of water?",
              answer: "Two hydrogen and one oxygen",
              wrong: ["Two oxygen and one hydrogen", "One carbon and two oxygen", "Three hydrogen"],
              why: "That is why water is written H₂O."),
        Entry(lesson: .molecules, prompt: "What holds the atoms in a molecule together?",
              answer: "Electrons that they share",
              wrong: ["Tiny magnets", "Glue", "Gravity"],
              why: "Each shared pair of electrons is called a bond."),
        Entry(lesson: .molecules, prompt: "What is different about the water molecules in ice and in steam?",
              answer: "Only how they move",
              wrong: ["Their atoms", "Their colour", "Their size"],
              why: "The molecules are the same. In ice they are locked in place; in steam they fly about."),

        // Quantum physics — the particle zoo
        Entry(lesson: .particles, prompt: "What are protons and neutrons made of?",
              answer: "Quarks",
              wrong: ["Electrons", "Molecules", "Photons"],
              why: "Each proton and neutron holds three quarks."),
        Entry(lesson: .particles, prompt: "Which quarks are inside a proton?",
              answer: "Two up and one down",
              wrong: ["One up and two down", "Three up", "Three down"],
              why: "A proton is up, up, down. A neutron is up, down, down."),
        Entry(lesson: .particles, prompt: "Which particle carries light?",
              answer: "The photon",
              wrong: ["The gluon", "The neutron", "The muon"],
              why: "Photons are particles of light. They also carry electricity and magnetism."),
        Entry(lesson: .particles, prompt: "What happens when a particle meets its antimatter twin?",
              answer: "Both vanish in a flash of energy",
              wrong: ["They stick together", "Nothing at all", "They turn into ice"],
              why: "Matter and antimatter destroy each other and leave energy behind."),

        // Quantum physics — the Higgs boson
        Entry(lesson: .higgs, prompt: "What does the Higgs field give to the smallest particles?",
              answer: "Mass",
              wrong: ["Colour", "Electric charge", "Speed"],
              why: "The more a particle feels the Higgs field, the more mass it has."),
        Entry(lesson: .higgs, prompt: "Where was the Higgs boson discovered in 2012?",
              answer: "At the Large Hadron Collider",
              wrong: ["On the Moon", "At a telescope in Chile", "On the International Space Station"],
              why: "Two teams at the collider at CERN announced it on 4 July 2012."),
        Entry(lesson: .higgs, prompt: "What is a Higgs boson?",
              answer: "A ripple in the Higgs field",
              wrong: ["A kind of atom", "A small star", "A piece of dark matter"],
              why: "Hit the field hard enough and it ripples. That ripple is the particle."),
        Entry(lesson: .higgs, prompt: "Why does light have no mass?",
              answer: "It does not feel the Higgs field",
              wrong: ["It is too hot", "It is too bright", "It moves in circles"],
              why: "Particles of light pass through the Higgs field without feeling it."),

        // Quantum physics — dark matter
        Entry(lesson: .darkMatter, prompt: "Why do astronomers think dark matter exists?",
              answer: "Galaxies have more gravity than their stars can explain",
              wrong: ["They have photographed it", "It glows in the dark", "It makes loud sounds"],
              why: "The stars and gas we can see are not enough to hold a galaxy together."),
        Entry(lesson: .darkMatter, prompt: "What did Vera Rubin find out about stars at the edge of a galaxy?",
              answer: "They move as fast as stars near the middle",
              wrong: ["They do not move at all", "They are all blue", "They are falling in"],
              why: "That speed means extra, unseen mass must be pulling on them."),
        Entry(lesson: .darkMatter, prompt: "About how much of the universe is ordinary matter, like stars and people?",
              answer: "About 5 percent",
              wrong: ["About 50 percent", "About 95 percent", "All of it"],
              why: "About 27 percent is dark matter and 68 percent is dark energy."),
        Entry(lesson: .darkMatter, prompt: "How can we map dark matter if we cannot see it?",
              answer: "Its gravity bends light from galaxies behind it",
              wrong: ["It blocks out the stars", "It gives off radio music", "It leaves a trail of dust"],
              why: "The bending of light by gravity is called gravitational lensing."),

        // Quantum physics — quantum entanglement
        Entry(lesson: .entanglement, prompt: "What is superposition?",
              answer: "A particle being in a mix of two states at once",
              wrong: ["Two particles crashing together", "A particle moving faster than light", "An atom losing an electron"],
              why: "Like a spinning coin, it only settles on one answer when it is measured."),
        Entry(lesson: .entanglement, prompt: "Two particles are entangled. You measure one. What do you learn?",
              answer: "What the other one will show",
              wrong: ["Nothing at all", "Where the Sun is", "How old the particle is"],
              why: "The answers of an entangled pair always go together."),
        Entry(lesson: .entanglement, prompt: "Can entanglement send messages faster than light?",
              answer: "No, because the results are random",
              wrong: ["Yes, instantly", "Yes, but only at night", "Only between planets"],
              why: "You cannot choose the answer, so you cannot use it to send a message."),
        Entry(lesson: .entanglement, prompt: "What did Einstein call entanglement?",
              answer: "Spooky action at a distance",
              wrong: ["The God particle", "The Big Bang", "A black hole"],
              why: "Einstein did not like the idea, but experiments show it is real."),

        // Quantum physics — time dilation
        Entry(lesson: .timeDilation, prompt: "Seen from Earth, what happens to a clock that moves very fast?",
              answer: "It runs slow",
              wrong: ["It runs fast", "It stops forever", "It runs backwards"],
              why: "The closer to the speed of light, the slower the moving clock ticks."),
        Entry(lesson: .timeDilation, prompt: "Who worked out that time can pass at different rates?",
              answer: "Albert Einstein",
              wrong: ["Isaac Newton", "Galileo Galilei", "Marie Curie"],
              why: "It is part of Einstein's theory of relativity."),
        Entry(lesson: .timeDilation, prompt: "Where does a clock tick slightly faster?",
              answer: "On a mountain top",
              wrong: ["At the seaside", "At the bottom of a mine", "Nowhere: they always tick the same"],
              why: "Gravity is a little weaker higher up, so time runs a little faster there."),
        Entry(lesson: .timeDilation, prompt: "Why must navigation satellites correct their clocks?",
              answer: "Speed and weaker gravity change how fast their time passes",
              wrong: ["Their batteries run low", "Space is very cold", "The Moon pulls on them"],
              why: "Without the correction, maps would drift by about 10 kilometres a day."),

        // Quantum physics — particle accelerators
        Entry(lesson: .accelerator, prompt: "How long is the ring of the Large Hadron Collider?",
              answer: "27 kilometres",
              wrong: ["27 metres", "270 metres", "2,700 kilometres"],
              why: "It is a 27 kilometre ring, about 100 metres underground."),
        Entry(lesson: .accelerator, prompt: "What steers the protons around the ring?",
              answer: "Giant magnets",
              wrong: ["Mirrors", "Wind", "Rubber walls"],
              why: "Very cold, very strong magnets bend the path of the protons."),
        Entry(lesson: .accelerator, prompt: "What does a detector do?",
              answer: "Tracks the particles flying out of a collision",
              wrong: ["Speeds the protons up", "Cools the magnets", "Makes the protons"],
              why: "A detector is like a giant camera built in layers."),
        Entry(lesson: .accelerator, prompt: "What are most of the world's particle accelerators used for?",
              answer: "Medicine and industry",
              wrong: ["Finding new planets", "Making electricity", "Predicting the weather"],
              why: "Hospitals and factories use far more accelerators than research does."),

        // Quantum physics — from quarks to the cosmos
        Entry(lesson: .quantumUniverse, prompt: "What filled the universe just after the Big Bang?",
              answer: "A hot soup of quarks and gluons",
              wrong: ["Stars and planets", "Ice and rock", "Nothing at all"],
              why: "It was far too hot for atoms, or even protons, to hold together."),
        Entry(lesson: .quantumUniverse, prompt: "About when did the first whole atoms form?",
              answer: "380,000 years after the Big Bang",
              wrong: ["In the first second", "Last century", "Before the Big Bang"],
              why: "The universe had to cool before electrons could settle around nuclei."),
        Entry(lesson: .quantumUniverse, prompt: "Where were the carbon and oxygen atoms in your body made?",
              answer: "Inside stars",
              wrong: ["In the Big Bang", "In the oceans", "Inside the Earth"],
              why: "Stars squeeze small atoms together into bigger ones."),
        Entry(lesson: .quantumUniverse, prompt: "Which two elements came mostly from the Big Bang itself?",
              answer: "Hydrogen and helium",
              wrong: ["Gold and silver", "Carbon and oxygen", "Iron and nickel"],
              why: "The first nuclei, made within minutes, were mostly hydrogen and helium."),
    ]
}
