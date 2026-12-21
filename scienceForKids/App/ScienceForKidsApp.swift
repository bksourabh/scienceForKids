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
}
