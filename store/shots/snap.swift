import AppKit
import WebKit

let args = CommandLine.arguments
guard args.count >= 5 else { fputs("usage: snap <url> <out.png> <width> <maxHeight>\n", stderr); exit(2) }
let url = URL(string: args[1])!
let outPath = args[2]
let width = Double(args[3])!
let maxH = Double(args[4])!

final class Runner: NSObject, WKNavigationDelegate {
    let web: WKWebView
    let window: NSWindow
    init(width: Double, height: Double) {
        let cfg = WKWebViewConfiguration()
        cfg.defaultWebpagePreferences.allowsContentJavaScript = true
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: width, height: height), configuration: cfg)
        window = NSWindow(contentRect: NSRect(x: -20000, y: 0, width: width, height: height),
                          styleMask: [.borderless], backing: .buffered, defer: false)
        super.init()
        window.contentView = web
        window.orderBack(nil)
        web.navigationDelegate = self
    }
    func webView(_ w: WKWebView, didFinish nav: WKNavigation!) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.6) { self.afterLoad() }
    }
    func webView(_ w: WKWebView, didFail nav: WKNavigation!, withError e: Error) {
        fputs("load failed: \(e)\n", stderr); exit(1)
    }
    func afterLoad() {
        let js = """
        (() => {
          const s = document.createElement('style');
          s.textContent = '*{transition:none!important;animation:none!important}';
          document.head.appendChild(s);
          const d = document.documentElement;
          return JSON.stringify({h: Math.max(d.scrollHeight, document.body.scrollHeight),
                                 title: document.title,
                                 h1: (document.querySelector('h1')||{}).textContent || ''});
        })()
        """
        web.evaluateJavaScript(js) { res, err in
            if let err = err { fputs("js error: \(err)\n", stderr); exit(1) }
            let info = (res as? String) ?? "{}"
            print("page: \(info)")
            let obj = (try? JSONSerialization.jsonObject(with: info.data(using: .utf8)!)) as? [String: Any]
            var h = (obj?["h"] as? Double) ?? 2000
            h = min(max(h, 120), maxH)
            self.window.setFrame(NSRect(x: -20000, y: 0, width: width, height: h), display: true)
            self.web.frame = NSRect(x: 0, y: 0, width: width, height: h)
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.9) { self.capture(height: h) }
        }
    }
    func capture(height: Double) {
        let cfg = WKSnapshotConfiguration()
        cfg.rect = NSRect(x: 0, y: 0, width: width, height: height)
        cfg.snapshotWidth = NSNumber(value: width)
        web.takeSnapshot(with: cfg) { image, err in
            guard let image = image, let tiff = image.tiffRepresentation,
                  let rep = NSBitmapImageRep(data: tiff),
                  let png = rep.representation(using: .png, properties: [:]) else {
                fputs("snapshot failed: \(String(describing: err))\n", stderr); exit(1)
            }
            try? png.write(to: URL(fileURLWithPath: outPath))
            print("wrote \(outPath) \(Int(width))x\(Int(height))")
            exit(0)
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let r = Runner(width: width, height: 900)
r.web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
app.run()
