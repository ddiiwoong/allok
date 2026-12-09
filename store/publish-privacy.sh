#!/bin/bash
# 개인정보 처리방침을 공개 주소로 올린다.
#
#     bash store/publish-privacy.sh
#
# 원본은 store/privacy.html 하나다. 이 스크립트가 그것을 공개 저장소
# ddiiwoong/allok-privacy 의 index.html 로 복사해 올린다. 사본을 손으로 고치지 말고
# 늘 원본을 고친 뒤 이 스크립트를 돌린다 — 두 벌을 따로 고치면 공개된 글과
# 저장소의 글이 어긋난다.
#
# 처리방침 URL: https://ddiiwoong.github.io/allok-privacy/
#
# 왜 확장 저장소의 Pages 를 쓰지 않는가: 처리방침 주소는 스토어 등록 정보에 박히므로
# 확장 저장소의 이름·공개 범위가 바뀌어도 그대로 살아 있어야 한다. 그래서 따로 둔다.

set -euo pipefail

REPO="ddiiwoong/allok-privacy"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/store/privacy.html"
WORK="$ROOT/store/.publish-tmp/allok-privacy"

[ -f "$SRC" ] || { echo "원본이 없다: $SRC" >&2; exit 1; }

if ! gh repo view "$REPO" >/dev/null 2>&1; then
  echo "== 공개 저장소 만들기: $REPO"
  gh repo create "$REPO" --public \
    --description "알록(Chrome 확장) 개인정보 처리방침" >/dev/null
fi

# 샌드박스에서 TMPDIR 아래 clone 은 막히므로 프로젝트 안에 작업 폴더를 둔다.
rm -rf "$WORK"
mkdir -p "$WORK"
cd "$WORK"
git init -q -b main
git remote add origin "https://github.com/$REPO.git"
if git ls-remote --exit-code --heads origin main >/dev/null 2>&1; then
  git fetch -q --depth 1 origin main
  git reset -q --hard FETCH_HEAD
fi

cp "$SRC" index.html
touch .nojekyll
cat > README.md <<'MD'
# 알록 개인정보 처리방침

Chrome 확장 [알록](https://github.com/ddiiwoong/allok)의 개인정보 처리방침을 담은 공개 페이지.

- 게시 주소: https://ddiiwoong.github.io/allok-privacy/
- **이 저장소의 `index.html` 을 직접 고치지 않는다.** 원본은 알록 저장소의
  `store/privacy.html` 이고, `bash store/publish-privacy.sh` 가 여기로 복사해 올린다.
MD

git add -A
if git diff --quiet --cached HEAD 2>/dev/null; then
  echo "== 바뀐 것이 없다"
else
  git -c user.name="$(git config --global user.name)" \
      -c user.email="$(git config --global user.email)" \
      commit -q -m "처리방침 갱신 (알록 store/privacy.html 에서 복사)"
  echo "== 올리기"
  git push -q origin main
fi

echo "== GitHub Pages 켜기"
if gh api "repos/$REPO/pages" >/dev/null 2>&1; then
  echo "이미 켜져 있다"
else
  gh api --method POST "repos/$REPO/pages" \
    -f 'source[branch]=main' -f 'source[path]=/' >/dev/null
  echo "켰다"
fi

echo
echo "주소: https://ddiiwoong.github.io/allok-privacy/"
echo "빌드가 끝날 때까지 몇 분 걸릴 수 있다. 상태는 아래로 본다."
echo "  gh api repos/$REPO/pages/builds/latest --jq .status"
