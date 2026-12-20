import RealityKit
import UIKit

// Atoms, molecules and the particle zoo.
// These are models: real atoms and particles are far too small to see, and nothing here is to scale.

private typealias Kit = QuantumKit

enum QuantumColour {
    nonisolated static let proton = SIMD3<Float>(0.95, 0.32, 0.3)
    nonisolated static let neutron = SIMD3<Float>(0.62, 0.66, 0.76)
    nonisolated static let electron = SIMD3<Float>(0.45, 0.78, 1)
    nonisolated static let upQuark = SIMD3<Float>(1, 0.6, 0.25)
    nonisolated static let downQuark = SIMD3<Float>(0.45, 0.85, 0.55)
    nonisolated static let gluon = SIMD3<Float>(0.95, 0.9, 0.45)
    nonisolated static let gold = SIMD3<Float>(1, 0.8, 0.3)
    nonisolated static let violet = SIMD3<Float>(0.62, 0.45, 1)
    nonisolated static let flash = SIMD3<Float>(1, 0.95, 0.8)
}

// MARK: - Atoms

enum Element: String, CaseIterable, Identifiable {
    case hydrogen, helium, carbon, oxygen
    var id: String { rawValue }
    var title: String { rawValue.capitalized }

    var protons: Int {
        switch self {
        case .hydrogen: 1
        case .helium: 2
        case .carbon: 6
        case .oxygen: 8
        }
    }

    var neutrons: Int { self == .hydrogen ? 0 : protons }
}

/// One atom: a nucleus, electrons on their shells, and the same electrons as a fuzzy cloud.
@MainActor
final class AtomModel {
    let group = Entity()
    let nucleus = Entity()
    let orbits = Entity()
    let cloud: ModelEntity
    private(set) var proton: Entity?
    private(set) var neutron: Entity?
    private(set) var electron: Entity?
    private var electrons: [(holder: Entity, radius: Float, start: Float, speed: Float)] = []

    init(stage: Stage, element: Element, nucleon: Float = 0.036, shells: [Float] = [0.3, 0.52], seed: UInt64 = 7) {
        // The nucleus: protons and neutrons packed into a ball.
        let protons = element.protons, neutrons = element.neutrons
        let count = protons + neutrons
        let reach = count > 1 ? nucleon * 1.02 * cbrt(Float(count)) : 0
        var protonsLeft = protons, neutronsLeft = neutrons
        for i in 0..<count {
            let isProton = neutronsLeft == 0 || (protonsLeft > 0 && i % 2 == 0)
            if isProton { protonsLeft -= 1 } else { neutronsLeft -= 1 }
            let mesh = Kit.ball(nucleon, isProton ? QuantumColour.proton : QuantumColour.neutron, shine: 0.5)
            let share = (Float(i) + 0.5) / Float(count)
            let z = 1 - 2 * share, flat = (1 - z * z).squareRoot(), angle = Float(i) * 2.39996
            mesh.position = SIMD3(flat * cos(angle), z, flat * sin(angle)) * (reach * cbrt(share))
            nucleus.addChild(mesh)
            if isProton { proton = mesh } else { neutron = mesh }
        }

        // Electrons: two fit on the first shell and eight on the second, two to a ring.
        var generator = SeededGenerator(seed: seed)
        func random() -> Float { Float(generator.next()) }
        func gauss() -> Float {
            let u = max(random(), 1e-6), v = random()
            return (-2 * log(u)).squareRoot() * cos(2 * .pi * v)
        }
        var points: [(position: SIMD3<Float>, size: Float)] = []
        var left = protons
        for (level, radius) in shells.enumerated() {
            let here = min(left, level == 0 ? 2 : 8)
            left -= here
            let rings = (here + 1) / 2
            for k in 0..<rings {
                let ring = Entity()
                let turn = Float(k) * .pi / Float(rings) + Float(level) * 0.6
                ring.orientation = simd_quatf(angle: level == 0 ? 0.45 : 1.05, axis: SIMD3(cos(turn), 0, sin(turn)))
                ring.addChild(ModelEntity(mesh: SceneAssets.tube(radius: radius, thickness: 0.0012),
                                          materials: [SceneAssets.glow(UIColor(white: 0.34, alpha: 1))]))
                for e in 0..<min(2, here - k * 2) {
                    let holder = Kit.group(Kit.ball(0.017, QuantumColour.electron, shine: 0.8),
                                           Kit.spark(stage, size: 0.1, QuantumColour.electron, strength: 0.75, falloff: 2.4))
                    ring.addChild(holder)
                    electrons.append((holder, radius, Float(e) * .pi + Float(k) * 1.3, (k % 2 == 1 ? -1 : 1) * 1.7 / Float(level + 1)))
                }
                orbits.addChild(ring)
            }
            for _ in 0..<(here > 0 ? 420 + 130 * here : 0) {
                let z = random() * 2 - 1, angle = random() * 2 * .pi, flat = (1 - z * z).squareRoot()
                let r = radius * max(0.12, 0.86 + 0.2 * gauss())
                points.append((SIMD3(flat * cos(angle), z, flat * sin(angle)) * r, 0.0042))
            }
        }
        var haze = SceneAssets.glow(UIColor(QuantumColour.electron), alpha: 0.6)
        haze.faceCulling = .none
        cloud = ModelEntity(mesh: SceneAssets.starCloud(points), materials: [haze])
        cloud.isEnabled = false
        electron = electrons.first?.holder
        for child in [nucleus, orbits, cloud] { group.addChild(child) }
    }

