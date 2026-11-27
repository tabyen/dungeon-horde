import WebKit

#if os(iOS)
import UIKit
#else
import AppKit
#endif

/// Receives the messages js/native.js posts (haptic, keepAwake, share,
/// openExternal, save) and injects the bootstrap state the page reads.
final class NativeBridge: NSObject, WKScriptMessageHandler {
    weak var webView: WKWebView?

    /// The keys the game persists through its storage seam. Mirrored into
    /// UserDefaults so best runs survive a WKWebView data purge.
    static let storeKeys = ["crawler-best", "crawler-name", "crawler-room", "crawler-difficulty"]
    static let storePrefix = "web."

    #if os(iOS)
    private let impactLight = UIImpactFeedbackGenerator(style: .light)
    private let impactHeavy = UIImpactFeedbackGenerator(style: .heavy)
    private let notice = UINotificationFeedbackGenerator()
    #else
    private var awakeActivity: NSObjectProtocol?
    #endif

    /// Injected at document start: platform marker, a snapshot of natively
    /// saved keys, and a higher pixel-density cap for modern displays.
    static func bootstrapScript() -> String {
        var state: [String: String] = [:]
        for key in storeKeys {
            if let value = UserDefaults.standard.string(forKey: storePrefix + key) {
                state[key] = value
            }
        }
        let stateJson =
            (try? JSONSerialization.data(withJSONObject: state))
                .flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        #if os(iOS)
        let platform = "ios"
        #else
        let platform = "macos"
        #endif
        return """
        window.__CRAWLER_NATIVE = { platform: "\(platform)" };
        window.__CRAWLER_NATIVE_STATE = \(stateJson);
        window.__CRAWLER_DPR_CAP = 3;
        """
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return }
        switch type {
        case "haptic":
            haptic(kind: body["kind"] as? String ?? "")
        case "keepAwake":
            keepAwake(body["on"] as? Bool ?? false)
        case "share":
            share(text: body["text"] as? String ?? "")
        case "openExternal":
            if let url = URL(string: body["url"] as? String ?? ""),
               let scheme = url.scheme?.lowercased(),
               scheme == "http" || scheme == "https" {
                Self.openInBrowser(url)
            }
        case "save":
            save(key: body["key"] as? String ?? "", value: body["value"])
        default:
            break
        }
    }

    private func save(key: String, value: Any?) {
        guard Self.storeKeys.contains(key) else { return }
        let defaults = UserDefaults.standard
        if let value = value as? String {
            defaults.set(value, forKey: Self.storePrefix + key)
        } else {
            defaults.removeObject(forKey: Self.storePrefix + key)
        }
    }

    private func haptic(kind: String) {
        #if os(iOS)
        switch kind {
        case "hurt":
            impactHeavy.impactOccurred()
        case "death":
            notice.notificationOccurred(.error)
        case "level":
            notice.notificationOccurred(.success)
        case "descend":
            impactLight.impactOccurred()
        default:
            break
        }
        #endif
    }

    private func keepAwake(_ on: Bool) {
        #if os(iOS)
        UIApplication.shared.isIdleTimerDisabled = on
        #else
        if on, awakeActivity == nil {
            awakeActivity = ProcessInfo.processInfo.beginActivity(
                options: [.idleDisplaySleepDisabled, .userInitiated],
                reason: "Crawler run in progress"
            )
        } else if !on, let activity = awakeActivity {
            ProcessInfo.processInfo.endActivity(activity)
            awakeActivity = nil
        }
        #endif
    }

    private func share(text: String) {
        guard !text.isEmpty, let webView else { return }
        #if os(iOS)
        guard let presenter = webView.window?.rootViewController else { return }
        let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
        if let popover = sheet.popoverPresentationController {
            popover.sourceView = webView
            popover.sourceRect = CGRect(
                x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1
            )
            popover.permittedArrowDirections = []
        }
        presenter.present(sheet, animated: true)
        #else
        let picker = NSSharingServicePicker(items: [text])
        picker.show(relativeTo: webView.bounds, of: webView, preferredEdge: .minY)
        #endif
    }

    static func openInBrowser(_ url: URL) {
        #if os(iOS)
        UIApplication.shared.open(url)
        #else
        NSWorkspace.shared.open(url)
        #endif
    }
}
