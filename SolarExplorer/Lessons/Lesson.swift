import SwiftUI

struct LessonStep: Hashable {
    let title: String
    let text: String
}

enum Lesson: String, CaseIterable, Identifiable, Hashable {
    case orbit
    case rotation
    case seasons
    case magnet
    case bigBang
    case galaxies
    case milkyWay
    case andromeda
    case nebula
    case stars
    case solarLife
    case blackHole
    case atoms
    case molecules
    case particles
    case higgs
    case darkMatter
    case entanglement
    case timeDilation
    case accelerator
    case quantumUniverse

    var id: String { rawValue }

    var topic: ScienceTopic {
        switch self {
        case .orbit, .rotation, .seasons, .magnet: .solarSystem
        case .bigBang, .galaxies, .milkyWay, .andromeda, .nebula, .stars, .solarLife, .blackHole: .universe
        case .atoms, .molecules, .particles, .higgs, .darkMatter, .entanglement, .timeDilation, .accelerator, .quantumUniverse: .quantum
        }
    }

    /// Position within its topic, starting at 1.
    var number: Int {
        (topic.lessons.firstIndex(of: self) ?? 0) + 1
    }

    var title: String {
        switch self {
        case .orbit: "Earth's Trip Around the Sun"
        case .rotation: "Spin, Sunrise and Sunset"
        case .seasons: "Seasons and Daylight"
        case .magnet: "Earth's Magnetic Field"
        case .bigBang: "The Big Bang"
        case .galaxies: "Galaxies: Cities of Stars"
        case .milkyWay: "Our Home, the Milky Way"
        case .andromeda: "Andromeda and Our Neighbours"
        case .nebula: "Nebulae: Where Stars Are Born"
        case .stars: "Stars and Their Life Cycles"
        case .solarLife: "The Life of a Solar System"
        case .blackHole: "Black Holes"
        case .atoms: "Atoms: The Building Blocks"
        case .molecules: "Molecules: Atoms Join Up"
        case .particles: "The Particle Zoo"
        case .higgs: "The Higgs Boson"
        case .darkMatter: "Dark Matter"
        case .entanglement: "Quantum Entanglement"
        case .timeDilation: "Time Dilation"
        case .accelerator: "Particle Accelerators"
        case .quantumUniverse: "From Quarks to the Cosmos"
        }
    }

    var shortTitle: String {
        switch self {
        case .orbit: "Trip Around the Sun"
        case .rotation: "Sunrise & Sunset"
        case .seasons: "Seasons & Daylight"
        case .magnet: "Magnetic Field"
        case .bigBang: "The Big Bang"
        case .galaxies: "Galaxies"
        case .milkyWay: "The Milky Way"
        case .andromeda: "Andromeda"
        case .nebula: "Nebulae"
        case .stars: "Life of a Star"
        case .solarLife: "A Solar System's Life"
        case .blackHole: "Black Holes"
        case .atoms: "Atoms"
        case .molecules: "Molecules"
        case .particles: "Particle Zoo"
        case .higgs: "Higgs Boson"
        case .darkMatter: "Dark Matter"
        case .entanglement: "Entanglement"
        case .timeDilation: "Time Dilation"
        case .accelerator: "Accelerators"
        case .quantumUniverse: "Quarks to Cosmos"
        }
    }