    func update(clock: Float) {
        for (holder, radius, start, speed) in electrons {
            let angle = start + speed * clock
            holder.position = SIMD3(cos(angle) * radius, 0, -sin(angle) * radius)
        }
        cloud.orientation = simd_quatf(angle: clock * 0.25, axis: SIMD3(0, 1, 0)) * simd_quatf(angle: clock * 0.11, axis: SIMD3(1, 0, 0))
    }
}

final class AtomStage: Stage {
    var element = Element.carbon { didSet { apply() } }
    /// Show the electrons as a cloud of where they are likely to be, instead of on rings.
    var cloudView = false { didSet { apply() } }
    var showNames = false { didSet { apply() } }
    /// Shrinks the nucleus towards its true, tiny share of the atom.
    var tinyNucleus = false

    private var atoms: [Element: AtomModel] = [:]
    private var names: [Element: [Entity]] = [:]
    private var electronNames: [Element: Entity] = [:]
    private var clock: Float = 0
    private var nucleusSize: Float = 1

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0.35, pitch: 0.3, distance: 2.2)
        labelScale = defaultPose.distance
        distanceRange = 0.2...4
        arScale = 0.45
        arLift = 0.45

        for element in Element.allCases {
            let atom = AtomModel(stage: self, element: element)
            var labels = [addLabel("Proton", size: 0.017, color: UIColor(SIMD3(1, 0.62, 0.6)), at: SIMD3(-0.13, 0.1, 0), to: atom.group)]
            if atom.neutron != nil {
                labels.append(addLabel("Neutron", size: 0.017, color: UIColor(SIMD3(0.8, 0.84, 0.94)), at: SIMD3(0.14, -0.1, 0), to: atom.group))
            }
            if let electron = atom.electron {
                electronNames[element] = addLabel("Electron", size: 0.017, color: UIColor(SIMD3(0.65, 0.87, 1)), at: SIMD3(0, 0.04, 0), to: electron)
            }
            root.addChild(atom.group)
            atoms[element] = atom
            names[element] = labels
        }
        apply()
    }

    private func apply() {
        for (kind, atom) in atoms {
            atom.group.isEnabled = kind == element
            atom.orbits.isEnabled = !cloudView
            atom.cloud.isEnabled = cloudView
            names[kind]?.forEach { $0.isEnabled = showNames }
            electronNames[kind]?.isEnabled = showNames && !cloudView
        }
    }

    override func update(dt: Float) {
        clock += dt
        nucleusSize = Kit.approach(nucleusSize, tinyNucleus ? 0.14 : 1, dt: dt, rate: 3)
        guard let atom = atoms[element] else { return }
        atom.nucleus.scale = SIMD3(repeating: nucleusSize)
        atom.nucleus.orientation = simd_quatf(angle: clock * 0.3, axis: SIMD3(0, 1, 0))
        atom.update(clock: clock)
    }
}

