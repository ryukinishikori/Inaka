import Foundation
import WebKit

/// アプリの中に入っているゲームのファイル（www フォルダ）を、natsu://game/… として渡す。
/// ネットには つながない。
final class AssetScheme: NSObject, WKURLSchemeHandler {
    static let scheme = "natsu"
    static let home = URL(string: "natsu://game/index.html")!

    private let root: URL
    private let queue = DispatchQueue(label: "natsu.assets", qos: .userInitiated, attributes: .concurrent)
    private var live = Set<ObjectIdentifier>()          // まだ返事をしていない注文（メインスレッドだけで さわる）

    init(root: URL) { self.root = root.standardizedFileURL }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task)
        live.insert(id)
        guard let url = task.request.url else { return finish(task, id, nil, URL(string: "natsu://game/")!) }
        queue.async { [self] in
            let data = read(url)
            DispatchQueue.main.async { self.finish(task, id, data, url) }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { live.remove(ObjectIdentifier(task)) }

    private func read(_ url: URL) -> Data? {
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        let file = root.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/") else { return nil }      // www の外は 見せない
        return try? Data(contentsOf: file, options: .mappedIfSafe)
    }

    private func finish(_ task: WKURLSchemeTask, _ id: ObjectIdentifier, _ data: Data?, _ url: URL) {
        guard live.remove(id) != nil else { return }
        let body = data ?? Data()
        let head = ["Content-Type": Self.type(url.pathExtension), "Content-Length": "\(body.count)", "Cache-Control": "no-cache"]
        guard let r = HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: head) else { return }
        task.didReceive(r)
        task.didReceive(body)
        task.didFinish()
    }

    private static func type(_ ext: String) -> String {
        switch ext.lowercased() {
        case "", "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "webp": return "image/webp"
        case "png": return "image/png"
        case "glb": return "model/gltf-binary"
        case "woff2": return "font/woff2"
        case "txt": return "text/plain; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}
