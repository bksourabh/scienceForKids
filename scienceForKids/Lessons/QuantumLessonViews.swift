import SwiftUI

/// A pill button that does something when pressed.
struct ActionButton: View {
    let title: String
    let symbol: String
    var tint: Color = Theme.sky
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 6) {
                Image(systemName: symbol).font(.system(size: 13, weight: .bold))
                Text(title).font(.rounded(13.5, .bold)).lineLimit(1)
            }
            .foregroundStyle(.black)
            .padding(.horizontal, 16)
            .frame(height: 44)
            .background(Capsule().fill(tint))
        }
        .buttonStyle(.plain)
    }
}

/// An on/off pill.
private struct TogglePill: View {
    let title: String
    let symbol: String
    @Binding var isOn: Bool
    var tint: Color = Theme.sky

    var body: some View {
        Button {
            isOn.toggle()
        } label: {
            HStack(spacing: 6) {
                Image(systemName: symbol).font(.system(size: 13, weight: .bold))
                Text(title).font(.rounded(13.5, .bold)).lineLimit(1).minimumScaleFactor(0.75)
            }
            .foregroundStyle(isOn ? Color.black : Color.white)
            .padding(.horizontal, 14)
            .frame(maxWidth: .infinity)
            .frame(height: 44)
            .background(Capsule().fill(isOn ? AnyShapeStyle(tint) : AnyShapeStyle(.white.opacity(0.09))))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}

/// A sentence about whatever is picked, with room for three lines so the panel does not jump.
private struct Fact: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.rounded(13.5, .bold))
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, minHeight: 52, alignment: .topLeading)
    }
}

/// Small grey caption.
private struct Caption: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.rounded(12.5, .semibold))
            .foregroundStyle(Theme.secondaryText)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - Atoms