// MARK: - Molecules

enum Molecule: String, CaseIterable, Identifiable {
    case water, oxygen, carbonDioxide, methane
    var id: String { rawValue }

    fileprivate enum Kind {
        case hydrogen, oxygen, carbon

        var radius: Float {
            switch self {
            case .hydrogen: 0.042
            case .oxygen: 0.064
            case .carbon: 0.068
            }
        }

        var colour: SIMD3<Float> {
            switch self {
            case .hydrogen: SIMD3(0.96, 0.96, 0.98)
            case .oxygen: SIMD3(0.93, 0.26, 0.24)
            case .carbon: SIMD3(0.3, 0.31, 0.36)
            }
        }
    }

    fileprivate var atoms: [(kind: Kind, at: SIMD3<Float>)] {
        let bend: Float = 104.5 / 2 * .pi / 180, reach: Float = 0.17, corner: Float = 0.18 / Float(3).squareRoot()
        switch self {
        case .water:
            return [(.oxygen, SIMD3(0, 0.04, 0)), (.hydrogen, SIMD3(-reach * sin(bend), 0.04 - reach * cos(bend), 0)),
                    (.hydrogen, SIMD3(reach * sin(bend), 0.04 - reach * cos(bend), 0))]
        case .oxygen:
            return [(.oxygen, SIMD3(-0.09, 0, 0)), (.oxygen, SIMD3(0.09, 0, 0))]
        case .carbonDioxide:
            return [(.carbon, .zero), (.oxygen, SIMD3(-0.2, 0, 0)), (.oxygen, SIMD3(0.2, 0, 0))]
        case .methane:
            return [(.carbon, .zero), (.hydrogen, SIMD3(corner, corner, corner)), (.hydrogen, SIMD3(corner, -corner, -corner)),
                    (.hydrogen, SIMD3(-corner, corner, -corner)), (.hydrogen, SIMD3(-corner, -corner, corner))]
        }
    }

    /// From, to, and how many pairs of electrons are shared.
    fileprivate var bonds: [(Int, Int, Int)] {
        switch self {
        case .water: [(0, 1, 1), (0, 2, 1)]
        case .oxygen: [(0, 1, 2)]
        case .carbonDioxide: [(0, 1, 2), (0, 2, 2)]
        case .methane: [(0, 1, 1), (0, 2, 1), (0, 3, 1), (0, 4, 1)]
        }
    }
}

/// A ball-and-stick molecule.
@MainActor
final class MoleculeModel {
    let group = Entity()
    let sticks = Entity()
    let pairs = Entity()
    private(set) var atoms: [(mesh: ModelEntity, home: SIMD3<Float>)] = []
    private(set) var shared: [(sprite: ModelEntity, from: SIMD3<Float>, to: SIMD3<Float>, side: SIMD3<Float>, phase: Float)] = []