    var summary: String {
        switch self {
        case .orbit: "Why a year is a year, and how fast we are really moving."
        case .rotation: "How Earth's spin makes day, night, and a Sun that rises in the east."
        case .seasons: "Why summer days are long, winter days are short, and sunrise keeps shifting."
        case .magnet: "Why compasses point north, and how an invisible shield guards us from the Sun."
        case .bigBang: "How the universe began, and why it is still growing today."
        case .galaxies: "Giant families of stars, and the shapes they come in."
        case .milkyWay: "Find our place among hundreds of billions of stars."
        case .andromeda: "Meet the galaxy next door, and see what may happen when it arrives."
        case .nebula: "Colourful clouds where stars are born and where they end."
        case .stars: "How stars are born, shine for ages, and end as embers or explosions."
        case .solarLife: "How long the Sun and its planets last, from their birth together to their far-off ending."
        case .blackHole: "Places where gravity is so strong that not even light gets out."
        case .atoms: "What everything is made of, and what is inside."
        case .molecules: "How atoms join to make water, air and even you."
        case .particles: "Electrons, quarks, neutrinos and more: meet the smallest things we know."
        case .higgs: "The invisible field that gives particles their mass, and how it was found."
        case .darkMatter: "The invisible stuff that holds galaxies together."
        case .entanglement: "Two particles that stay linked, however far apart they are."
        case .timeDilation: "Why a fast clock ticks slowly, and why your map needs Einstein."
        case .accelerator: "Giant rings that smash particles together to see what is inside."
        case .quantumUniverse: "How the tiniest particles built the stars, the galaxies and you."
        }
    }

    var symbol: String {
        switch self {
        case .orbit: "globe.americas.fill"
        case .rotation: "sunrise.fill"
        case .seasons: "leaf.fill"
        case .magnet: "shield.lefthalf.filled"
        case .bigBang: "sparkles"
        case .galaxies: "hurricane"
        case .milkyWay: "house.fill"
        case .andromeda: "binoculars.fill"
        case .nebula: "cloud.fill"
        case .stars: "star.fill"
        case .solarLife: "hourglass"
        case .blackHole: "circle.circle.fill"
        case .atoms: "atom"
        case .molecules: "point.3.connected.trianglepath.dotted"
        case .particles: "circle.grid.3x3.fill"
        case .higgs: "water.waves"
        case .darkMatter: "eye.slash.fill"
        case .entanglement: "arrow.left.arrow.right"
        case .timeDilation: "stopwatch.fill"
        case .accelerator: "bolt.fill"
        case .quantumUniverse: "arrow.up.left.and.arrow.down.right"
        }
    }

