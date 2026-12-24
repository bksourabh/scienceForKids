import AVFoundation
import SwiftUI

/// Reads text aloud from the recorded clips in the `narration` folder (made by tools/narration).
/// One narrator for the whole app: starting something new stops whatever was being read.
@MainActor
final class Narrator: NSObject, ObservableObject {
    static let shared = Narrator()

    /// The listener's choice, remembered between launches (`-narration NO` on launch starts silent).
    @Published var isEnabled: Bool {
        didSet {
            guard isEnabled != oldValue else { return }
            UserDefaults.standard.set(isEnabled, forKey: Self.storageKey)
            if !isEnabled { stop() }
        }
    }
    @Published private(set) var isSpeaking = false
    /// Which of the texts given to `say` is being read now.
    @Published private(set) var part: Int?

    private static let storageKey = "narration"
    /// Quiet between two texts read one after the other, in seconds.
    private static let pause = 0.3

    private var texts: [String] = []
    private var player: AVAudioPlayer?
    private var waiting: Task<Void, Never>?
    private var sessionReady = false
    /// True while `pause` is holding the voice part-way through a clip.
    private var held = false

    private override init() {
        isEnabled = UserDefaults.standard.object(forKey: Self.storageKey) == nil || UserDefaults.standard.bool(forKey: Self.storageKey)
        super.init()
        // Leaving the app or taking a call pauses the sound; stop cleanly so the button does not stay lit.
        let center = NotificationCenter.default
        for name in [UIApplication.willResignActiveNotification, AVAudioSession.interruptionNotification] {
            center.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                Task { @MainActor in self?.stop() }
            }
        }
    }

    /// A clip is named after the text it speaks: FNV-1a over the UTF-8 bytes (as in tools/narration/collect.mjs).
    nonisolated static func clipName(for text: String) -> String {
        var hash: UInt32 = 0x811c9dc5
        for byte in text.utf8 {
            hash ^= UInt32(byte)
            hash = hash &* 16777619
        }
        let digits = String(hash, radix: 16)
        return String(repeating: "0", count: 8 - digits.count) + digits
    }

    nonisolated static func clipURL(for text: String) -> URL? {
        Bundle.main.url(forResource: clipName(for: text), withExtension: "m4a", subdirectory: "narration")
    }

    /// Read these texts one after another, if narration is switched on.
    func say(_ texts: [String]) {
        stop()
        guard isEnabled, !texts.isEmpty else { return }
        prepareSession()
        self.texts = texts
        play(0)
    }

    func say(_ text: String) {
        say([text])
    }

    /// Hold the voice where it is; `resume` carries on from there.
    func pause() {
        guard let player, player.isPlaying else { return }
        player.pause()
        held = true
        isSpeaking = false
    }

    func resume() {
        guard held, let player else { return }
        held = false
        isSpeaking = player.play()
    }

    func stop() {
        held = false
        waiting?.cancel()
        waiting = nil
        player?.delegate = nil
        player?.stop()
        player = nil
        texts = []
        part = nil
        isSpeaking = false
    }

    private func play(_ index: Int) {
        guard index < texts.count else {
            stop()
            return
        }
        // A text with no clip (new wording that has not been recorded yet) is skipped.
        guard let url = Self.clipURL(for: texts[index]), let next = try? AVAudioPlayer(contentsOf: url) else {
            play(index + 1)
            return
        }
        next.delegate = self
        player = next
        part = index
        isSpeaking = next.play()
        if !isSpeaking { play(index + 1) }
    }

    private func finished(_ finishedPlayer: AVAudioPlayer) {
        guard finishedPlayer === player, let index = part else { return }
        guard index + 1 < texts.count else {
            stop()
            return
        }
        waiting = Task { [weak self] in
            try? await Task.sleep(for: .seconds(Self.pause))
            guard !Task.isCancelled else { return }
            self?.play(index + 1)
        }
    }

    /// The voice is the point of switching narration on, so it is heard even with the ring switch on silent.
    private func prepareSession() {
        guard !sessionReady else { return }
        sessionReady = true
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)
        try? AVAudioSession.sharedInstance().setActive(true)
    }
}

extension Narrator: AVAudioPlayerDelegate {
    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        Task { @MainActor in self.finished(player) }
    }

    nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        Task { @MainActor in self.finished(player) }
    }
}

/// The speaker button. While the voice is reading, pressing it switches narration off;
/// otherwise it switches narration on and calls `read` to read the screen from the start.
struct NarrationButton: View {
    var size: CGFloat = 34
    let read: () -> Void

    @ObservedObject private var narrator = Narrator.shared

    var body: some View {
        Button {
            if narrator.isSpeaking {
                narrator.isEnabled = false
            } else {
                narrator.isEnabled = true
                read()
            }
        } label: {
            Image(systemName: narrator.isEnabled ? "speaker.wave.2.fill" : "speaker.slash.fill")
                .font(.system(size: size * 0.42, weight: .bold))
                .symbolEffect(.variableColor.iterative, isActive: narrator.isSpeaking)
                .foregroundStyle(narrator.isEnabled ? Theme.gold : .white.opacity(0.55))
                .frame(width: size, height: size)
                .background(Circle().fill(narrator.isEnabled ? Theme.gold.opacity(0.16) : .white.opacity(0.1)))
                .overlay(Circle().strokeBorder(Theme.gold.opacity(narrator.isSpeaking ? 0.75 : 0), lineWidth: 1.5))
                .animation(.easeInOut(duration: 0.25), value: narrator.isSpeaking)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(narrator.isSpeaking ? "Stop reading aloud" : narrator.isEnabled ? "Read this aloud again" : "Read aloud")
    }
}
