// 알록 툴바 아이콘 PNG 네 장을 만든다.
//
//     swift tools/make-icons.swift
//
// 128·48 은 크림색 종이 위를 노란 형광 띠가 가로지르고 그 위에 '알록' 글자가 있다.
// 16·32 는 글자를 빼고 띠만 남긴다 — 그 크기에서는 한글 두 글자가 뭉개져 읽히지 않는다.
//
// CoreGraphics 로 그린다. 한글 글자를 그려야 해서 순수 python 으로는 만들 수 없다.
// 4배로 그린 뒤 줄여서 둥근 모서리와 글자의 계단을 없앤다. 모서리 바깥은 투명하다.

import AppKit
import Foundation

let SIZES: [(px: Int, text: Bool)] = [(128, true), (48, true), (32, false), (16, false)]
let SS = 4  // 수퍼샘플링 배수

let CREAM = NSColor(srgbRed: 0xF4 / 255.0, green: 0xEF / 255.0, blue: 0xE6 / 255.0, alpha: 1)
let YELLOW = NSColor(srgbRed: 0xFF / 255.0, green: 0xD4 / 255.0, blue: 0x3B / 255.0, alpha: 1)
let INK = NSColor(srgbRed: 0x1F / 255.0, green: 0x24 / 255.0, blue: 0x30 / 255.0, alpha: 1)

// 128 기준 비율. 모든 크기에 같은 비율을 쓴다.
let CORNER = 0.22 // 짧은 변 기준
let TEXT_BAND = (top: 0.455, height: 0.235, inset: 0.055) // 글자 있는 크기의 띠
let PLAIN_BAND = (top: 0.350, height: 0.300, inset: 0.105) // 띠만 있는 크기의 띠
let FONT_RATIO = 0.395
let TEXT_BASELINE_NUDGE = 0.012 // 글자를 아래로 살짝 내려 띠가 글자 아랫부분을 지나게

func makeRep(_ px: Int) -> NSBitmapImageRep {
    let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: px * 4, bitsPerPixel: 32)!
    rep.size = NSSize(width: px, height: px)
    return rep
}

/// 한 장을 px 크기로 그린다(수퍼샘플링 없이 주어진 좌표계에 그대로).
func draw(px: Int, withText: Bool) {
    let s = CGFloat(px)
    let ctx = NSGraphicsContext.current!.cgContext
    ctx.clear(CGRect(x: 0, y: 0, width: s, height: s))

    // 둥근 사각형 바탕. 바깥은 투명하게 남는다.
    let r = CORNER * s
    let bg = NSBezierPath(roundedRect: NSRect(x: 0, y: 0, width: s, height: s), xRadius: r, yRadius: r)
    CREAM.setFill()
    bg.fill()

    // 바탕 밖으로 띠가 삐져나가지 않게 자른다.
    ctx.saveGState()
    bg.setClip()

    let band = withText ? TEXT_BAND : PLAIN_BAND
    // 비율은 위에서부터 재고, CoreGraphics 는 아래가 0 이므로 뒤집는다.
    let bandRect = NSRect(
        x: band.inset * s,
        y: s - (band.top + band.height) * s,
        width: (1 - 2 * band.inset) * s,
        height: band.height * s)
    let bandPath = NSBezierPath(
        roundedRect: bandRect,
        xRadius: max(1, 0.035 * s),
        yRadius: max(1, 0.085 * s))
    YELLOW.setFill()
    bandPath.fill()
    ctx.restoreGState()

    guard withText else {
        // 띠만 있는 작은 크기에는 잉크 테두리를 두른다. 크림 바탕은 Chrome 밝은
        // 툴바(#f1f3f4)와 밝기가 거의 같아서, 테두리가 없으면 띠만 공중에 뜬 것처럼
        // 보인다. 줄인 뒤 1px 이 되도록 선 굵기를 수퍼샘플 배수에 맞춰 잡는다.
        let lw = s / CGFloat(SS) >= 1 ? CGFloat(SS) : 1
        let inset = lw / 2
        let edge = NSBezierPath(
            roundedRect: NSRect(x: inset, y: inset, width: s - lw, height: s - lw),
            xRadius: r - inset, yRadius: r - inset)
        edge.lineWidth = lw
        INK.setStroke()
        edge.stroke()
        return
    }

    let fontSize = FONT_RATIO * s
    let font = NSFont(name: "AppleSDGothicNeo-Bold", size: fontSize)
        ?? NSFont.systemFont(ofSize: fontSize, weight: .heavy)
    let attrs: [NSAttributedString.Key: Any] = [
        .font: font,
        .foregroundColor: INK,
        .kern: -0.035 * s,
    ]
    let text = NSAttributedString(string: "알록", attributes: attrs)
    let bounds = text.size()
    // kern 이 마지막 글자 뒤에도 붙으므로 그만큼 되돌려 가운데를 맞춘다.
    let drawWidth = bounds.width + 0.035 * s
    let origin = NSPoint(
        x: (s - drawWidth) / 2,
        y: (s - bounds.height) / 2 - TEXT_BASELINE_NUDGE * s)
    text.draw(at: origin)
}

let outDir = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
    .appendingPathComponent("icons")
try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

for (px, withText) in SIZES {
    // 4배로 그린다.
    let big = makeRep(px * SS)
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: big)
    draw(px: px * SS, withText: withText)
    NSGraphicsContext.restoreGraphicsState()

    // 목표 크기로 줄인다.
    let small = makeRep(px)
    NSGraphicsContext.saveGraphicsState()
    let gc = NSGraphicsContext(bitmapImageRep: small)!
    gc.imageInterpolation = .high
    NSGraphicsContext.current = gc
    gc.cgContext.clear(CGRect(x: 0, y: 0, width: px, height: px))
    big.draw(in: NSRect(x: 0, y: 0, width: px, height: px))
    NSGraphicsContext.restoreGraphicsState()

    guard let png = small.representation(using: .png, properties: [:]) else {
        FileHandle.standardError.write("icon\(px): PNG 변환 실패\n".data(using: .utf8)!)
        exit(1)
    }
    let path = outDir.appendingPathComponent("icon\(px).png")
    try png.write(to: path)
    print("icon\(px).png  \(px)x\(px)  \(withText ? "이름 있음" : "띠만")  \(png.count) B")
}
