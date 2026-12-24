import SwiftUI

/// App landing page: every science topic the app teaches.
struct HomeView: View {
    @State private var path: [Route] = HomeView.launchPath()

    /// Lets UI tests and screenshots open a screen directly:
    /// `-startRoute topic|universe|quantum|explorer|ar|quiz|universequiz|quantumquiz|<lesson>` where `<lesson>` is a `Lesson`
    /// raw value such as `orbit` or `blackHole` (optionally `-startStep 2`, `-startBody saturn`).
    /// `-startRoute spiritual` opens the Spiritual Science page and `-startRoute meditation` the meditation itself:
    /// with `-startStep 9` it offers to begin from the ninth chapter, with `-startTime 312` it opens paused at that second
    /// (add `-startPlaying YES` to set it running).
    private static func launchPath() -> [Route] {
        let solar = Route.topic(ScienceTopic.solarSystem.id)
        let universe = Route.topic(ScienceTopic.universe.id)
        let quantum = Route.topic(ScienceTopic.quantum.id)
        switch UserDefaults.standard.string(forKey: "startRoute") {
        case "topic": return [solar]
        case "universe": return [universe]
        case "explorer": return [solar, .explorer(.virtual)]
        case "ar": return [solar, .explorer(.ar)]
        case "quiz": return [solar, .quiz(.solarSystem)]
        case "universequiz": return [universe, .quiz(.universe)]
        case "quantum": return [quantum]
        case "quantumquiz": return [quantum, .quiz(.quantum)]
        case "spiritual": return [.topic(ScienceTopic.spiritual.id)]
        case "meditation":
            let step = UserDefaults.standard.integer(forKey: "startStep")
            let chapter = Meditation.chapters.indices.contains(step - 1) ? Meditation.chapters[step - 1].id : nil
            return [.topic(ScienceTopic.spiritual.id), .meditation(from: chapter)]
        case let name?: return Lesson(rawValue: name).map { [.topic($0.topic.id), .lesson($0)] } ?? []
        case nil: return []
        }
    }

    var body: some View {
        NavigationStack(path: $path) {
            ZStack {
                SpaceBackground()
                ScrollView {
                    VStack(alignment: .leading, spacing: 22) {
                        VStack(alignment: .leading, spacing: 6) {
                            Label("Science for Kids", systemImage: "sparkles")
                                .font(.rounded(14, .bold))
                                .foregroundStyle(Theme.gold)
                            Text("What shall we explore today?")
                                .font(.rounded(34, .heavy))
                                .foregroundStyle(.white)
                                .fixedSize(horizontal: false, vertical: true)
                            Text("Pick a topic to see it, play with it and learn how it works.")
                                .font(.rounded(16, .medium))
                                .foregroundStyle(Theme.secondaryText)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        .padding(.top, 28)

                        ForEach(ScienceTopic.allCases) { topic in
                            Button {
                                path.append(.topic(topic.id))
                            } label: {
                                TopicCard(topic: topic)
                            }
                            .buttonStyle(PressableStyle())
                        }

                        Label("More topics are on the way", systemImage: "hourglass")
                            .font(.rounded(13, .semibold))
                            .foregroundStyle(.white.opacity(0.45))
                            .frame(maxWidth: .infinity)
                            .padding(.top, 2)

                        Text("Planet and star imagery: Solar System Scope (CC BY 4.0).")
                            .font(.rounded(11, .medium))
                            .foregroundStyle(.white.opacity(0.35))
                            .multilineTextAlignment(.center)
                            .frame(maxWidth: .infinity)
                    }
                    .padding(.horizontal, 20)
                    .padding(.bottom, 28)
                    .frame(maxWidth: 640)
                    .frame(maxWidth: .infinity)
                }
                .scrollIndicators(.hidden)
            }
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: Route.self) { route in
                destination(for: route)
                    .toolbar(.hidden, for: .navigationBar)
            }
        }
    }

    @ViewBuilder
    private func destination(for route: Route) -> some View {
        switch route {
        case .topic(let id): TopicView(topic: ScienceTopic(rawValue: id) ?? .solarSystem, path: $path)
        case .explorer(let mode): ExplorerView(mode: mode)
        case .lesson(.orbit): OrbitLessonView()
        case .lesson(.rotation): RotationLessonView()
        case .lesson(.seasons): SeasonsLessonView()
        case .lesson(.magnet): MagneticFieldLessonView()
        case .lesson(.bigBang): BigBangLessonView()
        case .lesson(.galaxies): GalaxiesLessonView()
        case .lesson(.milkyWay): MilkyWayLessonView()
        case .lesson(.andromeda): AndromedaLessonView()
        case .lesson(.nebula): NebulaLessonView()
        case .lesson(.stars): StarsLessonView()
        case .lesson(.solarLife): SolarLifeLessonView()
        case .lesson(.blackHole): BlackHoleLessonView()
        case .lesson(.atoms): AtomsLessonView()
        case .lesson(.molecules): MoleculesLessonView()
        case .lesson(.particles): ParticlesLessonView()
        case .lesson(.higgs): HiggsLessonView()
        case .lesson(.darkMatter): DarkMatterLessonView()
        case .lesson(.entanglement): EntanglementLessonView()
        case .lesson(.timeDilation): TimeDilationLessonView()
        case .lesson(.accelerator): AcceleratorLessonView()
        case .lesson(.quantumUniverse): QuantumUniverseLessonView()
        case .quiz(let topic): QuizView(topic: topic)
        case .meditation(let from):
            MeditationView(from: from, at: UserDefaults.standard.string(forKey: "startTime").flatMap(Double.init),
                           play: UserDefaults.standard.bool(forKey: "startPlaying"))
        }
    }
}

private struct TopicCard: View {
    let topic: ScienceTopic

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            artwork
                .frame(height: 190)
                .frame(maxWidth: .infinity)
                .clipped()
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(topic.title)
                        .font(.rounded(24, .heavy))
                        .foregroundStyle(.white)
                    Spacer(minLength: 8)
                    Image(systemName: "arrow.right")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundStyle(.black)
                        .frame(width: 36, height: 36)
                        .background(Circle().fill(Theme.sunGradient))
                }
                Text(topic.summary)
                    .font(.rounded(15, .medium))
                    .foregroundStyle(Theme.secondaryText)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                HStack(spacing: 6) {
                    ForEach(topic.highlights, id: \.text) { item in
                        Label(item.text, systemImage: item.symbol)
                            .font(.rounded(12, .bold))
                            .foregroundStyle(.white.opacity(0.9))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 6)
                            .background(Capsule().fill(.white.opacity(0.1)))
                    }
                }
                .padding(.top, 2)
            }
            .padding(16)
        }
        .background {
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .fill(Color(red: 0.07, green: 0.07, blue: 0.2).opacity(0.85))
        }
        .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).strokeBorder(.white.opacity(0.14), lineWidth: 1))
        .shadow(color: topic.glow.opacity(0.25), radius: 22, y: 10)
    }

    private var artwork: some View {
        TopicArt(topic: topic)
            .background(
                RadialGradient(colors: [topic.glow.opacity(0.35), .clear],
                               center: .center, startRadius: 0, endRadius: 220)
            )
    }
}

#Preview {
    HomeView().preferredColorScheme(.dark)
}
