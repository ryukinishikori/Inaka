import UIKit
import WebKit

final class GameViewController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private var web: WKWebView!
    private let save = SaveFile()
    private var crashes: [Date] = []
    private let tap = UIImpactFeedbackGenerator(style: .medium)
    private let thud = UIImpactFeedbackGenerator(style: .heavy)

    override var prefersStatusBarHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }
    // 画面のはしから指を動かしても、1回目はゲームの操作にする（コントロールセンターなどが すぐ出ないように）
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Sky")

        let c = WKWebViewConfiguration()
        let www = Bundle.main.bundleURL.appendingPathComponent("www", isDirectory: true)
        c.setURLSchemeHandler(AssetScheme(root: www), forURLScheme: AssetScheme.scheme)
        c.userContentController.add(self, name: "natsu")
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.preferences.isTextInteractionEnabled = false

        web = WKWebView(frame: view.bounds, configuration: c)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.allowsLinkPreview = false
        web.allowsBackForwardNavigationGestures = false
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        web.isInspectable = true
        #endif
        view.addSubview(web)
        keepWhenLeaving()
        start()
    }

    /// アプリを とじる動き（上にスワイプなど）が始まったら、その場で記録をしまう。
    /// スワイプで消すときは、ゲーム側に「とじる」の知らせが届かないことがあるため、こちらから呼ぶ
    private func keepWhenLeaving() {
        for n in [UIApplication.willResignActiveNotification, UIApplication.didEnterBackgroundNotification] {
            NotificationCenter.default.addObserver(forName: n, object: nil, queue: .main) { [weak self] _ in
                let app = UIApplication.shared
                var id = UIBackgroundTaskIdentifier.invalid
                let done = { if id != .invalid { app.endBackgroundTask(id); id = .invalid } }
                id = app.beginBackgroundTask(expirationHandler: done)
                self?.web.evaluateJavaScript("NATSU_APP.flush && NATSU_APP.flush()") { _, _ in
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.6, execute: done)
                }
            }
        }
    }

    private func start() {
        let u = web.configuration.userContentController
        u.removeAllUserScripts()
        u.addUserScript(WKUserScript(source: "window.NATSU_APP = \(facts());", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web.load(URLRequest(url: AssetScheme.home))
    }

    /// ゲーム側に わたす情報
    private func facts() -> String {
        let info = Bundle.main.infoDictionary ?? [:]
        var d: [String: Any] = [
            "version": info["CFBundleShortVersionString"] as? String ?? "",
            "build": info["CFBundleVersion"] as? String ?? "",
            "dev": (info["NatsuDevMenu"] as? String) == "YES",
            "privacy": link(info["NatsuPrivacyURL"]),
            "support": link(info["NatsuSupportURL"]),
            "crash": crashes.count,
            "save": save.load()
        ]
        #if DEBUG
        let args = ProcessInfo.processInfo.arguments
        d["test"] = args.contains("-autotest")
        if args.contains("-restoretest") { d["restore"] = true }
        if args.contains("-againtest") { d["again"] = true }
        #endif
        guard let j = try? JSONSerialization.data(withJSONObject: d), let s = String(data: j, encoding: .utf8) else { return "{}" }
        return s
    }

    /// 「https://」を 付ける（ビルド設定では // が 書けないため、付けずに入れてある）
    private func link(_ v: Any?) -> String {
        guard let s = v as? String, !s.isEmpty else { return "" }
        return s.hasPrefix("https://") ? s : "https://" + s
    }

    // MARK: - ゲームからの連絡

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, let b = m.body as? [String: Any], let t = b["t"] as? String else { return }
        switch t {
        case "save": if let a = b["all"] as? [String: String] { save.write(a) }
        case "buzz": (b["hard"] as? Bool == true ? thud : tap).impactOccurred()
        case "awake": UIApplication.shared.isIdleTimerDisabled = b["on"] as? Bool ?? false
        #if DEBUG
        case "test": testLog(b["m"] as? String ?? "")
        #endif
        default: break
        }
    }

    #if DEBUG
    /// 自動テスト：記録と 画面の写真を Documents に のこす（GitHub の Mac が 読みとる）
    private func testLog(_ m: String) {
        let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let file = dir.appendingPathComponent("test.log")
        if !FileManager.default.fileExists(atPath: file.path) { FileManager.default.createFile(atPath: file.path, contents: nil) }
        if let h = try? FileHandle(forWritingTo: file) { h.seekToEndOfFile(); h.write(Data((m + "\n").utf8)); h.closeFile() }
        guard m.hasPrefix("SHOT ") else { return }
        let name = String(m.dropFirst(5))
        web.takeSnapshot(with: nil) { [weak self] image, error in
            try? image?.jpegData(compressionQuality: 0.9)?.write(to: dir.appendingPathComponent("shot-\(name).jpg"))
            if let error { self?.testLog("SHOTERR \(error.localizedDescription)") }
            self?.web.evaluateJavaScript("NATSU_APP.shotDone && NATSU_APP.shotDone()")
        }
    }
    #endif

    // MARK: - 画面のうつり変わり

    func webView(_ webView: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = a.request.url else { return decisionHandler(.cancel) }
        if url.scheme == AssetScheme.scheme || url.scheme == "about" { return decisionHandler(.allow) }
        if url.scheme == "https" { UIApplication.shared.open(url) }         // 外のページは Safari で
        decisionHandler(.cancel)
    }

    /// メモリ不足などで ゲームの部分だけ落ちたとき、読みなおす。短い間に くり返すときは、画質を下げて始める
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        crashes = crashes.filter { $0.timeIntervalSinceNow > -600 } + [Date()]
        start()
    }
}
