import SwiftUI

/// Runs the guided meditation: keeps the film, the voice and the words on the screen in step.
@MainActor
final class MeditationPlayer: ObservableObject {
    enum Phase {
        /// The opening card is showing.
        case ready
        case playing
        case paused
        /// The film has ended and the closing card is showing.
        case done
    }

    @Published private(set) var phase = Phase.ready
    /// The line being spoken, to show on the screen.
    @Published private(set) var caption: String?
    @Published private(set) var chapter: Meditation.Chapter
    /// Whole seconds of the film played so far, for the chapter bar and the clock.
    @Published private(set) var seconds = 0
    /// A colour drawn over the whole picture as it passes from one world to the next.
    @Published private(set) var veil = Color.black
    @Published private(set) var veilOpacity = 0.0
    /// True when the buttons have faded away to leave only the picture.
    @Published private(set) var quiet = false

    let stage = MeditationStage()
    let controller: StageController
    /// Where Begin starts from.
    let first: Meditation.Chapter

    /// The moment of the film shown behind the opening card: the meditator sitting in the room.
    private static let preview = 16.0
    /// Seconds without a touch before the buttons fade away while the film plays.
    private static let quietAfter = 3.5

    private var lineKey: String?
    private var cuts = -1
    private var lastTouch = Date()
    private var veilColour = SIMD3<Float>(repeating: -1)

    /// `from` is the id of the chapter to begin from; `at` opens the film at that second instead, paused unless `play` is set.
    init(from: String?, at: Double?, play: Bool = false) {
        first = Meditation.chapter(id: from) ?? Meditation.chapters[0]
        chapter = first
        controller = StageController(stage: stage)
        controller.verticalBias = 0
        controller.gesturesEnabled = false
        stage.time = MeditationPlayer.preview
        if let at {
            stage.time = at
            phase = .paused
            if play { setPhase(.playing) }
        }
        controller.onTick = { [weak self] _ in self?.tick() }
    }

    var isPlaying: Bool { phase == .playing }

    // MARK: Controls

    func begin() {
        seek(to: first.start, play: true)
    }

    /// Go to a second of the film; `play` starts it running from there (nil keeps it as it is).
    func seek(to time: Double, play: Bool? = nil) {
        let playing = play ?? isPlaying
        Narrator.shared.stop()
        stage.time = time
        lineKey = nil
        setPhase(playing ? .playing : .paused)
    }

    func toggle() {
        switch phase {
        case .playing: pause()
        case .paused:
            Narrator.shared.resume()
            setPhase(.playing)
        case .ready, .done: break
        }
    }

    func pause() {
        guard phase == .playing else { return }
        Narrator.shared.pause()
        setPhase(.paused)
    }

    /// Move to the next chapter (1) or back (-1). Back first returns to the start of this chapter.
    func skip(_ delta: Int) {
        guard phase == .playing || phase == .paused else { return }
        let now = Meditation.chapter(at: stage.time)
        if delta < 0 && stage.time - now.start > 3 {
            seek(to: now.start)
        } else if Meditation.chapters.indices.contains(now.index + delta) {
            seek(to: Meditation.chapters[now.index + delta].start)
        }
    }

    /// Read the line on the screen again (the speaker button).
    func readLine() {
        if let now = Meditation.line(at: stage.time) { Narrator.shared.say(now.line.text) }
    }

    /// A tap on the picture: bring the buttons back if they are hidden, otherwise pause or play.
    func tapped() {
        if quiet {
            touched()
        } else {
            toggle()
        }
    }

    func touched() {
        lastTouch = Date()
        if quiet { quiet = false }
    }

    /// Leaving the screen.
    func close() {
        Narrator.shared.stop()
        stage.isPlaying = false
        UIApplication.shared.isIdleTimerDisabled = false
    }

    private func setPhase(_ next: Phase) {
        phase = next
        stage.isPlaying = next == .playing
        lineKey = nil
        // Keep the screen awake while the film plays.
        UIApplication.shared.isIdleTimerDisabled = next == .playing
        touched()
    }

    // MARK: Every frame

    private func tick() {
        // Camera: glide, or jump when the picture has cut to another set.
        let pose = stage.pose
        controller.setPose(yaw: pose.yaw, pitch: pose.pitch, distance: pose.distance)
        if stage.cuts != cuts {
            cuts = stage.cuts
            controller.snapPose()
        }

        let alpha = phase == .ready ? 0 : Double((stage.veil.alpha * 50).rounded() / 50)
        if alpha != veilOpacity { veilOpacity = alpha }
        if alpha > 0, stage.veil.colour != veilColour {
            veilColour = stage.veil.colour
            veil = Color(red: Double(veilColour.x), green: Double(veilColour.y), blue: Double(veilColour.z))
        }

        // Words: show the line being spoken, and say it as it starts.
        let time = stage.time
        let now = Meditation.line(at: time)
        let key = now.map { "\($0.chapter.id)/\($0.index)" } ?? ""
        if key != lineKey {
            lineKey = key
            caption = phase == .ready ? nil : now?.line.text
            if let now, phase == .playing, time - now.start < 1 { Narrator.shared.say(now.line.text) }
        }

        // Before the film starts, name the chapter it will start from.
        let current = phase == .ready ? first : Meditation.chapter(at: time)
        if current.id != chapter.id { chapter = current }
        if Int(time) != seconds { seconds = Int(time) }

        if phase == .playing && stage.finished {
            Narrator.shared.stop()
            setPhase(.done)
        }
        let hide = phase == .playing && Date().timeIntervalSince(lastTouch) > MeditationPlayer.quietAfter
        if hide != quiet { quiet = hide }
    }
}