    init(stage: Stage, molecule: Molecule, electrons: Bool = false) {
        group.addChild(sticks)
        group.addChild(pairs)
        pairs.isEnabled = false
        for (kind, home) in molecule.atoms {
            let mesh = Kit.ball(kind.radius, kind.colour, shine: 0.5)
            mesh.position = home
            group.addChild(mesh)
            atoms.append((mesh, home))
        }
        for (a, b, order) in molecule.bonds {
            let from = atoms[a].home, to = atoms[b].home
            let along = simd_normalize(to - from)
            var side = simd_cross(along, SIMD3(0, 0, 1))
            if simd_length_squared(side) < 1e-4 { side = simd_cross(along, SIMD3(0, 1, 0)) }
            side = simd_normalize(side)
            for k in 0..<order {
                let offset = side * ((Float(k) - Float(order - 1) / 2) * 0.034)
                sticks.addChild(Kit.placeRod(Kit.rod(SIMD3(0.72, 0.74, 0.8), shine: 0.3), from: from + offset, to: to + offset, thickness: 0.012))
                guard electrons else { continue }
                // Each bond is a pair of electrons that the two atoms share.
                for e in 0..<2 {
                    let sprite = Kit.spark(stage, size: 0.055, QuantumColour.electron, strength: 1, falloff: 2.6, core: 0.7)
                    pairs.addChild(sprite)
                    shared.append((sprite, from + offset, to + offset, side, Float(e) * .pi + Float(k) * 1.1 + Float(a + b)))
                }
            }
        }
    }
}

/// Molecules one at a time, water coming together, a crowd of water molecules, and a piece of DNA.
final class MoleculeStage: Stage {
    enum Mode { case single, form, crowd, dna }
    enum Matter: String, CaseIterable, Identifiable {
        case ice, water, steam
        var id: String { rawValue }
        var title: String { rawValue.capitalized }
    }

    var mode = Mode.single { didSet { apply() } }
    var molecule = Molecule.water { didSet { apply() } }
    /// Show the shared electrons that make each bond.
    var showElectrons = false { didSet { apply() } }
    /// How the crowd of water molecules behaves.
    var state = Matter.water

