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
    case blackHole

    var id: String { rawValue }

    var topic: ScienceTopic {
        switch self {
        case .orbit, .rotation, .seasons, .magnet: .solarSystem
        case .bigBang, .galaxies, .milkyWay, .andromeda, .nebula, .stars, .blackHole: .universe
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
        case .blackHole: "Black Holes"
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
        case .blackHole: "Black Holes"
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
        case .blackHole: "Places where gravity is so strong that not even light gets out."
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
        case .blackHole: "circle.circle.fill"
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
        case .blackHole: [Color(red: 1, green: 0.62, blue: 0.3), Color(red: 0.7, green: 0.22, blue: 0.12)]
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
        }
    }
}