    var colors: [Color] {
        switch self {
        case .orbit: [Theme.sky, Color(red: 0.25, green: 0.4, blue: 0.95)]
        case .rotation: [Theme.gold, Theme.ember]
        case .seasons: [Theme.mint, Color(red: 0.15, green: 0.6, blue: 0.55)]
        case .magnet: [Theme.violet, Color(red: 0.95, green: 0.35, blue: 0.7)]
        case .bigBang: [Theme.gold, Theme.ember]
        case .galaxies: [Theme.sky, Color(red: 0.3, green: 0.42, blue: 0.95)]
        case .milkyWay: [Theme.mint, Color(red: 0.15, green: 0.6, blue: 0.6)]
        case .andromeda: [Theme.violet, Color(red: 0.4, green: 0.3, blue: 0.9)]
        case .nebula: [Theme.rose, Color(red: 0.75, green: 0.3, blue: 0.8)]
        case .stars: [Color(red: 1, green: 0.88, blue: 0.45), Color(red: 1, green: 0.55, blue: 0.2)]
        case .solarLife: [Color(red: 0.45, green: 0.9, blue: 0.85), Color(red: 0.2, green: 0.45, blue: 0.9)]
        case .blackHole: [Color(red: 1, green: 0.62, blue: 0.3), Color(red: 0.7, green: 0.22, blue: 0.12)]
        case .atoms: [Theme.sky, Color(red: 0.25, green: 0.4, blue: 0.95)]
        case .molecules: [Theme.mint, Color(red: 0.15, green: 0.6, blue: 0.55)]
        case .particles: [Theme.gold, Theme.ember]
        case .higgs: [Color(red: 1, green: 0.85, blue: 0.4), Color(red: 0.9, green: 0.5, blue: 0.15)]
        case .darkMatter: [Theme.violet, Color(red: 0.3, green: 0.22, blue: 0.7)]
        case .entanglement: [Theme.rose, Theme.violet]
        case .timeDilation: [Color(red: 0.45, green: 0.85, blue: 1), Color(red: 0.2, green: 0.5, blue: 0.85)]
        case .accelerator: [Theme.ember, Color(red: 0.85, green: 0.25, blue: 0.35)]
        case .quantumUniverse: [Theme.violet, Color(red: 0.95, green: 0.35, blue: 0.7)]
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
                           text: "Near the equator, daylight hardly changes. Far north the Sun may not set at all in summer! South of the equator the seasons are flipped. Try the cities above."),
            ]
        case .magnet:
            [
                LessonStep(title: "Earth is a giant magnet",
                           text: "Deep inside Earth, hot liquid iron swirls around the core. That moving metal makes electricity, and the electricity makes a magnetic field — as if a huge bar magnet were hidden inside the planet."),
                LessonStep(title: "Invisible field lines",
                           text: "The blue lines show the field. They loop out from the south, curve far into space and dive back in near the north. The pink line is the magnetic axis: it leans a little away from the axis Earth spins on."),
                LessonStep(title: "Why a compass points north",
                           text: "A compass needle is a tiny magnet, so it lines up with the field and its red end points north. Slide the compass from south to north and watch. Near the poles the needle even tips towards the ground!"),
                LessonStep(title: "A shield in space",
                           text: "The Sun blows out a stream of tiny, fast particles called the solar wind. Earth's field pushes most of it aside. The wind squashes the field on the Sun's side and stretches it into a long tail. Try switching the shield off."),
                LessonStep(title: "Northern and southern lights",
                           text: "Some particles slip in near the magnetic poles and crash into the air high above the ground, making it glow green and purple. These are auroras. When the Sun is stormy, the glowing rings grow bigger."),
            ]
        case .bigBang:
            [
                LessonStep(title: "The very beginning",
                           text: "About 13.8 billion years ago, everything in the universe was squeezed into a speck far smaller than a grain of sand, and unbelievably hot. Then it began to grow. We call that moment the Big Bang."),
                LessonStep(title: "Not an explosion",
                           text: "The Big Bang was not a blast into empty space. Space itself stretched, everywhere at once, like dots on a balloon moving apart as it is blown up. Slide through time to watch."),
                LessonStep(title: "The first atoms",
                           text: "At first the universe was a glowing fog. After about 380,000 years it had cooled enough for the first atoms to form, and light could travel freely. Telescopes can still pick up that ancient glow today."),
                LessonStep(title: "First stars and galaxies",
                           text: "For a long time space was dark. Then gravity pulled clouds of gas together until the first stars lit up, a few hundred million years after the beginning. Stars gathered into the first galaxies."),
                LessonStep(title: "Still growing today",
                           text: "Our Sun and Earth formed about 4.6 billion years ago, long after the first stars. Galaxies are still moving apart, so the universe is getting bigger right now."),
            ]
        case .galaxies:
            [
                LessonStep(title: "Cities of stars",
                           text: "A galaxy is a giant family of stars, gas and dust, all held together by gravity. Our Sun is just one star in one galaxy. Drag the scene to look around."),
                LessonStep(title: "Billions of suns",
                           text: "Each dot here stands for millions of stars. A big galaxy can hold hundreds of billions of them, and many of those stars have planets of their own."),
                LessonStep(title: "Galaxy shapes",
                           text: "Spiral galaxies have curling arms. Barred spirals have a bar of stars across the middle. Ellipticals are smooth balls or ovals, and irregular galaxies have no clear shape. Try the buttons above."),
                LessonStep(title: "Too big for kilometres",
                           text: "Galaxies are so huge that we measure them in light-years. One light-year is how far light travels in a year: about 9.5 trillion km. Light takes around 100,000 years to cross a big galaxy."),
                LessonStep(title: "Galaxies everywhere",
                           text: "Wherever telescopes look, they find more galaxies. There are hundreds of billions of them, maybe even more, spread out in every direction."),
            ]
        case .milkyWay:
            [
                LessonStep(title: "Our home galaxy",
                           text: "We live in a galaxy called the Milky Way. It is a barred spiral with somewhere between 100 and 400 billion stars, and our Sun is one of them."),
                LessonStep(title: "You are here",
                           text: "The Sun is not in the middle. It sits about 26,000 light-years from the centre, a little over halfway out, in a small arm called the Orion Arm."),
                LessonStep(title: "A very long lap",
                           text: "Just as Earth circles the Sun, the Sun circles the centre of the galaxy. It moves at about 220 km every second, yet one lap takes around 230 million years. Last time we were here, the first dinosaurs were appearing."),
                LessonStep(title: "A river of milk in the sky",
                           text: "Because we live inside the flat disc, we see it from the side. On a dark night its stars blend into a pale band across the sky. That band gave the Milky Way its name."),
                LessonStep(title: "The giant in the middle",
                           text: "At the very centre hides a black hole called Sagittarius A*. It has as much mass as 4 million Suns. Do not worry: it is far too distant to trouble us."),
            ]
        case .andromeda:
            [
                LessonStep(title: "The galaxy next door",
                           text: "Andromeda is the nearest big galaxy to ours. It is about 2.5 million light-years away and is even bigger than the Milky Way, with roughly a trillion stars."),
                LessonStep(title: "You can see it yourself",
                           text: "On a very dark night Andromeda looks like a faint, fuzzy patch. It is the most distant thing you can see with your own eyes. The light you see left it 2.5 million years ago!"),
                LessonStep(title: "The Local Group",
                           text: "The Milky Way, Andromeda and Triangulum are the big members of a family of more than 50 galaxies called the Local Group. Two small ones, the Magellanic Clouds, can be seen from places like Melbourne."),
                LessonStep(title: "Heading our way",
                           text: "Andromeda and the Milky Way are moving towards each other at about 110 km every second. They may meet billions of years from now, though astronomers are not yet sure. Slide to fast-forward."),
                LessonStep(title: "A gentle crash",
                           text: "If the two galaxies do meet, almost no stars will hit each other, because stars are so far apart. Over a very long time the galaxies would blend into one giant oval galaxy."),
            ]
        case .nebula:
            [
                LessonStep(title: "Clouds in space",
                           text: "A nebula is an enormous cloud of gas and dust floating between the stars. The word means \"cloud\" in Latin. Some nebulae are so wide that light takes many years to cross them."),
                LessonStep(title: "Star nurseries",
                           text: "Inside a nebula, gravity pulls gas into clumps. A clump gets tighter and hotter until it switches on as a brand new star. The Orion Nebula is a nursery you can spot in the sword of Orion."),
                LessonStep(title: "Why so colourful?",
                           text: "Hot young stars make the hydrogen gas around them glow pink and red. Dust scatters starlight and looks blue. Thick dust blocks light altogether and shows up as dark lanes."),
                LessonStep(title: "A star's last breath",
                           text: "When a star like our Sun runs out of fuel, it gently puffs its outer layers into space as a glowing shell. This is called a planetary nebula, though it has nothing to do with planets."),
                LessonStep(title: "Exploding stars",
                           text: "Giant stars end with a huge explosion called a supernova. The Crab Nebula is the wreck of one seen in the year 1054. That scattered material makes new stars and planets, so you are made of stardust!"),
            ]
        case .stars:
            [
                LessonStep(title: "What is a star?",
                           text: "A star is a giant ball of hot, glowing gas. Deep inside, it squeezes hydrogen into helium. This is called fusion, and it makes the star's light and heat. Our Sun is a star, and the nearest one to us."),
                LessonStep(title: "Colour tells you the heat",
                           text: "Stars come in different colours. Red stars are the coolest, yellow ones like our Sun are in the middle, and blue stars are the hottest. Big blue stars use up their fuel quickly. Pick a star to compare."),
                LessonStep(title: "A star is born",
                           text: "Every star begins inside a cold cloud of gas and dust called a nebula. Gravity pulls a clump of gas into a ball. The ball gets hotter and hotter until fusion switches on, and a new star begins to shine."),
                LessonStep(title: "The life of our Sun",
                           text: "A star like our Sun shines steadily for about 10 billion years. Ours is about halfway through. Later it will swell into a red giant, puff its outer layers into space and leave a small, hot core called a white dwarf."),
                LessonStep(title: "Giant stars live fast",
                           text: "A star much heavier than the Sun burns out in a few million years. It swells into a red supergiant and then explodes as a supernova. What remains is a tiny neutron star or a black hole. The explosion spreads the material that makes new stars and planets."),
            ]
        case .solarLife:
            [
                LessonStep(title: "A family born together",
                           text: "The Sun and its planets are one family. About 4.6 billion years ago, gravity pulled a cloud of gas and dust into a spinning disc. The middle became the Sun. Within about 100 million years, the leftover gas and dust had clumped into the planets. Press play to watch."),
                LessonStep(title: "The long, steady years",
                           text: "A star like the Sun shines steadily for about 10 billion years, and its planets circle it the whole time. Our solar system is 4.6 billion years old, so it is nearly halfway. Earth has already been around the Sun more than 4 billion times!"),
                LessonStep(title: "A slowly warming Sun",
                           text: "The Sun grows a little brighter as it ages: about 10 percent every billion years. In roughly a billion years, Earth will be too hot to keep its oceans. That is a very long way off. People have only been around for about 300,000 years."),
                LessonStep(title: "The Sun becomes a red giant",
                           text: "About 5 billion years from now, the Sun will run low on the hydrogen fuel in its core. It will swell into a red giant, more than 200 times wider than today, and swallow Mercury and Venus. Earth may be swallowed too, or left as a scorched rock. Astronomers are not sure."),
                LessonStep(title: "Planets can outlive their star",
                           text: "At the end the Sun puffs its outer layers into space and shrinks to a white dwarf, a hot ember about the size of Earth. It has lost almost half of its material, so its pull is weaker and the planets that are left drift out to wider orbits. They keep circling in the cold and dark for billions of years more."),
                LessonStep(title: "Other stars, other lifetimes",
                           text: "Not every family lasts as long as ours. A giant blue star burns out in a few million years, hardly long enough for planets to finish forming. A small red dwarf shines for trillions of years, so its planets could stay warm far longer than the universe has existed so far. Pick a star."),
            ]
        case .blackHole:
            [
                LessonStep(title: "What is a black hole?",
                           text: "A black hole is a place where gravity is so strong that nothing can escape, not even light. Because no light comes out, it looks completely black."),
                LessonStep(title: "How one is made",
                           text: "When a star much bigger than our Sun runs out of fuel, its centre collapses. A huge amount of material is crushed into a tiny space, and a black hole is born. Our Sun is too small for this to happen."),
                LessonStep(title: "The point of no return",
                           text: "The edge of a black hole is called the event horizon. Outside it a star can orbit safely, because black holes do not suck everything in like vacuum cleaners. Move the star closer and watch its speed."),
                LessonStep(title: "The glowing disc",
                           text: "Gas circling a black hole rubs together and gets so hot that it shines. We cannot see the black hole itself, but we can see this bright disc, and sometimes jets shooting out from the poles."),
                LessonStep(title: "Giants at the centre",
                           text: "Almost every big galaxy has a giant black hole in the middle. In 2019 astronomers took the first picture of one, in a galaxy called M87. It has the mass of 6.5 billion Suns."),
            ]
        case .atoms:
            [
                LessonStep(title: "Everything is made of atoms",
                           text: "You, your chair, the air and the stars are all made of tiny building blocks called atoms. They are so small that a few million would fit side by side across a full stop. This is a model of one carbon atom. Drag to look around it."),
                LessonStep(title: "Inside an atom",
                           text: "In the middle sits the nucleus, a tight ball of protons and neutrons. Much lighter electrons whizz around it. Protons have a positive charge and electrons a negative one, and that pull holds the atom together."),
                LessonStep(title: "The number of protons is the recipe",
                           text: "Count the protons to know what an atom is. One proton makes hydrogen, two make helium, six make carbon and eight make oxygen. There are 118 known kinds, called elements. Pick one below."),
                LessonStep(title: "Mostly empty space",
                           text: "Our model cheats: a real nucleus is tens of thousands of times smaller than its atom. If an atom were as big as a football stadium, the nucleus would be a pea on the centre spot. Yet almost all of the atom's weight is packed inside it."),
                LessonStep(title: "A fuzzy cloud",
                           text: "Electrons do not really circle like planets. Quantum physics says we can never know exactly where an electron is, only where it is likely to be. So scientists picture a fuzzy cloud. Switch between the two pictures."),
            ]
        case .molecules:
            [
                LessonStep(title: "Atoms join up",
                           text: "Atoms rarely stay alone. When two or more join, they make a molecule. Two small hydrogen atoms and one oxygen atom make a molecule of water, which scientists write as H₂O."),
                LessonStep(title: "Meet some molecules",
                           text: "The same few kinds of atom make very different things. Oxygen gas, which we breathe in, is two oxygen atoms. Carbon dioxide, which we breathe out, is one carbon and two oxygens. Methane, the gas in many cookers, is one carbon and four hydrogens."),
                LessonStep(title: "What holds them together?",
                           text: "Atoms hold on to each other by sharing electrons. Each shared pair of electrons is called a bond. Some atoms share two pairs, which makes a stronger double bond. Turn on the electrons to see them."),
                LessonStep(title: "Ice, water and steam",
                           text: "A water molecule is bent, with an angle of about 104.5 degrees. In ice, the molecules lock into a pattern and only jiggle. In liquid water they slide past each other. In steam they fly apart. The molecules never change, only how they move."),
                LessonStep(title: "The molecules of life",
                           text: "Some molecules are enormous. DNA is shaped like a twisted ladder, called a double helix, and can hold billions of atoms. The order of its rungs is a code: the instructions for building a living thing, like you."),
            ]
        case .particles:
            [
                LessonStep(title: "Three famous particles",
                           text: "Every atom is built from just three kinds of particle: protons, neutrons and electrons. Protons and neutrons weigh almost the same. An electron is far lighter: one proton weighs as much as about 1,836 electrons."),
                LessonStep(title: "Inside a proton: quarks",
                           text: "Protons and neutrons are not the smallest pieces. Each holds three even smaller particles called quarks. A proton has two up quarks and one down quark. A neutron has one up and two downs. Particles called gluons hold them together, like the strongest glue there is."),
                LessonStep(title: "The matter family",
                           text: "Scientists have found six kinds of quark and six kinds of lepton, the family the electron belongs to. Everyday things use only up quarks, down quarks and electrons. The heavier cousins are made in cosmic rays and particle colliders, and last only an instant. Pick each one."),
                LessonStep(title: "Particles that carry forces",
                           text: "Forces are carried by particles too. Photons, the particles of light, carry electricity and magnetism. Gluons carry the strong force. W and Z particles carry the weak force, which helps the Sun to shine. With the Higgs boson that makes 17 kinds on the chart, called the Standard Model. Gravity is not on it yet!"),
                LessonStep(title: "Antimatter",
                           text: "Every particle has an opposite twin made of antimatter. The electron's twin is the positron, found in 1932 by Carl Anderson. When a particle meets its twin, both vanish in a flash of energy. Hospitals use positrons to take pictures inside the body, called PET scans."),
            ]
        case .higgs:
            [
                LessonStep(title: "An invisible field",
                           text: "All of space, even where it looks empty, is filled with something we cannot see or feel: the Higgs field. It is not made of atoms. It is simply there, everywhere. The dots below are a picture of it."),
                LessonStep(title: "How particles get mass",
                           text: "As particles move through the Higgs field, some feel it more than others. The more a particle feels the field, the more mass it has, and the harder it is to get moving. Light does not feel it at all, so light has no mass. Give each particle the same push and compare."),
                LessonStep(title: "A ripple in the field",
                           text: "In 1964 Peter Higgs, François Englert, Robert Brout and other scientists predicted this field. They said that if you hit it hard enough it would ripple, and the ripple would show up as a new particle: the Higgs boson. Smashing two protons together can do it. Watch!"),
                LessonStep(title: "Gone in a flash",
                           text: "A Higgs boson breaks apart almost as soon as it is made, long before it could reach a detector. Scientists look for the pieces it leaves behind, such as two flashes of light or four lighter particles, and work backwards like detectives."),
                LessonStep(title: "Found at last",
                           text: "On 4 July 2012, two teams at the Large Hadron Collider announced a new particle that matched the prediction. It is about 133 times heavier than a proton. One surprise: the Higgs field gives mass to the smallest particles, but most of your weight comes from the energy holding quarks together."),
            ]
        case .darkMatter:
            [
                LessonStep(title: "Something is missing",
                           text: "Galaxies are held together by gravity, and gravity comes from mass. But when astronomers add up all the stars, gas and dust they can see in a galaxy, there is nowhere near enough to hold it together. Something else must be there."),
                LessonStep(title: "Galaxies spin too fast",
                           text: "In the 1970s the astronomer Vera Rubin measured how fast stars circle their galaxies. She expected stars far from the middle to move slowly, as the outer planets do around the Sun. Instead they raced around as fast as the inner ones. Compare the two below."),
                LessonStep(title: "An invisible halo",
                           text: "The best explanation is that each galaxy sits inside a huge ball of invisible material called dark matter. It does not shine, block light or bump into things. It passes straight through you. But its gravity holds the fast stars in. Turn the halo on."),
                LessonStep(title: "How do we know it is there?",
                           text: "Dark matter gives itself away through gravity. Its pull bends light from galaxies far behind it, as a lens does, so we can map where it is. Back in 1933 Fritz Zwicky saw galaxies in a cluster moving so fast that unseen mass had to be holding them."),
                LessonStep(title: "Most of the universe is a mystery",
                           text: "Everything we can see, all the stars, planets and people, makes up only about 5 percent of the universe. About 27 percent is dark matter, and about 68 percent is something even stranger called dark energy. Nobody has caught a dark matter particle yet. The hunt is on, deep underground and at giant colliders."),
            ]
        case .entanglement:
            [
                LessonStep(title: "Two things at once",
                           text: "A coin on a table is heads or tails. But a tiny quantum particle can be in a mix of two states at once, like a spinning coin. This is called superposition. Only when you measure it does it settle on one answer, and nobody can say in advance which. Press Measure."),
                LessonStep(title: "A linked pair",
                           text: "Some particles are made as a pair that shares one single state. Neither has an answer of its own yet, but their answers are linked. The pair is said to be entangled. Here a source sends two entangled particles flying apart."),
                LessonStep(title: "Measure one, know the other",
                           text: "Measure one particle and it picks an answer at random. Its partner, measured the same way, always gives the opposite answer, however far apart they are. Press Measure again and again. You can never guess the result, but the two always go together."),
                LessonStep(title: "Spooky, but no secret messages",
                           text: "Albert Einstein did not like this and called it spooky action at a distance. Yet careful tests show it is real, and that the answers truly are not fixed in advance. Alain Aspect, John Clauser and Anton Zeilinger won the 2022 Nobel Prize for such tests. Because the results are random, entanglement cannot send a message faster than light."),
                LessonStep(title: "What is it good for?",
                           text: "Entanglement is now a tool. Quantum computers link their bits this way to tackle very hard problems. It can also make secret codes that reveal any eavesdropper. In 2017 a satellite called Micius sent entangled particles of light to two stations more than 1,200 kilometres apart."),
            ]
        case .timeDilation:
            [
                LessonStep(title: "Clocks can disagree",
                           text: "It seems obvious that a second is the same for everyone. Albert Einstein showed that it is not. In his theory of relativity, the other great idea of modern physics, time passes at different rates depending on how fast you move and how strong gravity is. This is called time dilation."),
                LessonStep(title: "Fast clocks tick slowly",
                           text: "Seen from Earth, a clock on a speeding rocket runs slow. At everyday speeds the change is far too small to notice. Close to the speed of light it becomes huge. Slide the rocket's speed up and watch its clock fall behind."),
                LessonStep(title: "The twin trip",
                           text: "Imagine one twin flying to a star 5 light-years away and back at 99.5 percent of the speed of light. On Earth the trip takes about 10 years. For the traveller only about 1 year passes. The twins are no longer the same age! Press play."),
                LessonStep(title: "Gravity slows time too",
                           text: "Time also runs slower where gravity is stronger. A clock at the seaside ticks a tiny bit slower than one on a mountain top, and one far out in space ticks faster still. Scientists have measured this with super-accurate clocks."),
                LessonStep(title: "Your map depends on it",
                           text: "Satellites that guide phone maps carry very accurate clocks. Their speed makes the clocks lose 7 millionths of a second a day, but the weaker gravity up there makes them gain 45. Engineers correct for the difference. Without that, your map would drift by about 10 kilometres every day."),
            ]
        case .accelerator:
            [
                LessonStep(title: "The biggest machines on Earth",
                           text: "To study the smallest things in nature, scientists build the biggest machines. The Large Hadron Collider at CERN, near Geneva, is a ring 27 kilometres around, buried about 100 metres under France and Switzerland."),
                LessonStep(title: "Faster and faster",
                           text: "Electric fields push tiny bunches of protons faster on every lap. Giant magnets, kept colder than outer space, bend their path around the ring. At full power the protons reach 99.9999991 percent of the speed of light and go round 11,245 times each second. Slide the power up."),
                LessonStep(title: "Smash!",
                           text: "Two beams race in opposite directions and are made to cross at four points. About a billion pairs of protons collide every second. The energy of each crash turns into new particles, because energy can become matter. Press Collide."),
                LessonStep(title: "Giant cameras",
                           text: "Around each crossing point sits a detector, a giant camera built in layers like an onion. Each layer tracks or stops a different kind of particle. The four big ones are called ATLAS, CMS, ALICE and LHCb. Magnets curve the tracks so scientists can tell the particles apart."),
                LessonStep(title: "Accelerators all around us",
                           text: "There are about 30,000 particle accelerators in the world, and most are not for research. Hospitals use them to treat cancer and factories use them to make computer chips. The World Wide Web was invented at CERN too, by Tim Berners-Lee in 1989, so that scientists could share their results."),
            ]
        case .quantumUniverse:
            [
                LessonStep(title: "From tiny to enormous",
                           text: "Quarks make protons. Protons make atoms. Atoms make molecules, molecules make planets and people, and stars gather into galaxies. The rules of the very small build the very large. Slide from the smallest thing we know to one of the biggest."),
                LessonStep(title: "A soup of particles",
                           text: "Just after the Big Bang, 13.8 billion years ago, the universe was far too hot for atoms. It was a soup of free quarks and gluons. In the first millionths of a second it cooled enough for quarks to stick together in threes, making the first protons and neutrons."),
                LessonStep(title: "The first atoms",
                           text: "Within a few minutes, some protons and neutrons joined into the first atomic nuclei: mostly hydrogen and helium. It took another 380,000 years for the universe to cool enough for electrons to settle around them and make whole atoms."),
                LessonStep(title: "Cooked inside stars",
                           text: "Gravity pulled that hydrogen and helium into stars. Deep inside, stars squeeze small atoms together into bigger ones, such as carbon and oxygen. Exploding stars and colliding dead stars make the heaviest, like gold, and scatter them into space. The atoms in your body were made in stars."),
                LessonStep(title: "The biggest puzzles",
                           text: "Scientists think tiny quantum jitters in the newborn universe were stretched to enormous size and became the seeds of galaxies. But big questions remain. What is dark matter? Why is there more matter than antimatter? How does gravity fit with quantum physics? Perhaps you will find out."),
            ]
        }
    }
}