    private var models: [Molecule: MoleculeModel] = [:]
    private let crowd = Entity()
    private var members: [(group: Entity, home: SIMD3<Float>, phase: SIMD3<Float>, pace: SIMD3<Float>, axis: SIMD3<Float>, rest: simd_quatf)] = []
    private let dna = Entity()
    private var clock: Float = 0
    private var spread: Float = 1
    private var wander: Float = 0.05
    private var drift: Float = 0
    private var tumble: Float = 0

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0.3, pitch: 0.2, distance: 1.5)
        labelScale = defaultPose.distance
        distanceRange = 0.3...4
        arScale = 0.5
        arLift = 0.4

        for molecule in Molecule.allCases {
            let model = MoleculeModel(stage: self, molecule: molecule, electrons: true)
            root.addChild(model.group)
            models[molecule] = model
        }

        // A crowd of water molecules, to show ice, water and steam.
        var generator = SeededGenerator(seed: 19)
        func random() -> Float { Float(generator.next()) }
        for x in -1...1 {
            for y in -1...1 {
                for z in -1...1 {
                    let group = MoleculeModel(stage: self, molecule: .water).group
                    group.scale = SIMD3(repeating: 0.5)
                    crowd.addChild(group)
                    let phase = SIMD3(random(), random(), random()) * 6.28
                    let pace = SIMD3(0.7 + random(), 0.7 + random(), 0.7 + random())
                    let axis = simd_normalize(SIMD3(random() - 0.5, random() - 0.5, random() - 0.5))
                    let rest = simd_quatf(angle: (x + y + z) % 2 != 0 ? 0.5 : -0.5, axis: SIMD3(0, 0, 1))
                    members.append((group, SIMD3(Float(x), Float(y), Float(z)) * 0.24, phase, pace, axis, rest))
                }
            }
        }
        root.addChild(crowd)

        // DNA: two twisting rails joined by pairs of coloured rungs.
        let rail = SIMD3<Float>(0.55, 0.62, 0.85)
        let rungs: [SIMD3<Float>] = [SIMD3(0.4, 0.85, 0.5), SIMD3(0.95, 0.4, 0.4), SIMD3(0.4, 0.65, 1), SIMD3(1, 0.8, 0.3)]
        var before: (SIMD3<Float>, SIMD3<Float>)?
        for i in 0..<24 {
            let angle = Float(i) * 0.52, y = (Float(i) - 11.5) * 0.05
            let a = SIMD3(cos(angle) * 0.16, y, sin(angle) * 0.16), b = SIMD3(-a.x, y, -a.z), middle = SIMD3<Float>(0, y, 0)
            for point in [a, b] {
                let bead = Kit.ball(0.027, rail, shine: 0.5)
                bead.position = point
                dna.addChild(bead)
            }
            let pair = Int(random() * 3.99), flip = pair % 2 == 1 ? pair - 1 : pair + 1
            dna.addChild(Kit.placeRod(Kit.rod(rungs[pair]), from: a, to: middle, thickness: 0.013))
            dna.addChild(Kit.placeRod(Kit.rod(rungs[flip]), from: middle, to: b, thickness: 0.013))
            if let before {
                dna.addChild(Kit.placeRod(Kit.rod(rail), from: before.0, to: a, thickness: 0.012))
                dna.addChild(Kit.placeRod(Kit.rod(rail), from: before.1, to: b, thickness: 0.012))
            }
            before = (a, b)
        }
        root.addChild(dna)
        apply()
    }

    private func apply() {
        let alone = mode == .single || mode == .form
        let shown = mode == .form ? Molecule.water : molecule
        for (kind, model) in models {
            model.group.isEnabled = alone && kind == shown
            model.pairs.isEnabled = showElectrons && mode == .single
        }
        crowd.isEnabled = mode == .crowd
        dna.isEnabled = mode == .dna
    }

    override func update(dt: Float) {
        clock += dt
        let t = clock
        if mode == .crowd {
            let (wide, roam, pace, turning): (Float, Float, Float, Float) = switch state {
            case .ice: (1, 0.006, 9, 0)
            case .water: (0.95, 0.05, 1.5, 1.3)
            case .steam: (2.3, 0.3, 1.6, 4)
            }
            spread = Kit.approach(spread, wide, dt: dt, rate: 3)
            wander = Kit.approach(wander, roam, dt: dt, rate: 3)
            drift += dt * pace
            tumble += dt * turning
            let settle = state == .ice ? Kit.approach(0, 1, dt: dt, rate: 4) : 0
            for member in members {
                let swing = SIMD3(sin(drift * member.pace.x + member.phase.x), sin(drift * member.pace.y + member.phase.y),
                                  sin(drift * member.pace.z + member.phase.z))
                member.group.position = member.home * spread + swing * wander
                if settle > 0 {
                    member.group.orientation = simd_slerp(member.group.orientation, member.rest, settle)
                } else {
                    member.group.orientation = simd_quatf(angle: tumble * (0.6 + member.pace.x * 0.4) + member.phase.x, axis: member.axis)
                }
            }
            crowd.orientation = simd_quatf(angle: t * 0.12, axis: SIMD3(0, 1, 0))
            return
        }
        if mode == .dna {
            dna.orientation = simd_quatf(angle: t * 0.5, axis: SIMD3(0, 1, 0))
            return
        }
        guard let model = models[mode == .form ? .water : molecule] else { return }
        // Coming together: three seconds to meet, two joined, one to drift apart again.
        let beat = t.truncatingRemainder(dividingBy: 6)
        let joined: Float = mode != .form ? 1 : beat < 3 ? Kit.ease(beat / 3) : beat < 5 ? 1 : 1 - Kit.ease(beat - 5)
        for (index, atom) in model.atoms.enumerated() {
            let away = index == 0 ? SIMD3<Float>(0, 0.3, 0) : simd_normalize(atom.home - model.atoms[0].home) * 0.5
            atom.mesh.position = atom.home + away * (1 - joined)
        }
        model.sticks.isEnabled = joined > 0.97
        model.group.orientation = simd_quatf(angle: mode == .form ? 0 : t * 0.4, axis: SIMD3(0, 1, 0))
        for item in model.shared {
            let along = 0.5 + 0.2 * sin(t * 2.6 + item.phase)
            item.sprite.position = Kit.mix(item.from, item.to, along) + item.side * (0.018 * cos(t * 2.6 + item.phase))
        }
    }
}

