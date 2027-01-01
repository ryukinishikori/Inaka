import Foundation

/// ゲームの記録の「ひかえ」。
/// WebView の中の記録は、iPhone の空きが少ないときに消されることがあるので、アプリ側にも同じものを置く。
/// この場所は iCloud バックアップの対象なので、機種変更でも引きつがれる。
final class SaveFile {
    private let url: URL
    private let old: URL
    private let queue = DispatchQueue(label: "natsu.save")

    init() {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        url = dir.appendingPathComponent("save.json")
        old = dir.appendingPathComponent("save-old.json")
    }

    func load() -> [String: String] { read(url) ?? read(old) ?? [:] }

    func write(_ all: [String: String]) {
        guard !all.isEmpty else { return }
        queue.async { [self] in
            guard let d = try? JSONEncoder().encode(all) else { return }
            if read(url) != nil {                           // 読める記録だけを 1つ前として残す
                try? FileManager.default.removeItem(at: old)
                try? FileManager.default.copyItem(at: url, to: old)
            }
            try? d.write(to: url, options: .atomic)
        }
    }

    private func read(_ u: URL) -> [String: String]? {
        guard let d = try? Data(contentsOf: u) else { return nil }
        return try? JSONDecoder().decode([String: String].self, from: d)
    }
}