struct AtomsLessonView: View {
    @StateObject private var controller = StageController(stage: AtomStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var element = Element.carbon
    @State private var cloud = true

    private var stage: AtomStage { controller.stage as! AtomStage }

    var body: some View {
        LessonScaffold(lesson: .atoms, controller: controller, step: $step, arSubject: "the atom") {
            switch step {
            case 0:
                HStack(spacing: 8) {
                    StatTile(label: "Kinds of atom", value: "118 known", symbol: "atom", tint: Theme.sky)
                    StatTile(label: "In a grown-up", value: "7 billion billion billion", symbol: "person.2.fill", tint: Theme.gold)
                }
            case 1:
                HStack(spacing: 8) {
                    StatTile(label: "Proton", value: "Positive +", symbol: "circle.circle", tint: Theme.rose)
                    StatTile(label: "Neutron", value: "No charge", symbol: "circle.circle", tint: Theme.violet)
                    StatTile(label: "Electron", value: "Negative −", symbol: "bolt.fill", tint: Theme.sky)
                }
            case 2:
                VStack(spacing: 10) {
                    ChipPicker(items: Element.allCases, selection: $element, tint: Theme.sky) { $0.title }
                    HStack(spacing: 8) {
                        StatTile(label: "Protons", value: "\(element.protons)", symbol: "circle.circle", tint: Theme.rose)
                        StatTile(label: "Neutrons", value: "\(element.neutrons)", symbol: "circle.circle", tint: Theme.violet)
                        StatTile(label: "Electrons", value: "\(element.protons)", symbol: "bolt.fill", tint: Theme.sky)
                    }
                }
            case 3:
                HStack(spacing: 8) {
                    StatTile(label: "The nucleus holds", value: "Over 99.9% of the weight", symbol: "scalemass.fill", tint: Theme.rose)
                    StatTile(label: "The rest is", value: "Mostly empty space", symbol: "arrow.up.left.and.arrow.down.right", tint: Theme.sky)
                }
            default:
                ChipPicker(items: [false, true], selection: $cloud, tint: Theme.sky) { $0 ? "Fuzzy cloud" : "Rings" }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: element) { _, value in stage.element = value }
        .onChange(of: cloud) { _, value in if step == 4 { stage.cloudView = value } }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func configure(step: Int) {
        element = .carbon
        stage.element = .carbon
        stage.showNames = step == 1
        stage.tinyNucleus = step == 3
        cloud = true
        stage.cloudView = step == 4
        let home = stage.defaultPose
        controller.setPose(yaw: home.yaw, pitch: step == 1 ? 0.2 : home.pitch, distance: step == 1 ? 1.9 : home.distance)
    }
}

// MARK: - Molecules

struct MoleculesLessonView: View {
    @StateObject private var controller = StageController(stage: MoleculeStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var molecule = Molecule.water
    @State private var showElectrons = true
    @State private var state = MoleculeStage.Matter.water

    private var stage: MoleculeStage { controller.stage as! MoleculeStage }

    var body: some View {
        LessonScaffold(lesson: .molecules, controller: controller, step: $step, arSubject: "the molecule") {
            switch step {
            case 0:
                HStack(spacing: 8) {
                    StatTile(label: "Water is written", value: "H₂O", symbol: "drop.fill", tint: Theme.sky)
                    StatTile(label: "Made of", value: "2 hydrogen + 1 oxygen", symbol: "atom", tint: Theme.mint)
                }
            case 1, 2:
                VStack(spacing: 10) {
                    ChipPicker(items: Molecule.allCases, selection: $molecule, tint: Theme.mint) { about($0).title }
                    if step == 1 {
                        HStack(spacing: 8) {
                            StatTile(label: "Written as", value: about(molecule).formula, symbol: "textformat", tint: Theme.mint)
                            StatTile(label: "Found in", value: about(molecule).found, symbol: "globe.americas.fill", tint: Theme.sky)
                        }
                    } else {
                        HStack(spacing: 8) {
                            StatTile(label: "Held by", value: about(molecule).bonds, symbol: "link", tint: Theme.gold)
                            TogglePill(title: "Shared electrons", symbol: "bolt.fill", isOn: $showElectrons, tint: Theme.sky)
                        }
                    }
                }
            case 3:
                VStack(spacing: 10) {
                    ChipPicker(items: MoleculeStage.Matter.allCases, selection: $state, tint: Theme.sky) { $0.title }
                    StatTile(label: "The molecules are", value: moving, symbol: "arrow.up.and.down.and.arrow.left.and.right", tint: Theme.sky)
                }
            default:
                HStack(spacing: 8) {
                    StatTile(label: "Shape", value: "Double helix", symbol: "waveform.path", tint: Theme.mint)
                    StatTile(label: "Can hold", value: "Billions of atoms", symbol: "atom", tint: Theme.gold)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: molecule) { _, value in stage.molecule = value }
        .onChange(of: showElectrons) { _, value in if step == 2 { stage.showElectrons = value } }
        .onChange(of: state) { _, value in stage.state = value }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func about(_ molecule: Molecule) -> (title: String, formula: String, found: String, bonds: String) {
        switch molecule {
        case .water: ("Water", "H₂O", "Rain, rivers and you", "2 single bonds")
        case .oxygen: ("Oxygen", "O₂", "Air we breathe in", "1 double bond")
        case .carbonDioxide: ("CO₂", "CO₂", "Air we breathe out", "2 double bonds")
        case .methane: ("Methane", "CH₄", "Cooking gas", "4 single bonds")
        }
    }

    private var moving: String {
        switch state {
        case .ice: "Locked in place"
        case .water: "Sliding past each other"
        case .steam: "Flying apart"
        }
    }

    private func configure(step: Int) {
        let modes: [MoleculeStage.Mode] = [.form, .single, .single, .crowd, .dna]
        stage.mode = modes[min(step, 4)]
        molecule = step == 2 ? .oxygen : .water
        stage.molecule = molecule
        showElectrons = true
        stage.showElectrons = step == 2
        state = .water
        stage.state = .water

        let home = stage.defaultPose
        switch step {
        case 0: controller.setPose(yaw: 0, pitch: 0.1, distance: 1.9)
        case 3: controller.setPose(yaw: 0.5, pitch: 0.3, distance: 2.6)
        case 4: controller.setPose(yaw: 0.3, pitch: 0.1, distance: 2.4)
        default: controller.setPose(yaw: home.yaw, pitch: home.pitch, distance: step == 2 ? 1.25 : home.distance)
        }
    }
}

// MARK: - The particle zoo

struct ParticlesLessonView: View {
    private enum Family: String, CaseIterable { case quarks, leptons }
    private enum Lepton: String, CaseIterable { case electron, muon, tau, neutrinos }

    @StateObject private var controller = StageController(stage: ParticleStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var proton = true
    @State private var family = Family.quarks
    @State private var quark = Particle.up
    @State private var lepton = Lepton.electron
    @State private var carrier = Particle.photon

    private var stage: ParticleStage { controller.stage as! ParticleStage }

    var body: some View {
        LessonScaffold(lesson: .particles, controller: controller, step: $step, arSubject: "the particles") {
            switch step {
            case 0:
                HStack(spacing: 8) {
                    StatTile(label: "Proton", value: "Heavy, +", symbol: "circle.circle", tint: Theme.rose)
                    StatTile(label: "Neutron", value: "Heavy, 0", symbol: "circle.circle", tint: Theme.violet)
                    StatTile(label: "Electron", value: "Light, −", symbol: "bolt.fill", tint: Theme.sky)
                }
            case 1:
                VStack(spacing: 10) {
                    ChipPicker(items: [true, false], selection: $proton, tint: Theme.gold) { $0 ? "Proton" : "Neutron" }
                    HStack(spacing: 8) {
                        StatTile(label: "Quarks inside", value: proton ? "Up, up, down" : "Up, down, down", symbol: "circle.grid.3x3.fill", tint: Theme.gold)
                        StatTile(label: "Held together by", value: "Gluons", symbol: "link", tint: Theme.mint)
                    }
                }
            case 2:
                VStack(spacing: 10) {
                    ChipPicker(items: Family.allCases, selection: $family, tint: Theme.violet) { $0.rawValue.capitalized }
                    if family == .quarks {
                        VStack(spacing: 6) {
                            ChipPicker(items: [Particle.up, .charm, .top], selection: $quark, tint: Theme.gold) { $0.name }
                            ChipPicker(items: [Particle.down, .strange, .bottom], selection: $quark, tint: Theme.gold) { $0.name }
                        }
                        Fact(text: about(quark))
                    } else {
                        ChipPicker(items: Lepton.allCases, selection: $lepton, tint: Theme.sky) { $0.rawValue.capitalized }
                        Fact(text: about(lepton))
                    }
                }
            case 3:
                VStack(spacing: 10) {
                    ChipPicker(items: [Particle.photon, .gluon, .w, .z, .higgs], selection: $carrier, tint: Theme.rose) { $0.name }
                    Fact(text: about(carrier))
                }
            default:
                HStack(spacing: 8) {
                    StatTile(label: "The electron's twin", value: "The positron", symbol: "arrow.left.arrow.right", tint: Theme.rose)
                    StatTile(label: "Found", value: "1932, Carl Anderson", symbol: "clock.arrow.circlepath", tint: Theme.gold)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: proton) { _, value in stage.showsProton = value }
        .onChange(of: family) { _, _ in pick() }
        .onChange(of: quark) { _, _ in pick() }
        .onChange(of: lepton) { _, _ in pick() }
        .onChange(of: carrier) { _, _ in pick() }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func about(_ particle: Particle) -> String {
        switch particle {
        case .up: "Up quark. There are two in every proton and one in every neutron."
        case .charm: "Charm quark. A heavier cousin of the up quark that lasts only an instant."
        case .top: "Top quark. The heaviest particle known: one weighs about as much as a whole atom of gold."
        case .down: "Down quark. There are two in every neutron and one in every proton."
        case .strange: "Strange quark. A heavier cousin of the down quark, first spotted in cosmic rays."
        case .bottom: "Bottom quark. A heavy cousin of the down quark, more than four times as heavy as a proton."
        case .photon: "Photon. A particle of light. It carries electricity and magnetism."
        case .gluon: "Gluon. It carries the strong force, which glues quarks together."
        case .w: "W particle. It carries the weak force, which can change one kind of particle into another."
        case .z: "Z particle. The partner of the W in the weak force, about 97 times heavier than a proton."
        case .higgs: "Higgs boson. A ripple in the field that gives particles their mass. The next lesson is all about it."
        default: ""
        }
    }

    private func about(_ lepton: Lepton) -> String {
        switch lepton {
        case .electron: "Electron. It carries electricity and makes the outside of every atom."
        case .muon: "Muon. Like an electron but about 207 times heavier. Muons rain down on us from space."
        case .tau: "Tau. The heaviest cousin of the electron, about 3,500 times heavier."
        case .neutrinos: "Neutrinos. Three ghostly kinds with almost no mass. About 100 trillion from the Sun pass through you every second."
        }
    }

    /// Light up whatever the pickers point at.
    private func pick() {
        switch step {
        case 2:
            if family == .quarks {
                stage.selected = .one(quark)
            } else {
                switch lepton {
                case .electron: stage.selected = .one(.electron)
                case .muon: stage.selected = .one(.muon)
                case .tau: stage.selected = .one(.tau)
                case .neutrinos: stage.selected = .neutrinos
                }
            }
        case 3: stage.selected = .one(carrier)
        default: stage.selected = .none
        }
    }

    private func configure(step: Int) {
        let scenes: [ParticleStage.Scene] = [.trio, .inside, .chart, .chart, .antimatter]
        stage.scene = scenes[min(step, 4)]
        proton = true
        stage.showsProton = true
        family = .quarks
        quark = .up
        lepton = .electron
        carrier = .photon
        pick()

        switch step {
        case 0: controller.setPose(yaw: 0, pitch: 0.08, distance: 1.9)
        case 1: controller.setPose(yaw: 0, pitch: 0.05, distance: 1.5)
        case 4: controller.setPose(yaw: 0, pitch: 0.1, distance: 2.1)
        default: controller.setPose(yaw: 0, pitch: 0.02, distance: 3.2)
        }
    }
}

// MARK: - The Higgs boson

struct HiggsLessonView: View {
    @StateObject private var controller = StageController(stage: HiggsStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var traveller = HiggsStage.Traveller.electron
    @State private var decay = HiggsStage.Decay.photons

    private var stage: HiggsStage { controller.stage as! HiggsStage }

    var body: some View {
        LessonScaffold(lesson: .higgs, controller: controller, step: $step, arSubject: "the Higgs field") {
            switch step {
            case 0:
                HStack(spacing: 8) {
                    StatTile(label: "The Higgs field is", value: "Everywhere", symbol: "water.waves", tint: Theme.sky)
                    StatTile(label: "Can we see it?", value: "No", symbol: "eye.slash.fill", tint: Theme.violet)
                }
            case 1:
                VStack(spacing: 10) {
                    ChipPicker(items: HiggsStage.Traveller.allCases, selection: $traveller, tint: Theme.gold) { $0.title }
                    HStack(spacing: 8) {
                        StatTile(label: "Feels the field", value: feels, symbol: "water.waves", tint: Theme.sky)
                        StatTile(label: "Mass", value: mass, symbol: "scalemass.fill", tint: Theme.gold)
                    }
                }
            case 2, 3:
                VStack(spacing: 10) {
                    if step == 3 {
                        ChipPicker(items: HiggsStage.Decay.allCases, selection: $decay, tint: Theme.sky) {
                            $0 == .photons ? "Two flashes of light" : "Four particles"
                        }
                    }
                    HStack(spacing: 8) {
                        TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                            StatTile(label: "What is happening", value: happening, symbol: "waveform.path.ecg", tint: Theme.gold)
                        }
                        ActionButton(title: "Smash protons", symbol: "bolt.fill", tint: Theme.gold) { stage.fire() }
                    }
                    if step == 3 {
                        Caption(text: "A real Higgs boson lasts less than a billionth of a trillionth of a second. This one is slowed down.")
                    }
                }
            default:
                HStack(spacing: 8) {
                    StatTile(label: "Predicted", value: "1964", symbol: "lightbulb.fill", tint: Theme.sky)
                    StatTile(label: "Found", value: "4 July 2012", symbol: "target", tint: Theme.gold)
                    StatTile(label: "Weighs", value: "133 protons", symbol: "scalemass.fill", tint: Theme.rose)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: traveller) { _, value in stage.traveller = value }
        .onChange(of: decay) { _, value in stage.decay = value }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private var feels: String {
        switch traveller {
        case .photon: "Not at all"
        case .electron: "A little"
        case .top: "A lot"
        }
    }

    private var mass: String {
        switch traveller {
        case .photon: "None"
        case .electron: "Tiny"
        case .top: "340,000 electrons"
        }
    }

    private var happening: String {
        switch stage.phase {
        case .approach: "Protons racing in"
        case .smash: "Smash!"
        case .higgs: "A Higgs boson"
        case .pieces: "It has broken apart"
        }
    }

    private func configure(step: Int) {
        let modes: [HiggsStage.Mode] = [.field, .mass, .make, .make, .portrait]
        stage.mode = modes[min(step, 4)]
        traveller = .electron
        stage.traveller = .electron
        decay = .photons
        stage.decay = .photons

        let home = stage.defaultPose
        switch step {
        case 1: controller.setPose(yaw: 0.25, pitch: 0.42, distance: 2.2)
        case 4: controller.setPose(yaw: 0.4, pitch: 0.35, distance: 2.3)
        default: controller.setPose(yaw: home.yaw, pitch: home.pitch, distance: home.distance)
        }
    }
}

// MARK: - Dark matter

struct DarkMatterLessonView: View {
    @StateObject private var controller = StageController(stage: DarkMatterStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var expected = false
    @State private var showHalo = true

    private var stage: DarkMatterStage { controller.stage as! DarkMatterStage }

    var body: some View {
        LessonScaffold(lesson: .darkMatter, controller: controller, step: $step, arSubject: "the galaxy") {
            switch step {
            case 0:
                HStack(spacing: 8) {
                    StatTile(label: "We can see", value: "Stars, gas and dust", symbol: "eye.fill", tint: Theme.gold)
                    StatTile(label: "Their gravity is", value: "Far too weak", symbol: "scalemass.fill", tint: Theme.violet)
                }
            case 1:
                VStack(spacing: 10) {
                    ChipPicker(items: [true, false], selection: $expected, tint: Theme.violet) { $0 ? "What we expected" : "What we see" }
                    HStack(spacing: 8) {
                        StatTile(label: "Star near the middle", value: "Fast", symbol: "gauge.with.needle.fill", tint: Theme.gold)
                        StatTile(label: "Star at the edge", value: expected ? "Slow" : "Just as fast!", symbol: "gauge.with.needle.fill", tint: Theme.violet)
                    }
                }
            case 2:
                VStack(spacing: 10) {
                    TogglePill(title: "Dark matter halo", symbol: "eye.fill", isOn: $showHalo, tint: Theme.violet)
                    HStack(spacing: 8) {
                        StatTile(label: "Dark matter is", value: "Invisible", symbol: "eye.slash.fill", tint: Theme.violet)
                        StatTile(label: "It holds stars in by", value: "Gravity", symbol: "arrow.down.to.line", tint: Theme.gold)
                    }
                }
            case 3:
                HStack(spacing: 8) {
                    StatTile(label: "The light is", value: "Bent by gravity", symbol: "water.waves", tint: Theme.gold)
                    StatTile(label: "This is called", value: "Gravitational lensing", symbol: "binoculars.fill", tint: Theme.violet)
                }
            default:
                HStack(spacing: 8) {
                    StatTile(label: "Stars and us", value: "5%", tint: Theme.gold)
                    StatTile(label: "Dark matter", value: "27%", tint: Theme.violet)
                    StatTile(label: "Dark energy", value: "68%", tint: Theme.sky)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: expected) { _, value in stage.expected = value }
        .onChange(of: showHalo) { _, value in if step == 2 { stage.showHalo = value } }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private func configure(step: Int) {
        stage.scene = step == 3 ? .lens : step == 4 ? .recipe : .galaxy
        stage.showMarkers = step == 1 || step == 2
        expected = false
        stage.expected = false
        showHalo = true
        stage.showHalo = step == 2

        let home = stage.defaultPose
        switch step {
        case 1: controller.setPose(yaw: 0.3, pitch: 0.95, distance: 2.3)
        case 2: controller.setPose(yaw: 0.3, pitch: 0.5, distance: 3.6)
        case 3: controller.setPose(yaw: 0, pitch: 0.12, distance: 3.4)
        case 4: controller.setPose(yaw: 0, pitch: 0, distance: 2.7)
        default: controller.setPose(yaw: home.yaw, pitch: home.pitch, distance: home.distance)
        }
    }
}

// MARK: - Entanglement

struct EntanglementLessonView: View {
    @StateObject private var controller = StageController(stage: EntanglementStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")

    private var stage: EntanglementStage { controller.stage as! EntanglementStage }

    var body: some View {
        LessonScaffold(lesson: .entanglement, controller: controller, step: $step, arSubject: "the particles") {
            switch step {
            case 0:
                HStack(spacing: 8) {
                    measureButton
                    TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                        HStack(spacing: 8) {
                            StatTile(label: "Up", value: "\(stage.ups)", symbol: "circle.circle", tint: Theme.gold)
                            StatTile(label: "Down", value: "\(stage.downs)", symbol: "circle.circle", tint: Theme.sky)
                        }
                    }
                }
            case 1:
                HStack(spacing: 8) {
                    StatTile(label: "The pair is", value: "Entangled", symbol: "arrow.left.arrow.right", tint: Theme.rose)
                    StatTile(label: "Each one alone", value: "Undecided", symbol: "circle.circle", tint: Theme.violet)
                }
            case 2, 3:
                HStack(spacing: 8) {
                    measureButton
                    TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                        HStack(spacing: 8) {
                            StatTile(label: "Left", value: name(stage.last?.left), tint: Theme.gold)
                            StatTile(label: "Right", value: name(stage.last?.right), tint: Theme.sky)
                            StatTile(label: "Linked", value: "\(stage.pairs) of \(stage.pairs)", tint: Theme.rose)
                        }
                    }
                }
            default:
                HStack(spacing: 8) {
                    StatTile(label: "Satellite", value: "Micius, 2017", symbol: "dot.radiowaves.left.and.right", tint: Theme.rose)
                    StatTile(label: "Used for", value: "Secret codes", symbol: "lock.fill", tint: Theme.violet)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private var measureButton: some View {
        ActionButton(title: "Measure", symbol: "eye.fill", tint: Theme.rose) { stage.measure() }
    }

    private func name(_ up: Bool?) -> String {
        guard let up else { return "?" }
        return up ? "Up" : "Down"
    }

    private func configure(step: Int) {
        stage.scene = step == 0 ? .single : step == 4 ? .satellite : .pair
        stage.autoEmit = step == 1
        stage.separation = step == 3 ? 0.75 : 0.42
        stage.clearCounts()

        let home = stage.defaultPose
        switch step {
        case 0: controller.setPose(yaw: 0.2, pitch: 0.12, distance: 1.5)
        case 3: controller.setPose(yaw: 0, pitch: 0.12, distance: 3.9)
        case 4: controller.setPose(yaw: 0, pitch: 0.1, distance: 3.7)
        default: controller.setPose(yaw: home.yaw, pitch: home.pitch, distance: home.distance)
        }
    }
}

// MARK: - Time dilation

struct TimeDilationLessonView: View {
    @StateObject private var controller = StageController(stage: TimeStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var position = 0.3

    private var stage: TimeStage { controller.stage as! TimeStage }

    var body: some View {
        LessonScaffold(lesson: .timeDilation, controller: controller, step: $step, arSubject: "the clocks") {
            switch step {
            case 0:
                HStack(spacing: 8) {
                    StatTile(label: "Worked out by", value: "Albert Einstein", symbol: "lightbulb.fill", tint: Theme.gold)
                    StatTile(label: "A moving clock", value: "Ticks slower", symbol: "stopwatch.fill", tint: Theme.sky)
                }
            case 1:
                VStack(spacing: 10) {
                    HStack(spacing: 8) {
                        StatTile(label: "Rocket speed", value: percent, symbol: "paperplane.fill", tint: Theme.ember)
                        StatTile(label: "One hour on Earth is", value: onBoard, symbol: "stopwatch.fill", tint: Theme.sky)
                    }
                    VStack(spacing: 2) {
                        Slider(value: $position, in: 0...1)
                            .tint(Theme.sky)
                            .accessibilityLabel("The rocket's speed")
                            .accessibilityValue(percent)
                        SliderScale(labels: ["Standing still", "Half", "Almost light speed"])
                    }
                }
            case 2:
                TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                    twins(trip: stage.trip)
                }
            case 3:
                HStack(spacing: 8) {
                    StatTile(label: "Stronger gravity", value: "Slower clock", symbol: "arrow.down.to.line", tint: Theme.mint)
                    StatTile(label: "The difference here", value: "Made much bigger", symbol: "arrow.up.left.and.arrow.down.right", tint: Theme.gold)
                }
            default:
                VStack(spacing: 10) {
                    HStack(spacing: 8) {
                        StatTile(label: "Speed", value: "Lose 7", symbol: "paperplane.fill", tint: Theme.ember)
                        StatTile(label: "Gravity", value: "Gain 45", symbol: "arrow.down.to.line", tint: Theme.mint)
                        StatTile(label: "In total", value: "Gain 38", symbol: "stopwatch.fill", tint: Theme.sky)
                    }
                    Caption(text: "Counted in millionths of a second each day.")
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: position) { _, value in stage.speed = speed(at: value) }
        .onAppear { controller.verticalBias = 0.2 }
    }

    /// The slider is squeezed towards the top so the last part of it covers 90% to 99.9% of light speed.
    private func speed(at position: Double) -> Float { Float(1 - pow(10, -3 * position)) }

    private var percent: String {
        let speed = Double(speed(at: position))
        return (speed < 0.99 ? "\(Int((speed * 100).rounded()))" : String(format: "%.1f", speed * 100)) + "% of light speed"
    }

    private var onBoard: String {
        let minutes = 60 / Double(TimeStage.stretch(at: speed(at: position)))
        return (minutes >= 10 ? "\(Int(minutes.rounded()))" : String(format: "%.1f", minutes)) + " minutes on board"
    }

    private func twins(trip: Double) -> some View {
        VStack(spacing: 10) {
            HStack(spacing: 8) {
                StatTile(label: "Twin on Earth", value: String(format: "%.1f years old", 10 + trip * 10), symbol: "globe.americas.fill", tint: Theme.sky)
                StatTile(label: "Twin on the rocket", value: String(format: "%.1f years old", 10 + trip), symbol: "paperplane.fill", tint: Theme.ember)
            }
            HStack(spacing: 12) {
                PlayButton(isPlaying: Binding(get: { stage.isPlaying }, set: { playing in
                    if playing && stage.trip >= 1 { stage.trip = 0 }
                    stage.isPlaying = playing
                }))
                VStack(spacing: 2) {
                    Slider(value: Binding(get: { trip }, set: { stage.trip = $0 }), in: 0...1)
                        .tint(Theme.sky)
                        .accessibilityLabel("The trip")
                    SliderScale(labels: ["Leaving", "At the star", "Home again"])
                }
            }
        }
    }

    private func configure(step: Int) {
        let scenes: [TimeStage.Scene] = [.clocks, .clocks, .trip, .gravity, .satellites]
        stage.scene = scenes[min(step, 4)]
        position = step == 0 ? 0.3 : 0.12
        stage.speed = speed(at: position)
        stage.trip = 0
        stage.isPlaying = step == 2

        switch step {
        case 2: controller.setPose(yaw: 0, pitch: 0.08, distance: 3.7)
        case 3: controller.setPose(yaw: 0, pitch: 0.1, distance: 4.2)
        case 4: controller.setPose(yaw: 0.4, pitch: 0.35, distance: 3.7)
        default: controller.setPose(yaw: 0, pitch: 0.1, distance: 3.1)
        }
    }
}

// MARK: - Particle accelerators

struct AcceleratorLessonView: View {
    @StateObject private var controller = StageController(stage: AcceleratorStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var power = 0.3

    private var stage: AcceleratorStage { controller.stage as! AcceleratorStage }

    var body: some View {
        LessonScaffold(lesson: .accelerator, controller: controller, step: $step, arSubject: "the collider") {
            switch step {
            case 0:
                HStack(spacing: 8) {
                    StatTile(label: "The ring is", value: "27 km around", symbol: "ruler.fill", tint: Theme.sky)
                    StatTile(label: "Buried", value: "About 100 m deep", symbol: "square.3.layers.3d", tint: Theme.gold)
                }
            case 1:
                VStack(spacing: 10) {
                    HStack(spacing: 8) {
                        StatTile(label: "Share of light speed", value: percent, symbol: "gauge.with.needle.fill", tint: Theme.ember)
                        StatTile(label: "Laps each second", value: laps, symbol: "arrow.triangle.2.circlepath", tint: Theme.sky)
                    }
                    VStack(spacing: 2) {
                        Slider(value: $power, in: 0...1)
                            .tint(Theme.ember)
                            .accessibilityLabel("Power")
                            .accessibilityValue(percent)
                        SliderScale(labels: ["Just started", "Full power"])
                    }
                }
            case 2:
                HStack(spacing: 8) {
                    collideButton
                    StatTile(label: "Real ring", value: "1 billion a second", symbol: "waveform.path.ecg", tint: Theme.ember)
                    TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                        StatTile(label: "Watched", value: "\(stage.collisions) \(stage.collisions == 1 ? "collision" : "collisions")", symbol: "sparkles", tint: Theme.gold)
                    }
                }
            case 3:
                VStack(spacing: 10) {
                    HStack(spacing: 8) {
                        StatTile(label: "Tracker", value: "Draws paths", tint: Theme.sky)
                        StatTile(label: "Calorimeter", value: "Stops particles", tint: Theme.gold)
                        StatTile(label: "Muon layer", value: "Catches muons", tint: Theme.mint)
                    }
                    collideButton
                }
            default:
                HStack(spacing: 8) {
                    StatTile(label: "In the world", value: "About 30,000", symbol: "globe.americas.fill", tint: Theme.sky)
                    StatTile(label: "Invented at CERN", value: "The Web, 1989", symbol: "network", tint: Theme.gold)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: power) { _, value in stage.power = Float(value) }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private var collideButton: some View {
        ActionButton(title: "Collide", symbol: "bolt.fill", tint: Theme.ember) { stage.collide() }
    }

    /// At full power the protons are 0.0000009% short of the speed of light.
    private var speed: Double { 1 - pow(10, -(0.5 + 7.55 * power)) }

    private var percent: String {
        let places = max(0, Int((0.5 + 7.55 * power).rounded(.up)) - 2)
        let shown = (speed * pow(10, Double(places + 2))).rounded(.down) / pow(10, Double(places))
        return String(format: "%.\(places)f%%", shown)
    }

    private var laps: String { Int((11245 * speed).rounded()).formatted(.number.grouping(.automatic)) }

    private func configure(step: Int) {
        stage.scene = step == 2 || step == 3 ? .collision : .ring
        stage.showDetector = step == 3
        stage.collisions = 0
        power = step == 1 ? 0.15 : 0.3
        stage.power = Float(power)

        let home = stage.defaultPose
        switch step {
        case 1: controller.setPose(yaw: 0.5, pitch: 0.8, distance: 3.1)
        case 2: controller.setPose(yaw: 0.55, pitch: 0.2, distance: 2.3)
        case 3: controller.setPose(yaw: 1.3, pitch: 0.1, distance: 3.4)
        default: controller.setPose(yaw: home.yaw, pitch: home.pitch, distance: home.distance)
        }
    }
}

// MARK: - From quarks to the cosmos

struct QuantumUniverseLessonView: View {
    @StateObject private var controller = StageController(stage: QuantumUniverseStage())
    @State private var step = UserDefaults.standard.integer(forKey: "startStep")
    @State private var level = 0.0

    private var stage: QuantumUniverseStage { controller.stage as! QuantumUniverseStage }

    private static let rungs: [(name: String, wide: String)] = [
        ("A quark", "Too small to measure"), ("A proton", "0.000000000000002 m"), ("A carbon atom", "0.0000000001 m"),
        ("A water molecule", "0.0000000003 m"), ("Planet Earth", "12,742 km"), ("A star: the Sun", "1.4 million km"),
        ("A galaxy", "100,000 light-years"),
    ]
    /// What the universe holds, and how long after the Big Bang, as the early universe cools.
    private static let ages: [(holds: String, when: String)] = [
        ("Free quarks", "Under a millionth of a second"), ("Protons and neutrons", "Millionths of a second"),
        ("The first nuclei", "A few minutes"), ("The first atoms", "380,000 years"),
    ]

    var body: some View {
        LessonScaffold(lesson: .quantumUniverse, controller: controller, step: $step, arSubject: "the scene") {
            switch step {
            case 0:
                VStack(spacing: 10) {
                    HStack(spacing: 8) {
                        StatTile(label: "You are looking at", value: rung.name, symbol: "eye.fill", tint: Theme.violet)
                        StatTile(label: "About this wide", value: rung.wide, symbol: "ruler.fill", tint: Theme.gold)
                    }
                    VStack(spacing: 2) {
                        Slider(value: $level, in: 0...6, step: 1)
                            .tint(Theme.violet)
                            .accessibilityLabel("Size")
                            .accessibilityValue(rung.name)
                        SliderScale(labels: ["Smallest", "Atom", "Earth", "Biggest"])
                    }
                }
            case 1, 2:
                TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { _ in
                    early(time: stage.time)
                }
            case 3:
                HStack(spacing: 8) {
                    StatTile(label: "From the Big Bang", value: "Hydrogen and helium", symbol: "sparkles", tint: Theme.gold)
                    StatTile(label: "Made in stars", value: "Carbon, oxygen, iron", symbol: "star.fill", tint: Theme.ember)
                }
            default:
                HStack(spacing: 8) {
                    StatTile(label: "Age of the universe", value: "13.8 billion years", symbol: "clock.arrow.circlepath", tint: Theme.violet)
                    StatTile(label: "Still to be explained", value: "Most of it!", symbol: "lightbulb.fill", tint: Theme.gold)
                }
            }
        }
        .onChange(of: step, initial: true) { _, value in configure(step: value) }
        .onChange(of: level) { _, value in stage.level = Int(value.rounded()) }
        .onAppear { controller.verticalBias = 0.2 }
    }

    private var rung: (name: String, wide: String) {
        QuantumUniverseLessonView.rungs[min(max(Int(level.rounded()), 0), 6)]
    }

    private func early(time: Double) -> some View {
        let age = QuantumUniverseLessonView.ages[min(3, Int(time.rounded()))]
        return VStack(spacing: 10) {
            HStack(spacing: 8) {
                StatTile(label: "The universe holds", value: age.holds, symbol: "circle.grid.3x3.fill", tint: Theme.gold)
                StatTile(label: "After the Big Bang", value: age.when, symbol: "clock.arrow.circlepath", tint: Theme.violet)
            }
            HStack(spacing: 12) {
                PlayButton(isPlaying: Binding(get: { stage.isPlaying }, set: { stage.isPlaying = $0 }))
                VStack(spacing: 2) {
                    Slider(value: Binding(get: { time }, set: { stage.time = $0 }), in: 0...3)
                        .tint(Theme.gold)
                        .accessibilityLabel("Time since the Big Bang")
                        .accessibilityValue(age.holds)
                    SliderScale(labels: ["Quark soup", "Protons", "Nuclei", "Atoms"])
                }
            }
        }
    }

    private func configure(step: Int) {
        let scenes: [QuantumUniverseStage.Scene] = [.scale, .early, .early, .stars, .puzzles]
        stage.scene = scenes[min(step, 4)]
        level = 0
        stage.level = 0
        stage.playFrom = step == 2 ? 1 : 0
        stage.playUntil = step == 2 ? 3 : 1
        stage.time = stage.playFrom
        stage.isPlaying = step == 1 || step == 2

        let home = stage.defaultPose
        switch step {
        case 0: controller.setPose(yaw: home.yaw, pitch: home.pitch, distance: 1.9)
        case 3: controller.setPose(yaw: 0, pitch: 0.1, distance: 3.4)
        case 4: controller.setPose(yaw: 0.2, pitch: 0.3, distance: 2.5)
        default: controller.setPose(yaw: 0, pitch: 0.1, distance: 2.5)
        }
    }
}