// MARK: - The particle zoo

/// The inside of a proton (up, up, down) or a neutron (up, down, down).
@MainActor
final class NucleonModel {
    let group = Entity()
    private var quarks: [ModelEntity] = []
    private var gluons: [ModelEntity] = []

    init(stage: Stage, proton: Bool, names: Bool = true) {
        let tint = proton ? SIMD3<Float>(1, 0.5, 0.45) : SIMD3<Float>(0.6, 0.68, 0.85)
        group.addChild(Kit.spark(stage, size: 0.75, tint, strength: 0.08, falloff: 2.2))
        for isUp in proton ? [true, true, false] : [true, false, false] {
            let mesh = Kit.ball(0.075, isUp ? QuantumColour.upQuark : QuantumColour.downQuark, shine: 0.6)
            group.addChild(mesh)
            quarks.append(mesh)
            if names {
                stage.addLabel(isUp ? "Up quark" : "Down quark", size: 0.016,
                               color: UIColor(isUp ? SIMD3(1, 0.78, 0.55) : SIMD3(0.7, 0.95, 0.75)), at: SIMD3(0, 1.6, 0), to: mesh)
            }
        }
        for _ in 0..<3 {
            let stick = Kit.rod(QuantumColour.gluon, shine: 0.2)
            group.addChild(stick)
            gluons.append(stick)
        }
    }

    func update(clock: Float) {
        for (i, mesh) in quarks.enumerated() {
            let n = Float(i), angle = n * 2.094 + clock * 0.5
            mesh.position = SIMD3(cos(angle) * 0.17 + 0.035 * sin(clock * 3.1 + n * 2),
                                  sin(angle) * 0.17 + 0.035 * sin(clock * 2.7 + n * 4),
                                  0.06 * sin(clock * 1.9 + n * 1.7))
        }
        for (i, stick) in gluons.enumerated() {
            Kit.placeRod(stick, from: quarks[i].position, to: quarks[(i + 1) % 3].position, thickness: 0.008 + 0.003 * sin(clock * 9 + Float(i) * 2))
        }
    }
}

/// Every kind of particle on the Standard Model chart.
enum Particle: String, CaseIterable, Identifiable {
    case up, charm, top, down, strange, bottom
    case electron, muon, tau, electronNeutrino, muonNeutrino, tauNeutrino
    case gluon, photon, z, w, higgs

    var id: String { rawValue }

    static let quarks: [Particle] = [.up, .charm, .top, .down, .strange, .bottom]

    /// The name written under it on the chart.
    var name: String {
        switch self {
        case .electronNeutrino, .muonNeutrino, .tauNeutrino: ""
        case .z, .w: rawValue.uppercased()
        default: rawValue.capitalized
        }
    }

    var isNeutrino: Bool { [.electronNeutrino, .muonNeutrino, .tauNeutrino].contains(self) }

    fileprivate var colour: SIMD3<Float> {
        switch self {
        case .up, .charm, .top: QuantumColour.upQuark
        case .down, .strange, .bottom: QuantumColour.downQuark
        case .electron, .muon, .tau: QuantumColour.electron
        case .electronNeutrino, .muonNeutrino, .tauNeutrino: SIMD3(0.82, 0.84, 0.92)
        case .gluon, .photon, .z, .w: SIMD3(1, 0.42, 0.58)
        case .higgs: QuantumColour.gold
        }
    }

    /// Drawn size: heavier particles are drawn bigger.
    fileprivate var size: Float {
        switch self {
        case .up, .down, .electron, .gluon, .photon: 0.042
        case .charm, .tau: 0.058
        case .top: 0.08
        case .strange, .muon: 0.05
        case .bottom: 0.062
        case .electronNeutrino, .muonNeutrino, .tauNeutrino: 0.03
        case .z: 0.068
        case .w: 0.066
        case .higgs: 0.074
        }
    }

