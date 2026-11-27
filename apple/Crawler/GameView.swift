import SwiftUI
import WebKit

/// The single screen of the app: the bundled web game in a WKWebView.
struct GameView: View {
    @Environment(\.scenePhase) private var scenePhase
    @State private var controller = WebController()

    var body: some View {
        WebView(controller: controller)
            .ignoresSafeArea()
            .background(Color(red: 12 / 255, green: 9 / 255, blue: 8 / 255))
            #if os(iOS)
            .statusBarHidden(true)
            .persistentSystemOverlays(.hidden)
            #endif
            #if os(macOS)
            .frame(minWidth: 900, minHeight: 600)
            #endif
            .onChange(of: scenePhase) { _, phase in
                controller.setHidden(phase != .active)
            }
            .onReceive(NotificationCenter.default.publisher(for: .crawlerPause)) { _ in
                controller.pause()
            }
            .onReceive(NotificationCenter.default.publisher(for: .crawlerMute)) { _ in
                controller.toggleMute()
            }
    }
}

/// Lets SwiftUI talk to the page after the web view is created.
final class WebController {
    weak var webView: WKWebView?

    private func call(_ js: String) {
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    func setHidden(_ hidden: Bool) {
        call("window.__crawlerSetHidden && window.__crawlerSetHidden(\(hidden))")
    }

    func pause() {
        call("window.__crawlerPause && window.__crawlerPause()")
    }

    func toggleMute() {
        call("window.__crawlerMute && window.__crawlerMute()")
    }
}

#if os(iOS)
private typealias PlatformViewRepresentable = UIViewRepresentable
#else
private typealias PlatformViewRepresentable = NSViewRepresentable
#endif

private struct WebView: PlatformViewRepresentable {
    let controller: WebController

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    #if os(iOS)
    func makeUIView(context: Context) -> WKWebView {
        makeWebView(context: context)
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
    #else
    func makeNSView(context: Context) -> WKWebView {
        makeWebView(context: context)
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {}
    #endif

    private func makeWebView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(DistSchemeHandler(), forURLScheme: "crawler")
        config.mediaTypesRequiringUserActionForPlayback = []
        #if os(iOS)
        config.allowsInlineMediaPlayback = true
        #endif

        let bridge = NativeBridge()
        context.coordinator.bridge = bridge
        config.userContentController.add(bridge, name: "crawler")
        config.userContentController.addUserScript(
            WKUserScript(
                source: NativeBridge.bootstrapScript(),
                injectionTime: .atDocumentStart,
                forMainFrameOnly: true
            )
        )

        let webView = WKWebView(frame: .zero, configuration: config)
        bridge.webView = webView
        webView.navigationDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = false
        webView.allowsLinkPreview = false
        #if DEBUG
        webView.isInspectable = true
        #endif
        #if os(iOS)
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 12 / 255, green: 9 / 255, blue: 8 / 255, alpha: 1)
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.backgroundColor = webView.backgroundColor
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        #else
        webView.setValue(false, forKey: "drawsBackground")
        #endif

        controller.webView = webView
        webView.load(URLRequest(url: URL(string: "crawler://app/index.html")!))
        return webView
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        var bridge: NativeBridge?

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            // The game lives on the custom scheme; anything http(s) goes to the
            // default browser instead of navigating the shell away.
            if let url = navigationAction.request.url,
               let scheme = url.scheme?.lowercased(),
               scheme == "http" || scheme == "https" {
                NativeBridge.openInBrowser(url)
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }
    }
}
