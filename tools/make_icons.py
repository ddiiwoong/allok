#!/usr/bin/env python3
"""툴바 아이콘 PNG 네 장을 만든다.

표준 라이브러리만 쓴다(zlib). 외부 의존성 없이 재생성되는 것이 중요해서
PNG 를 직접 쓴다. 4배 수퍼샘플링으로 둥근 모서리의 계단을 없앤다.

    python3 tools/make_icons.py

그림: 어두운 둥근 사각형 위에 글줄 세 개, 가운데 줄에 노란 형광펜 띠.
"""

import struct
import zlib
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent.parent / "icons"
SIZES = (16, 32, 48, 128)
SS = 4  # 수퍼샘플링 배수

BG = (0x2B, 0x2D, 0x42)
BAND = (0xFF, 0xD4, 0x3B)
LINE_LIGHT = (0xE9, 0xEC, 0xEF)
LINE_DARK = (0x2B, 0x2D, 0x42)

# (y0, y1, x0, x1, color) — 모두 0..1 비율
LINES = [
    (0.26, 0.345, 0.17, 0.80, LINE_LIGHT),
    (0.455, 0.555, 0.17, 0.70, LINE_DARK),
    (0.655, 0.740, 0.17, 0.62, LINE_LIGHT),
]
BAND_BOX = (0.415, 0.595, 0.11, 0.89)
RADIUS = 0.22  # 모서리 반지름(짧은 변 기준 비율)


def in_rounded_rect(x: float, y: float, radius: float) -> bool:
    """0..1 정사각형 안의 둥근 사각형 포함 판정."""
    if radius <= 0:
        return 0.0 <= x <= 1.0 and 0.0 <= y <= 1.0
    cx = min(max(x, radius), 1.0 - radius)
    cy = min(max(y, radius), 1.0 - radius)
    dx, dy = x - cx, y - cy
    return dx * dx + dy * dy <= radius * radius


def in_box(x: float, y: float, box) -> bool:
    y0, y1, x0, x1 = box
    return x0 <= x <= x1 and y0 <= y <= y1


def sample(x: float, y: float):
    """해당 좌표의 (r, g, b, a). 투명은 a=0."""
    if not in_rounded_rect(x, y, RADIUS):
        return (0, 0, 0, 0)
    color = BG
    if in_box(x, y, BAND_BOX):
        color = BAND
    for y0, y1, x0, x1, line_color in LINES:
        if in_box(x, y, (y0, y1, x0, x1)):
            color = line_color
            break
    return (color[0], color[1], color[2], 255)


def render(size: int) -> bytes:
    """IDAT 용 원시 스캔라인(필터 바이트 포함)."""
    raw = bytearray()
    step = 1.0 / (size * SS)
    for py in range(size):
        raw.append(0)  # 필터 타입 0 (None)
        for px in range(size):
            acc_r = acc_g = acc_b = acc_a = 0
            for sy in range(SS):
                y = (py * SS + sy + 0.5) * step
                for sx in range(SS):
                    x = (px * SS + sx + 0.5) * step
                    r, g, b, a = sample(x, y)
                    # 알파를 곱해 누적해야 경계에서 검은 테가 생기지 않는다.
                    acc_r += r * a
                    acc_g += g * a
                    acc_b += b * a
                    acc_a += a
            n = SS * SS
            if acc_a == 0:
                raw += bytes((0, 0, 0, 0))
            else:
                raw += bytes(
                    (
                        round(acc_r / acc_a),
                        round(acc_g / acc_a),
                        round(acc_b / acc_a),
                        round(acc_a / n),
                    )
                )
    return bytes(raw)


def chunk(kind: bytes, payload: bytes) -> bytes:
    body = kind + payload
    return struct.pack(">I", len(payload)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)


def write_png(path: Path, size: int) -> None:
    header = struct.pack(">2I5B", size, size, 8, 6, 0, 0, 0)  # 8bit RGBA
    data = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(render(size), 9))
        + chunk(b"IEND", b"")
    )
    path.write_bytes(data)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for size in SIZES:
        target = OUT_DIR / f"icon{size}.png"
        write_png(target, size)
        print(f"{target} ({target.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