    fileprivate static let columns: [Float] = [-0.5, -0.2, 0.1]
    fileprivate static let rows: [Float] = [0.44, 0.22, -0.1, -0.32]

    fileprivate var place: SIMD3<Float> {
        let index = Particle.allCases.firstIndex(of: self) ?? 0
        if self == .higgs { return SIMD3(0.78, 0.06, 0) }
        if index >= 12 { return SIMD3(0.46, Particle.rows[index - 12], 0) }
        return SIMD3(Particle.columns[index % 3], Particle.rows[index / 3], 0)
    }
}

/// Protons, neutrons and electrons; quarks; the whole chart of particles; and antimatter.
final class ParticleStage: Stage {
    enum Scene { case trio, inside, chart, antimatter }
    /// What is picked out on the chart.
    enum Pick: Equatable { case none, one(Particle), neutrinos }

    var scene = Scene.trio { didSet { apply() } }
    /// Whose inside to show.
    var showsProton = true { didSet { apply() } }
    var selected = Pick.none { didSet { apply() } }

    private let trio = Entity()
    private var famous: [Entity] = []
    private var protonInside: NucleonModel!
    private var neutronInside: NucleonModel!
    private let chart = Entity()
    private var balls: [Particle: ModelEntity] = [:]
    private var halos: [ModelEntity] = []
    private let twins = Entity()
    private var electron = Entity()
    private var positron = Entity()
    private var flash: ModelEntity!
    private var rays: [ModelEntity] = []
    private var clock: Float = 0

    override init() {
        super.init()
        defaultPose = CameraPose(yaw: 0, pitch: 0.08, distance: 2.0)
        labelScale = defaultPose.distance
        distanceRange = 0.4...5
        arScale = 0.5
        arLift = 0.45

        // Three famous particles side by side.
        let three: [(String, SIMD3<Float>, Float, Float, SIMD3<Float>)] = [
            ("Proton +", QuantumColour.proton, 0.11, -0.3, SIMD3(1, 0.62, 0.6)),
            ("Neutron", QuantumColour.neutron, 0.11, 0, SIMD3(0.8, 0.84, 0.94)),
            ("Electron −", QuantumColour.electron, 0.03, 0.27, SIMD3(0.65, 0.87, 1)),
        ]
        for (name, colour, radius, x, tint) in three {
            let holder = Kit.group(Kit.ball(radius, colour, shine: 0.5))
            holder.position.x = x
            if radius < 0.1 { holder.addChild(Kit.spark(self, size: 0.2, colour, strength: 0.6, falloff: 2.2)) }
            addLabel(name, size: 0.02, color: UIColor(tint), at: SIMD3(0, radius + 0.07, 0), to: holder)
            trio.addChild(holder)
            famous.append(holder)
        }

        // Inside a proton and inside a neutron.
        protonInside = NucleonModel(stage: self, proton: true)
        neutronInside = NucleonModel(stage: self, proton: false)

        // The chart of every kind of particle.
        chart.position = SIMD3(-0.14, -0.1, 0)      // centres the five columns
        for particle in Particle.allCases {
            let mesh = Kit.ball(particle.size, particle.colour, shine: 0.6)
            mesh.position = particle.place
            chart.addChild(mesh)
            balls[particle] = mesh
            if !particle.name.isEmpty {
                addLabel(particle.name, size: 0.014, at: particle.place - SIMD3(0, particle.size + 0.034, 0), to: chart)
            }
        }
        addLabel("3 kinds of neutrino", size: 0.014, at: SIMD3(Particle.columns[1], Particle.rows[3] - 0.07, 0), to: chart)
        addLabel("Quarks", size: 0.019, color: UIColor(SIMD3(1, 0.78, 0.55)), at: SIMD3(Particle.columns[1], 0.6, 0), to: chart)
        addLabel("Leptons", size: 0.019, color: UIColor(SIMD3(0.65, 0.87, 1)), at: SIMD3(Particle.columns[1], 0.045, 0), to: chart)
        addLabel("Forces", size: 0.019, color: UIColor(SIMD3(1, 0.66, 0.76)), at: SIMD3(0.46, 0.6, 0), to: chart)
        for _ in 0..<3 {
            let halo = Kit.spark(self, size: 0.3, SIMD3(1, 1, 1), strength: 0.55, falloff: 1.8)
            chart.addChild(halo)
            halos.append(halo)
        }

        // Matter meets antimatter.
        func twin(_ name: String, _ colour: SIMD3<Float>, _ tint: SIMD3<Float>) -> Entity {
            let holder = Kit.group(Kit.ball(0.05, colour, shine: 0.6), Kit.spark(self, size: 0.26, colour, strength: 0.6, falloff: 2.2))
            addLabel(name, size: 0.019, color: UIColor(tint), at: SIMD3(0, 0.12, 0), to: holder)
            twins.addChild(holder)
            return holder
        }
        electron = twin("Electron −", QuantumColour.electron, SIMD3(0.65, 0.87, 1))
        positron = twin("Positron +", SIMD3(1, 0.45, 0.6), SIMD3(1, 0.7, 0.8))
        flash = Kit.spark(self, size: 1, QuantumColour.flash, strength: 1, falloff: 2.2, core: 1.5)
        twins.addChild(flash)
        for _ in 0..<2 {
            let ray = Kit.spark(self, size: 0.2, SIMD3(1, 0.9, 0.45), strength: 1, falloff: 2.6, core: 1)
            twins.addChild(ray)
            rays.append(ray)
        }

        for child in [trio, protonInside.group, neutronInside.group, chart, twins] { root.addChild(child) }
        apply()
    }

