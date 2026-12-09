#!/bin/bash
# 스토어 스크린샷과 프로모션 타일을 다시 만든다. macOS 에서만 된다(WebKit 스냅샷).
#
#     bash store/shots/make-shots.sh
#
# 나오는 것:
#   store/screenshots/store-1.png … store-5.png   (각 1280x800)
#   store/promo/promo-440x280.png  promo-1400x560.png
#
# 무대 다섯 장이 가리키는 것:
#   1 기사에 색칠된 모습 + 팝업   2 색 일곱 가지와 규칙
#   3 로그·표에서 정규식·대소문자  4 적용 범위 설정
#   5 DOM 을 건드리지 않는다는 비교
#
# 확장 코드는 src/ 에서 build/ 로 복사해 쓰고, 복사본은 커밋하지 않는다.
# 화면에 보이는 규칙·매치 수는 stub.js 가 들고 있고, 기사 페이지의 숫자는
# 실제 highlighter.js 가 그 자리에서 계산한 값이다.

set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
BUILD="$HERE/build"
SRC="$ROOT/src"

rm -rf "$BUILD"
mkdir -p "$BUILD"/{page,popup,options} "$ROOT/store/screenshots" "$ROOT/store/promo"

echo "== 스냅샷 도구 빌드"
swiftc -O "$HERE/snap.swift" -o "$BUILD/snap"

echo "== 확장 코드 복사 (src 가 원본, 여기서는 읽기만)"
cp "$SRC/lib/palette.js" "$SRC/lib/store.js" "$BUILD/page/"
cp "$SRC/content/highlighter.js" "$SRC/content/highlight.css" "$BUILD/page/"
cp "$SRC/lib/palette.js" "$SRC/lib/store.js" "$BUILD/popup/"
cp "$SRC/popup/popup.js" "$SRC/popup/popup.css" "$BUILD/popup/"
cp "$SRC/lib/palette.js" "$SRC/lib/store.js" "$BUILD/options/"
cp "$SRC/options/options.js" "$SRC/options/options.css" "$BUILD/options/"
for d in page popup options; do cp "$HERE/stub.js" "$BUILD/$d/"; done
cp "$HERE/page.html" "$HERE/page2.html" "$BUILD/page/"

# 확장 안에서는 /src/lib/... 이 확장 뿌리이지만 file:// 에서는 아니다.
# 경로만 바꾸고 stub.js 를 맨 앞에 끼운다. 자바스크립트 파일은 건드리지 않는다.
rewrite() {
  sed -e 's#/src/lib/palette.js#palette.js#' \
      -e 's#/src/lib/store.js#store.js#' \
      -e 's#<script src="palette.js">#<script src="stub.js"></script>\n    <script src="palette.js">#' \
      "$1" > "$2"
}
rewrite "$SRC/popup/popup.html" "$BUILD/popup/popup.html"
rewrite "$SRC/options/options.html" "$BUILD/options/options.html"

echo "== 쪽마다 렌더"
# page.html 과 page2.html 의 로그에 찍히는 title 이 실측 매치 수다. stub.js 와
# shot 무대에 적어 둔 숫자가 그것과 같아야 한다.
"$BUILD/snap" "file://$BUILD/page/page.html"       "$BUILD/page-full.png" 900 1600
"$BUILD/snap" "file://$BUILD/page/page2.html"      "$BUILD/page2.png"    1040 1400
"$BUILD/snap" "file://$BUILD/popup/popup.html"     "$BUILD/popup.png"     340 520
"$BUILD/snap" "file://$BUILD/options/options.html" "$BUILD/options.png"   940 1600

echo "== 무대 조립"
cp "$HERE"/stage.css "$BUILD/"
cp "$HERE"/shot1.html "$HERE"/shot2.html "$HERE"/shot3.html "$HERE"/shot4.html "$HERE"/shot5.html "$BUILD/"
cp "$HERE"/tile-small.html "$HERE"/tile-marquee.html "$BUILD/"
cp "$ROOT"/icons/icon32.png "$ROOT"/icons/icon128.png "$BUILD/"

for n in 1 2 3 4 5; do
  "$BUILD/snap" "file://$BUILD/shot$n.html" "$ROOT/store/screenshots/store-$n.png" 1280 800
done
"$BUILD/snap" "file://$BUILD/tile-small.html"   "$ROOT/store/promo/promo-440x280.png"  440 280
"$BUILD/snap" "file://$BUILD/tile-marquee.html" "$ROOT/store/promo/promo-1400x560.png" 1400 560

echo "== 크기 확인"
for f in "$ROOT"/store/screenshots/*.png "$ROOT"/store/promo/*.png; do
  printf '%s  ' "$(basename "$f")"
  sips -g pixelWidth -g pixelHeight "$f" | tail -2 | tr -d '\n' | sed 's/  */ /g'
  echo
done

echo "끝. 기사 페이지의 매치 수가 바뀌었으면 stub.js 의 HL_SHOT_TAB_STATE 도 맞춘다"
echo "(page.html 렌더 로그의 title 에 실제 측정값이 찍힌다)."