/// The guided meditation: a film with a voice, the words on the screen and a chapter bar.
/// The website's copy is docs/js/ui/meditation.js.
struct MeditationView: View {
    @StateObject private var player: MeditationPlayer
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase

    init(from: String? = nil, at: Double? = nil, play: Bool = false) {
        _player = StateObject(wrappedValue: MeditationPlayer(from: from, at: at, play: play))
    }

    var body: some View {
        ZStack {
            StageView(controller: player.controller)
                .ignoresSafeArea()
                .accessibilityLabel("Animated picture of the meditation. The words spoken appear below it.")
            player.veil
                .opacity(player.veilOpacity)
                .ignoresSafeArea()
                .allowsHitTesting(false)
            // The picture is a film: a tap pauses or plays it, and it cannot be dragged.
            Color.clear
                .contentShape(Rectangle())
                .onTapGesture { player.tapped() }
                .accessibilityHidden(true)

            VStack(spacing: 10) {
                topBar
                Spacer(minLength: 0)
                if let caption = player.caption {
                    Text(caption)
                        .font(.rounded(19, .bold))
                        .foregroundStyle(.white)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.horizontal, 18)
                        .padding(.vertical, 10)
                        .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(Color(red: 0.03, green: 0.04, blue: 0.12).opacity(0.55)))
                        .frame(maxWidth: 640)
                        .padding(.horizontal, 14)
                        .id(caption)
                        .transition(.opacity)
                        .allowsHitTesting(false)
                }
                if player.phase == .playing || player.phase == .paused {
                    controls
                }
            }
            .padding(.bottom, 8)
            .animation(.easeInOut(duration: 0.8), value: player.caption)

            if player.phase == .ready { startCard.transition(.scale(scale: 0.94).combined(with: .opacity)) }
            if player.phase == .done { endCard.transition(.scale(scale: 0.94).combined(with: .opacity)) }
        }
        .animation(.easeInOut(duration: 0.6), value: player.quiet)
        .animation(.easeInOut(duration: 0.35), value: player.phase)
        .persistentSystemOverlays(player.quiet ? .hidden : .automatic)
        .onChange(of: scenePhase) { _, phase in
            if phase != .active { player.pause() }
        }
        .onDisappear { player.close() }
    }

    private var topBar: some View {
        HStack(spacing: 10) {
            CircleButton(symbol: "chevron.left", label: "Back") { dismiss() }
            VStack(alignment: .leading, spacing: 1) {
                Text("\(player.chapter.index + 1) of \(Meditation.chapters.count) · \(player.chapter.title)".uppercased())
                    .font(.rounded(11, .bold))
                    .kerning(0.8)
                    .foregroundStyle(Theme.gold)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                Text(Meditation.title)
                    .font(.rounded(18, .bold))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            .shadow(color: .black.opacity(0.8), radius: 5)
            Spacer(minLength: 4)
            NarrationButton(size: 44) { player.readLine() }
                .background(Circle().fill(Theme.deep.opacity(0.6)))
        }
        .padding(.horizontal, 16)
        .padding(.top, 6)
        .opacity(player.quiet ? 0 : 1)
        .allowsHitTesting(!player.quiet)
    }

    private var controls: some View {
        HStack(spacing: 12) {
            CircleButton(symbol: player.isPlaying ? "pause.fill" : "play.fill", label: player.isPlaying ? "Pause" : "Play", prominent: true) {
                player.toggle()
            }
            ChapterBar(player: player)
            Text(clock(Meditation.total - Double(player.seconds)))
                .font(.rounded(13, .bold))
                .monospacedDigit()
                .foregroundStyle(Theme.secondaryText)
                .accessibilityLabel("\(clock(Meditation.total - Double(player.seconds))) left")
        }
        .padding(.leading, 8)
        .padding(.trailing, 16)
        .padding(.vertical, 8)
        .background {
            Capsule().fill(.ultraThinMaterial)
                .overlay(Capsule().fill(Theme.deep.opacity(0.45)))
                .overlay(Capsule().strokeBorder(.white.opacity(0.13), lineWidth: 1))
        }
        .environment(\.colorScheme, .dark)
        .frame(maxWidth: 720)
        .padding(.horizontal, 12)
        .opacity(player.quiet ? 0 : 1)
        .allowsHitTesting(!player.quiet)
        .simultaneousGesture(DragGesture(minimumDistance: 0).onChanged { _ in player.touched() })
    }

    private func clock(_ seconds: Double) -> String {
        let whole = max(Int(seconds), 0)
        return "\(whole / 60):" + String(format: "%02d", whole % 60)
    }

    private var startCard: some View {
        VStack(spacing: 12) {
            LightDot()
            Text(Meditation.title)
                .font(.rounded(26, .heavy))
                .foregroundStyle(.white)
            Text("A \(Int((Meditation.total / 60).rounded()))-minute journey of light. Find a quiet place, sit comfortably and turn the sound on.")
                .font(.rounded(15.5, .semibold))
                .foregroundStyle(Theme.secondaryText)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
            Button {
                player.begin()
            } label: {
                Label(player.first.index == 0 ? "Begin" : "Begin from “\(player.first.title)”", systemImage: "play.fill")
                    .labelStyle(TrailingIconLabelStyle())
            }
            .buttonStyle(PillButtonStyle())
            .padding(.top, 4)
            Text("Every word is also shown on the screen, so you can follow in silence.")
                .font(.rounded(12.5, .medium))
                .foregroundStyle(.white.opacity(0.5))
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .glassPanel(cornerRadius: 28, padding: 24)
        .frame(maxWidth: 400)
        .padding(.horizontal, 20)
    }

    private var endCard: some View {
        VStack(spacing: 12) {
            LightDot()
            Text("Om shanti")
                .font(.rounded(26, .heavy))
                .foregroundStyle(.white)
            Text("You are a peaceful soul. You can come back to this peace whenever you like.")
                .font(.rounded(15.5, .semibold))
                .foregroundStyle(Theme.secondaryText)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 10) {
                Button {
                    player.seek(to: 0, play: true)
                } label: {
                    Label("Again", systemImage: "arrow.clockwise")
                }
                .buttonStyle(PillButtonStyle(filled: false))
                Button {
                    dismiss()
                } label: {
                    Label("Done", systemImage: "checkmark")
                        .labelStyle(TrailingIconLabelStyle())
                }
                .buttonStyle(PillButtonStyle())
            }
            .padding(.top, 4)
        }
        .glassPanel(cornerRadius: 28, padding: 24)
        .frame(maxWidth: 400)
        .padding(.horizontal, 20)
    }
}