    private func isPicked(_ particle: Particle) -> Bool {
        switch selected {
        case .none: false
        case .one(let one): one == particle
        case .neutrinos: particle.isNeutrino
        }
    }

    private func apply() {
        trio.isEnabled = scene == .trio
        protonInside.group.isEnabled = scene == .inside && showsProton
        neutronInside.group.isEnabled = scene == .inside && !showsProton
        chart.isEnabled = scene == .chart
        twins.isEnabled = scene == .antimatter
        let picked = Particle.allCases.filter(isPicked)
        for (i, halo) in halos.enumerated() {
            halo.isEnabled = i < picked.count
            guard i < picked.count else { continue }
            halo.position = picked[i].place
            halo.scale = SIMD3(repeating: picked[i].size * 5.5)
        }
    }

    override func update(dt: Float) {
        clock += dt
        let t = clock
        switch scene {
        case .trio:
            for (i, holder) in famous.enumerated() { holder.position.y = 0.012 * sin(t * 1.4 + Float(i) * 2) }
        case .inside:
            (showsProton ? protonInside : neutronInside)?.update(clock: t)
        case .chart:
            for particle in Particle.allCases {
                guard let ball = balls[particle] else { continue }
                let grow: Float = isPicked(particle) ? 1.3 + 0.08 * sin(t * 5) : 1
                ball.scale = SIMD3(repeating: Kit.approach(ball.scale.x, particle.size * grow, dt: dt, rate: 8))
            }
        case .antimatter:
            // Two seconds to meet, a flash, then two rays of light fly apart.
            let beat = t.truncatingRemainder(dividingBy: 5.5)
            let apart = 0.62 * (1 - Kit.ease(beat / 2))
            electron.position.x = -apart - 0.03
            positron.position.x = apart + 0.03
            electron.isEnabled = beat < 2
            positron.isEnabled = beat < 2
            let since = beat - 2
            flash.isEnabled = since > 0 && since < 0.9
            flash.scale = SIMD3(repeating: 0.3 + since * 1.2)
            Kit.setGlow(flash, 1 - since / 0.9)
            for (i, ray) in rays.enumerated() {
                ray.isEnabled = since > 0 && since < 2.6
                ray.position = SIMD3(0.32, 0.58, 0) * ((i == 1 ? -1 : 1) * since * 0.55)
            }
        }
    }
}
