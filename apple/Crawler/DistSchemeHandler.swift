import WebKit

/// Serves the bundled web game (the `dist` folder built by `npm run store:web`)
/// from crawler://app/… so the page gets a stable origin — sane localStorage
/// and none of the file:// quirks.
final class DistSchemeHandler: NSObject, WKURLSchemeHandler {
    private static let mimeTypes: [String: String] = [
        "html": "text/html; charset=utf-8",
        "js": "text/javascript; charset=utf-8",
        "mjs": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "json": "application/json",
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "gif": "image/gif",
        "ico": "image/x-icon",
        "woff": "font/woff",
        "woff2": "font/woff2",
        "ttf": "font/ttf",
        "otf": "font/otf",
    ]

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }
        guard let data = Self.fileData(for: url) else {
            respond(urlSchemeTask, url: url, status: 404, mime: "text/plain", data: Data("not found".utf8))
            return
        }
        let ext = url.pathExtension.lowercased()
        let mime = Self.mimeTypes[ext] ?? "application/octet-stream"
        respond(urlSchemeTask, url: url, status: 200, mime: mime, data: data)
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private static func fileData(for url: URL) -> Data? {
        guard let distRoot = Bundle.main.resourceURL?
            .appendingPathComponent("dist", isDirectory: true)
            .standardizedFileURL
        else { return nil }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let fileURL = distRoot.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard fileURL.path == distRoot.path || fileURL.path.hasPrefix(distRoot.path + "/") else {
            return nil
        }
        return try? Data(contentsOf: fileURL)
    }

    private func respond(_ task: WKURLSchemeTask, url: URL, status: Int, mime: String, data: Data) {
        guard let response = HTTPURLResponse(
            url: url,
            statusCode: status,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": mime,
                "Content-Length": String(data.count),
                "Cache-Control": "no-store",
            ]
        ) else {
            task.didFailWithError(URLError(.cannotParseResponse))
            return
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }
}
