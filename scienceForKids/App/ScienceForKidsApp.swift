import SwiftUI

@main
struct ScienceForKidsApp: App {
    var body: some Scene {
        WindowGroup {
            HomeView()
                .preferredColorScheme(.dark)
                .tint(Theme.gold)
        }
    }
}

enum Route: Hashable {
    case topic(ScienceTopic.ID)
    case explorer(StageMode)
    case lesson(Lesson)
    case quiz(ScienceTopic)
    /// The guided meditation, from the start or from the chapter with this id.
    case meditation(from: String?)
}
