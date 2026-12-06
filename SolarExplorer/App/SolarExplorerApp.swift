import SwiftUI

@main
struct SolarExplorerApp: App {
    var body: some Scene {
        WindowGroup {
            HomeView()
                .preferredColorScheme(.dark)
                .tint(Theme.gold)
        }
    }
}

enum Route: Hashable {
    case explorer(StageMode)
    case lesson(Lesson)
}