/// The chapters of the meditation as a row of lines that fill up as the film plays.
/// Touch a chapter to start it; with VoiceOver, swipe up or down to change chapter.
private struct ChapterBar: View {
    @ObservedObject var player: MeditationPlayer

    private static let gap: CGFloat = 3

    var body: some View {
        GeometryReader { geometry in
            let chapters = Meditation.chapters
            let room = geometry.size.width - ChapterBar.gap * CGFloat(chapters.count - 1)
            HStack(spacing: ChapterBar.gap) {
                ForEach(chapters) { chapter in
                    let width = max(room * chapter.length / Meditation.total, 1)
                    let played = min(max((Double(player.seconds) - chapter.start) / chapter.length, 0), 1)
                    ZStack(alignment: .leading) {
                        Capsule().fill(.white.opacity(chapter.id == player.chapter.id ? 0.34 : 0.22))
                        Capsule().fill(Theme.gold).frame(width: width * played)
                    }
                    .frame(width: width, height: 6)
                }
            }
            .frame(height: geometry.size.height)
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0).onEnded { touch in
                // Find the chapter under the finger.
                var edge: CGFloat = 0
                for chapter in chapters {
                    edge += room * chapter.length / Meditation.total + ChapterBar.gap
                    if touch.location.x < edge || chapter.index == chapters.count - 1 {
                        player.seek(to: chapter.start, play: true)
                        break
                    }
                }
            })
            .animation(.linear(duration: 1), value: player.seconds)
        }
        .frame(height: 44)
        .accessibilityElement()
        .accessibilityLabel("Chapter")
        .accessibilityValue("\(player.chapter.index + 1) of \(Meditation.chapters.count), \(player.chapter.title)")
        .accessibilityAdjustableAction { direction in
            player.skip(direction == .increment ? 1 : -1)
        }
    }
}

/// A point of light above the title of a card.
private struct LightDot: View {
    var body: some View {
        Circle()
            .fill(.white)
            .frame(width: 12, height: 12)
            .shadow(color: Color(red: 1, green: 0.94, blue: 0.8).opacity(0.9), radius: 8)
            .shadow(color: Color(red: 1, green: 0.75, blue: 0.43).opacity(0.5), radius: 22)
            .padding(.vertical, 8)
            .accessibilityHidden(true)
    }
}

/// A button label with its picture after the words.
private struct TrailingIconLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 7) {
            configuration.title
            configuration.icon.font(.system(size: 13, weight: .bold))
        }
    }
}
