import SwiftUI

/// A row of pill buttons for choosing one of a few options.
struct ChipPicker<Item: Hashable>: View {
    let items: [Item]
    @Binding var selection: Item
    var tint: Color = Theme.sky
    let title: (Item) -> String

    var body: some View {
        HStack(spacing: 6) {
            ForEach(items, id: \.self) { item in
                let isSelected = item == selection
                Button {
                    selection = item
                } label: {
                    Text(title(item))
                        .font(.rounded(13.5, .bold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                        .foregroundStyle(isSelected ? Color.black : Color.white)
                        .padding(.horizontal, 8)
                        .frame(maxWidth: .infinity)
                        .frame(height: 44)
                        .background(Capsule().fill(isSelected ? AnyShapeStyle(tint) : AnyShapeStyle(.white.opacity(0.09))))
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isSelected ? .isSelected : [])
            }
        }
    }
}

/// Small captions under a slider, spread from end to end.
struct SliderScale: View {
    let labels: [String]

    var body: some View {
        HStack {
            ForEach(labels, id: \.self) { label in
                Text(label)
                if label != labels.last { Spacer(minLength: 0) }
            }
        }
        .font(.rounded(10.5, .semibold))
        .foregroundStyle(Theme.secondaryText)
    }
}

// MARK: - The Big Bang

struct BigBangLessonView: View {
    @StateObject private var controller = StageController(stage: BigBangStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var isPlaying = false

    private var stage: BigBangStage { controller.stage as! BigBangStage }

    var body: some View {
        LessonScaffold(lesson: .bigBang, controller: controller, step: $step, arSubject: "the growing universe") {
            TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                widget(time: stage.time)
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: isPlaying) { _, value in stage.isPlaying = value }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func widget(time: Double) -> some View {
        VStack(spacing: 10) {
            HStack(spacing: 8) {
                StatTile(label: "Age of the universe", value: ageText(time), symbol: "clock.fill", tint: Theme.gold)
                StatTile(label: "What is happening", value: phase(time), symbol: "sparkles", tint: Theme.sky)
            }
            HStack(spacing: 12) {
                PlayButton(isPlaying: $isPlaying)
                VStack(spacing: 2) {
                    Slider(value: Binding(get: { time }, set: { stage.time = $0 }), in: 0...1)
                        .tint(Theme.gold)
                        .accessibilityLabel("Time since the Big Bang")
                        .accessibilityValue(ageText(time))
                    SliderScale(labels: ["Big Bang", "First stars", "Today"])
                }
            }
        }
    }

    private func ageText(_ time: Double) -> String {
        let years = BigBangStage.age(at: time)
        switch years {
        case ..<1: return "0"
        case ..<1000: return String(format: "%.0f years", years)
        case ..<1e6: return String(format: "%.0f,000 years", (years / 1000).rounded())
        case ..<1e9: return String(format: "%.0f million years", years / 1e6)
        default: return String(format: "%.1f billion years", years / 1e9)
        }
    }

    private func phase(_ time: Double) -> String {
        switch time {
        case ..<0.03: "The Big Bang"
        case ..<0.18: "Hot, glowing fog"
        case ..<0.4: "First atoms form"
        case ..<0.6: "First stars light up"
        case ..<0.78: "Galaxies grow"
        case ..<0.93: "Sun and Earth form"
        default: "Today"
        }
    }

    private func configure(step: Int) {
        let times = [0.0, 0.1, 0.24, 0.52, 0.75]
        isPlaying = step == 1 || step == 4
        stage.isPlaying = isPlaying
        stage.time = times[min(step, times.count - 1)]
        controller.setPose(yaw: stage.defaultPose.yaw + Float(step) * 0.25, pitch: stage.defaultPose.pitch,
                           distance: step == 0 ? 1.6 : stage.defaultPose.distance)
    }
}

// MARK: - Galaxies

struct GalaxiesLessonView: View {
    @StateObject private var controller = StageController(stage: GalaxyStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var kind = GalaxyNode.Kind.spiral

    private var stage: GalaxyStage { controller.stage as! GalaxyStage }

    var body: some View {
        LessonScaffold(lesson: .galaxies, controller: controller, step: $step, arSubject: "the galaxy") {
            VStack(spacing: 10) {
                ChipPicker(items: GalaxyNode.Kind.allCases, selection: $kind, tint: Theme.sky) { name(of: $0) }
                HStack(spacing: 8) {
                    StatTile(label: "Looks like", value: look, symbol: "eye.fill", tint: Theme.sky)
                    StatTile(label: "Good to know", value: note, symbol: "lightbulb.fill", tint: Theme.gold)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: kind, initial: true) { _, value in stage.kind = value }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func name(of kind: GalaxyNode.Kind) -> String {
        switch kind {
        case .spiral: "Spiral"
        case .barred: "Barred"
        case .elliptical: "Elliptical"
        case .irregular: "Irregular"
        }
    }

    private var look: String {
        switch kind {
        case .spiral: "A pinwheel"
        case .barred: "Pinwheel with a bar"
        case .elliptical: "A smooth oval"
        case .irregular: "No clear shape"
        }
    }

    private var note: String {
        switch kind {
        case .spiral: "Arms make new stars"
        case .barred: "Like our Milky Way"
        case .elliptical: "Mostly old stars"
        case .irregular: "Often small"
        }
    }

    private func configure(step: Int) {
        stage.showField = step == 4
        let base = stage.defaultPose
        switch step {
        case 0: controller.setPose(yaw: base.yaw, pitch: base.pitch, distance: base.distance)
        case 1: controller.setPose(yaw: 0.9, pitch: 0.45, distance: 1.05)
        case 2: controller.setPose(yaw: 0.2, pitch: 1.0, distance: 2.1)
        case 3: controller.setPose(yaw: -0.3, pitch: 0.18, distance: 2.0)
        default: controller.setPose(yaw: 0.6, pitch: 0.5, distance: 2.9)
        }
    }
}

// MARK: - The Milky Way

struct MilkyWayLessonView: View {
    private enum Angle: String, CaseIterable {
        case tilted = "Tilted", top = "From above", edge = "Edge-on"
    }

    @StateObject private var controller = StageController(stage: MilkyWayStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var angle = Angle.tilted

    private var stage: MilkyWayStage { controller.stage as! MilkyWayStage }

    private static let facts: [[(label: String, value: String, symbol: String)]] = [
        [("Stars", "100–400 billion", "star.fill"), ("Width", "100,000 light-years", "arrow.left.and.right")],
        [("Sun to centre", "26,000 light-years", "ruler.fill"), ("Our address", "Orion Arm", "house.fill")],
        [("One lap", "230 million years", "arrow.triangle.2.circlepath"), ("Sun's speed", "220 km/s", "speedometer")],
        [("We see it", "From the inside", "eye.fill"), ("Best seen on", "Dark, moonless nights", "moon.stars.fill")],
        [("Black hole", "Sagittarius A*", "circle.circle.fill"), ("Mass", "4 million Suns", "scalemass.fill")],
    ]

    var body: some View {
        LessonScaffold(lesson: .milkyWay, controller: controller, step: $step, arSubject: "the Milky Way") {
            VStack(spacing: 10) {
                HStack(spacing: 8) {
                    ForEach(MilkyWayLessonView.facts[min(step, 4)], id: \.label) { fact in
                        StatTile(label: fact.label, value: fact.value, symbol: fact.symbol, tint: Theme.mint)
                    }
                }
                ChipPicker(items: Angle.allCases, selection: $angle, tint: Theme.mint) { $0.rawValue }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: angle) { _, value in look(value) }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func look(_ angle: Angle) {
        switch angle {
        case .tilted: controller.setPose(pitch: 0.7)
        case .top: controller.setPose(pitch: 1.45)
        case .edge: controller.setPose(pitch: 0.04)
        }
    }

    private func configure(step: Int) {
        stage.showSun = step >= 1 && step <= 3
        stage.showOrbit = step == 2
        stage.showCentre = step == 4
        let newAngle: Angle = step == 3 ? .edge : step == 2 ? .top : .tilted
        controller.setPose(yaw: stage.defaultPose.yaw, distance: step == 4 ? 1.0 : stage.defaultPose.distance)
        if newAngle == angle { look(newAngle) } else { angle = newAngle }
    }
}

// MARK: - Andromeda and the Local Group

struct AndromedaLessonView: View {
    @StateObject private var controller = StageController(stage: LocalGroupStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var approach = 0.0

    private var stage: LocalGroupStage { controller.stage as! LocalGroupStage }

    var body: some View {
        LessonScaffold(lesson: .andromeda, controller: controller, step: $step, arSubject: "our galaxy neighbourhood") {
            VStack(spacing: 10) {
                HStack(spacing: 8) {
                    if step < 3 {
                        StatTile(label: "Distance", value: "2.5 million light-years", symbol: "ruler.fill", tint: Theme.violet)
                        StatTile(label: "Stars", value: "About 1 trillion", symbol: "star.fill", tint: Theme.gold)
                    } else {
                        StatTile(label: "Time from now", value: timeText, symbol: "clock.fill", tint: Theme.violet)
                        StatTile(label: "The two galaxies", value: stateText, symbol: "arrow.right.arrow.left", tint: Theme.gold)
                    }
                }
                if step >= 3 {
                    VStack(spacing: 2) {
                        Slider(value: $approach, in: 0...1)
                            .tint(Theme.violet)
                            .accessibilityLabel("Fast-forward")
                            .accessibilityValue(timeText)
                        SliderScale(labels: ["Today", "Billions of years from now"])
                    }
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: approach, initial: true) { _, value in stage.approach = Float(value) }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private var timeText: String {
        approach < 0.02 ? "Today" : String(format: "%.1f billion years", approach * 6)
    }

    private var stateText: String {
        approach < 0.02 ? "Far apart" : approach < 0.6 ? "Getting closer" : approach <= 0.9 ? "Meeting" : "Merged into one"
    }

    private func configure(step: Int) {
        stage.showSmallNeighbours = step >= 2
        if step < 3 { approach = 0 }
        if step == 4 && approach < 0.5 { approach = 0.95 }
        let base = stage.defaultPose
        switch step {
        case 0: controller.setPose(yaw: 0.5, pitch: 0.45, distance: 2.3)
        case 1: controller.setPose(yaw: -0.9, pitch: 0.25, distance: 2.5)
        default: controller.setPose(yaw: base.yaw, pitch: base.pitch, distance: base.distance)
        }
    }
}

// MARK: - Nebulae

struct NebulaLessonView: View {
    @StateObject private var controller = StageController(stage: NebulaStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var kind = NebulaStage.Kind.nursery

    private var stage: NebulaStage { controller.stage as! NebulaStage }

    var body: some View {
        LessonScaffold(lesson: .nebula, controller: controller, step: $step, arSubject: "the nebula") {
            VStack(spacing: 10) {
                ChipPicker(items: NebulaStage.Kind.allCases, selection: $kind, tint: Theme.rose) { name(of: $0) }
                HStack(spacing: 8) {
                    StatTile(label: "Famous example", value: example.name, symbol: "camera.fill", tint: Theme.rose)
                    StatTile(label: "How far", value: example.distance, symbol: "ruler.fill", tint: Theme.sky)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: kind, initial: true) { _, value in stage.kind = value }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func name(of kind: NebulaStage.Kind) -> String {
        switch kind {
        case .nursery: "Star nursery"
        case .planetary: "Dying star"
        case .remnant: "Exploded star"
        }
    }

    private var example: (name: String, distance: String) {
        switch kind {
        case .nursery: ("Orion Nebula", "1,300 light-years")
        case .planetary: ("Ring Nebula", "2,500 light-years")
        case .remnant: ("Crab Nebula", "6,500 light-years")
        }
    }

    private func configure(step: Int) {
        kind = step == 3 ? .planetary : step == 4 ? .remnant : .nursery
        let base = stage.defaultPose
        switch step {
        case 1: controller.setPose(yaw: -0.4, pitch: 0.15, distance: 1.7)
        case 2: controller.setPose(yaw: 0.9, pitch: 0.3, distance: 2.4)
        case 3, 4: controller.setPose(yaw: 0.3, pitch: 0.3, distance: 2.0)
        default: controller.setPose(yaw: base.yaw, pitch: base.pitch, distance: base.distance)
        }
    }
}

// MARK: - Stars and their life cycles

struct StarsLessonView: View {
    @StateObject private var controller = StageController(stage: StarLifeStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var isPlaying = false
    @State private var kind = StarLifeStage.Kind.sunLike
    @State private var path = StarLifeStage.Path.sunLike

    private var stage: StarLifeStage { controller.stage as! StarLifeStage }

    var body: some View {
        LessonScaffold(lesson: .stars, controller: controller, step: $step, arSubject: "the star") {
            switch step {
            case 0:
                HStack(spacing: 8) {
                    StatTile(label: "Made of", value: "Hydrogen and helium", symbol: "atom", tint: Theme.gold)
                    StatTile(label: "Nearest star", value: "The Sun", symbol: "sun.max.fill", tint: Theme.sky)
                }
            case 1:
                VStack(spacing: 10) {
                    ChipPicker(items: StarLifeStage.Kind.allCases, selection: $kind, tint: Theme.gold) { name(of: $0) }
                    HStack(spacing: 8) {
                        StatTile(label: "Surface heat", value: heat, symbol: "thermometer.medium", tint: Theme.ember)
                        StatTile(label: "Lives for", value: lifetime, symbol: "hourglass", tint: Theme.sky)
                    }
                }
            default:
                TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                    lifeWidget(time: stage.time)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: isPlaying) { _, value in stage.isPlaying = value }
        .onChange(of: kind) { _, value in if step == 1 { stage.showcase = value } }
        .onChange(of: path) { _, value in stage.path = value }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func lifeWidget(time: Double) -> some View {
        let now = stageOfLife(at: time)
        return VStack(spacing: 10) {
            ChipPicker(items: StarLifeStage.Path.allCases, selection: $path, tint: Theme.gold) {
                $0 == .sunLike ? "Star like the Sun" : "Giant star"
            }
            HStack(spacing: 8) {
                StatTile(label: "The star is a", value: now.name, symbol: "star.fill", tint: Theme.gold)
                StatTile(label: "This lasts about", value: now.lasts, symbol: "hourglass", tint: Theme.sky)
            }
            HStack(spacing: 12) {
                PlayButton(isPlaying: $isPlaying)
                VStack(spacing: 2) {
                    Slider(value: Binding(get: { time }, set: { stage.time = $0 }), in: 0...1)
                        .tint(Theme.gold)
                        .accessibilityLabel("Time in the star's life")
                        .accessibilityValue(now.name)
                    SliderScale(labels: ["Birth", "Shining", "The end"])
                }
            }
        }
    }

    private func name(of kind: StarLifeStage.Kind) -> String {
        switch kind {
        case .redDwarf: "Red dwarf"
        case .sunLike: "Like the Sun"
        case .blueGiant: "Blue giant"
        }
    }

    private var heat: String {
        switch kind {
        case .redDwarf: "3,000 °C"
        case .sunLike: "5,500 °C"
        case .blueGiant: "20,000 °C or more"
        }
    }

    private var lifetime: String {
        switch kind {
        case .redDwarf: "Trillions of years"
        case .sunLike: "10 billion years"
        case .blueGiant: "A few million years"
        }
    }

    /// What the star is at a point in its life, and about how long that lasts.
    private func stageOfLife(at time: Double) -> (name: String, lasts: String) {
        let phase = StarLifeStage.phase(of: path, at: time)
        switch (path, phase) {
        case (_, .cloud): return ("Cloud of gas", "Millions of years")
        case (.sunLike, .protostar): return ("Protostar", "50 million years")
        case (.sunLike, .main): return ("Yellow star", "10 billion years")
        case (.sunLike, .giant): return ("Red giant", "1 billion years")
        case (.sunLike, .ending): return ("Planetary nebula", "10,000 years")
        case (.sunLike, .remnant): return ("White dwarf", "Billions of years")
        case (.massive, .protostar): return ("Protostar", "100,000 years")
        case (.massive, .main): return ("Blue giant", "10 million years")
        case (.massive, .giant): return ("Red supergiant", "1 million years")
        case (.massive, .ending): return ("Supernova!", "A few weeks")
        case (.massive, .remnant): return ("Neutron star", "Billions of years")
        }
    }

    private func configure(step: Int) {
        let times = [0.42, 0.42, 0, 0.3, 0.26]
        path = step == 4 ? .massive : .sunLike
        stage.path = path
        isPlaying = step >= 2
        stage.isPlaying = isPlaying
        stage.playUntil = step == 2 ? 0.42 : 1
        stage.time = times[min(step, times.count - 1)]
        if step == 1 { kind = .sunLike }
        stage.showcase = step == 1 ? .sunLike : nil

        let base = stage.defaultPose
        switch step {
        case 0: controller.setPose(yaw: base.yaw, pitch: base.pitch, distance: 1.0)
        case 1: controller.setPose(yaw: 0.7, pitch: 0.15, distance: 1.3)
        case 2: controller.setPose(yaw: -0.3, pitch: 0.2, distance: 2.4)
        case 3: controller.setPose(yaw: base.yaw, pitch: base.pitch, distance: base.distance)
        default: controller.setPose(yaw: 0.8, pitch: 0.25, distance: 3.0)
        }
    }
}

// MARK: - The life of a solar system

struct SolarLifeLessonView: View {
    @StateObject private var controller = StageController(stage: SolarLifeStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var isPlaying = false
    @State private var kind = SolarLifeStage.Kind.sunLike

    private var stage: SolarLifeStage { controller.stage as! SolarLifeStage }

    var body: some View {
        LessonScaffold(lesson: .solarLife, controller: controller, step: $step, arSubject: "the solar system") {
            if step >= 5 {
                VStack(spacing: 10) {
                    ChipPicker(items: SolarLifeStage.Kind.allCases, selection: $kind, tint: Theme.mint) { name(of: $0) }
                    HStack(spacing: 8) {
                        StatTile(label: "Star shines for", value: lifetime, symbol: "hourglass", tint: Theme.gold)
                        StatTile(label: "For its planets", value: outlook, symbol: "globe.americas.fill", tint: Theme.sky)
                    }
                }
            } else {
                TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                    lifeWidget(time: stage.time)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: isPlaying) { _, value in stage.isPlaying = value }
        .onChange(of: kind) { _, value in if step >= 5 { stage.showcase = value } }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func lifeWidget(time: Double) -> some View {
        VStack(spacing: 10) {
            HStack(spacing: 8) {
                StatTile(label: "Age of the Sun", value: ageText(time), symbol: "hourglass", tint: Theme.gold)
                StatTile(label: "What is happening", value: phaseText(time), symbol: "sparkles", tint: Theme.sky)
            }
            HStack(spacing: 12) {
                PlayButton(isPlaying: $isPlaying)
                VStack(spacing: 2) {
                    Slider(value: Binding(get: { time }, set: { stage.time = $0 }), in: 0...1)
                        .tint(Theme.mint)
                        .accessibilityLabel("Time in the life of the solar system")
                        .accessibilityValue(phaseText(time))
                    SliderScale(labels: ["Birth", "Today", "Red giant", "White dwarf"])
                }
            }
        }
    }

    private func ageText(_ time: Double) -> String {
        let years = SolarLifeStage.age(at: time)
        switch years {
        case ..<1e6: return "Just born"
        case ..<9.995e8: return String(format: "%.0f million years", years / 1e6)
        default: return String(format: "%.1f billion years", years / 1e9)
        }
    }

    private func phaseText(_ time: Double) -> String {
        switch SolarLifeStage.phase(at: time) {
        case .cloud: "Cloud of gas and dust"
        case .forming: "Planets are forming"
        case .young: "Steady sunshine"
        case .today: "Today"
        case .warming: "Sun grows brighter"
        case .dry: "Earth has no oceans"
        case .swelling: "The Sun swells up"
        case .giant: "Red giant"
        case .shedding: "Shedding its layers"
        case .dwarf: "White dwarf"
        }
    }

    private func name(of kind: SolarLifeStage.Kind) -> String {
        switch kind {
        case .redDwarf: "Red dwarf"
        case .sunLike: "Like the Sun"
        case .blueGiant: "Blue giant"
        }
    }

    private var lifetime: String {
        switch kind {
        case .redDwarf: "Trillions of years"
        case .sunLike: "10 billion years"
        case .blueGiant: "A few million years"
        }
    }

    private var outlook: String {
        switch kind {
        case .redDwarf: "Steady light for ages"
        case .sunLike: "Billions of calm years"
        case .blueGiant: "Barely time to form"
        }
    }

    private func configure(step: Int) {
        // Where each step starts on the timeline, the stretch it plays over and for how many seconds,
        // and whether it plays by itself.
        let today = SolarLifeStage.today
        let plans: [(time: Double, from: Double, until: Double, seconds: Double, plays: Bool)] = [
            (0, 0, 0.125, 10, true), (today, 0, 1, 32, false), (today, today, 0.5, 9, true),
            (0.5, 0.5, 0.745, 11, true), (0.7, 0.7, 1, 12, true), (today, 0, 1, 32, false),
        ]
        let plan = plans[min(step, plans.count - 1)]
        isPlaying = plan.plays
        stage.isPlaying = plan.plays
        stage.playFrom = plan.from
        stage.playUntil = plan.until
        stage.playSeconds = plan.seconds
        stage.time = plan.time
        if step >= 5 { kind = .sunLike }
        stage.showcase = step >= 5 ? .sunLike : nil

        let base = stage.defaultPose
        switch step {
        case 0: controller.setPose(yaw: 0.3, pitch: 0.6, distance: 2.5)
        case 1: controller.setPose(yaw: base.yaw, pitch: base.pitch, distance: base.distance)
        case 2: controller.setPose(yaw: 0.9, pitch: 0.6, distance: 1.25)
        case 3: controller.setPose(yaw: 0.2, pitch: 0.5, distance: 1.9)
        case 4: controller.setPose(yaw: -0.3, pitch: 0.6, distance: 3.4)
        default: controller.setPose(yaw: base.yaw, pitch: 0.55, distance: 2.4)
        }
    }
}

// MARK: - Black holes

struct BlackHoleLessonView: View {
    @StateObject private var controller = StageController(stage: BlackHoleStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var distance = 5.0

    private var stage: BlackHoleStage { controller.stage as! BlackHoleStage }

    var body: some View {
        LessonScaffold(lesson: .blackHole, controller: controller, step: $step, arSubject: "the black hole") {
            VStack(spacing: 10) {
                HStack(spacing: 8) {
                    if step == 2 {
                        StatTile(label: "Star's speed", value: distance < 1 ? "—" : String(format: "%.0f%% of light speed", speed * 100),
                                 symbol: "speedometer", tint: Theme.gold)
                        StatTile(label: "The star is", value: status, symbol: distance < 3 ? "exclamationmark.triangle.fill" : "checkmark.circle.fill",
                                 tint: distance < 3 ? Theme.rose : Theme.mint)
                    } else {
                        let facts = BlackHoleLessonView.facts[min(step, 4)]
                        StatTile(label: facts[0].0, value: facts[0].1, symbol: "circle.circle.fill", tint: Theme.gold)
                        StatTile(label: facts[1].0, value: facts[1].1, symbol: "lightbulb.fill", tint: Theme.sky)
                    }
                }
                if step == 2 {
                    VStack(spacing: 2) {
                        Slider(value: $distance, in: 0.8...7)
                            .tint(Theme.gold)
                            .accessibilityLabel("Distance of the star from the black hole")
                            .accessibilityValue(status)
                        SliderScale(labels: ["Inside", "Far away"])
                    }
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: distance, initial: true) { _, value in stage.starDistance = Float(value) }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private static let facts: [[(String, String)]] = [
        [("Escape speed", "Faster than light"), ("So it looks", "Completely black")],
        [("Made from", "A collapsed giant star"), ("Our Sun", "Too small to be one")],
        [("", ""), ("", "")],
        [("Disc heat", "Millions of degrees"), ("We find them by", "Their glowing gas")],
        [("First picture", "2019, galaxy M87"), ("Its mass", "6.5 billion Suns")],
    ]

    private var speed: Double {
        _ = distance
        return Double(stage.starSpeed)
    }

    private var status: String {
        distance < 1 ? "Gone for good" : distance < 3 ? "Being stretched!" : "In a safe orbit"
    }

    private func configure(step: Int) {
        stage.showStar = step == 2
        stage.showJets = step >= 3
        let base = stage.defaultPose
        switch step {
        case 0: controller.setPose(yaw: base.yaw, pitch: base.pitch, distance: base.distance)
        case 1: controller.setPose(yaw: 1.2, pitch: 0.3, distance: 1.2)
        case 2: controller.setPose(yaw: 0.2, pitch: 0.55, distance: 1.9)
        case 3: controller.setPose(yaw: -0.5, pitch: 0.4, distance: 1.9)
        default: controller.setPose(yaw: 0.9, pitch: 0.35, distance: 1.6)
        }
    }
}
