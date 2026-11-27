import SwiftUI

@main
struct CrawlerApp: App {
    var body: some Scene {
        WindowGroup {
            GameView()
        }
        #if os(macOS)
        .defaultSize(width: 1280, height: 800)
        .windowResizability(.contentMinSize)
        .commands {
            CommandGroup(after: .pasteboard) {
                Divider()
                Button("Pause") {
                    NotificationCenter.default.post(name: .crawlerPause, object: nil)
                }
                .keyboardShortcut(".", modifiers: [.command])
                Button("Mute") {
                    NotificationCenter.default.post(name: .crawlerMute, object: nil)
                }
                .keyboardShortcut("m", modifiers: [.command, .shift])
            }
        }
        #endif
    }
}

extension Notification.Name {
    static let crawlerPause = Notification.Name("crawlerPause")
    static let crawlerMute = Notification.Name("crawlerMute")
}
