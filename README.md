# 알록

정해 둔 낱말을 모든 웹페이지에서 자동으로 색칠하고, 매치 사이를 오가는 Chrome 확장. Manifest V3, 빌드 단계 없음.

이름은 **알록**(알록알록 — 여러 빛깔 점·줄이 뚜렷한 무늬를 이룬 모양)이다. 화면과 스토어에는 한글 그대로 쓰고, 주소·저장소·파일 이름처럼 로마자만 되는 자리에는 소문자 `allok`을 쓴다.

## 설치

Chrome에서 `chrome://extensions` → 개발자 모드 켜기 → **압축해제된 확장 프로그램을 로드** → 이 폴더 선택.

Chrome 105 이상이 필요하다(CSS Custom Highlight API).

## 기능

- 키워드 여러 개 + 색 7종. 저장한 키워드는 모든 페이지에 자동으로 적용된다
- 키워드별 **단어 단위 / 대소문자 구분 / 정규식** 토글
- 매치 개수를 툴바 배지에 표시
- `Alt+Shift+K` / `Alt+Shift+J` 로 매치 사이 이동(현재 매치는 주황색으로 구분), `Alt+Shift+H` 로 전체 켜기·끄기
- 페이지에서 글자를 선택하고 우클릭해 바로 추가
- 사이트별 끄기, 제외 목록 / 허용 목록 모드
- 설정 JSON 내보내기·가져오기

## 기술 선택

DOM에 `<mark>`를 끼워 넣는 옛 방식 대신 **CSS Custom Highlight API**를 쓴다. 텍스트 노드를 훑어 `Range`만 모아 `CSS.highlights`에 넘기므로 **DOM을 전혀 건드리지 않는다** — React·Vue 페이지가 깨지지 않고, 페이지가 다시 그려도 하이라이트가 남는다.

대가는 두 가지다.

- Chrome 105 이상에서만 동작한다
- `input` / `textarea` 안의 글자에는 적용되지 않고, 배경색·글자색 외의 스타일(테두리, 둥근 모서리)을 줄 수 없다

**단어 단위** 판정은 `\b`를 쓰지 않는다. `\b`는 ASCII 기준이라 한글에서 맞지 않으므로 유니코드 lookaround(`(?<![\p{L}\p{N}_])`)로 구현했다. `서울`이 `서울시`에 걸리지 않는다.

## 구조

```
manifest.json              MV3 매니페스트
src/lib/palette.js         색 7종과 기본 설정값. 콘텐츠 스크립트·팝업·설정·서비스 워커가 모두 읽는다
src/lib/store.js           chrome.storage 래퍼
src/content/highlighter.js 텍스트 노드 훑기, Range 수집, CSS.highlights 등록, 매치 이동
src/content/highlight.css  ::highlight() 규칙. palette.js 의 bg/fg 와 값이 같아야 한다
src/popup/                 툴바 팝업(키워드 추가·삭제, 매치 이동, 사이트 끄기)
src/options/               설정 페이지(사이트 모드, 목록, 내보내기·가져오기)
src/background/            서비스 워커(컨텍스트 메뉴, 단축키, 배지)
src/lib/i18n.js            hlMsg 와 data-i18n 채우기. 화면 문구는 전부 _locales 에서 온다
_locales/ko · en           화면 문구 전부. 이름은 ko '알록', en 'Allok (알록)'
tests/                     시험. 확장 꾸러미에는 들어가지 않는다
tools/make-icons.swift     아이콘 PNG 4장 생성(CoreGraphics, macOS)
```

색을 더하거나 바꿀 때는 `src/lib/palette.js`의 `HL_PALETTE`와 `src/content/highlight.css`의 `::highlight()` 규칙을 **함께** 고쳐야 한다. 한쪽만 바꾸면 미리보기 색과 실제 하이라이트 색이 달라진다.

아이콘은 크림색 종이 위를 노란 형광 띠가 가로지르는 그림이다. **128·48은 띠 위에 `알록` 글자**가 있고, **16·32는 글자를 빼고 띠만** 남긴다 — 그 크기에서는 한글 두 글자가 뭉개져 읽히지 않는다. 작은 두 장에는 1px 잉크 테두리를 두르는데, 크림 바탕이 Chrome 밝은 툴바(`#f1f3f4`)와 밝기가 거의 같아 테두리가 없으면 띠만 공중에 뜬 것처럼 보인다.

재생성:

```
swift tools/make-icons.swift
```

## 시험

```
npm test        # 또는 node --test tests/
```

의존성이 없다. Node 내장 `node:test` 로 돌고, `tests/harness.mjs` 가 `src/lib/palette.js` 와
`src/lib/store.js` 를 **저장소의 실제 파일 그대로** vm 컨텍스트에 올린다(사본을 두지 않는다).
`chrome.storage` 는 항목당 한도를 재현하는 모의 저장소로 대신한다.

- `tests/rules.test.mjs` — 정규화, 패턴 컴파일(한글 단어 단위 포함), 사이트 판정
- `tests/storage-fallback.test.mjs` — 동기화 한도를 넘었을 때의 저장 대체 경로
- `tests/sources.test.mjs` — 파일 사이의 약속(팔레트 ↔ `highlight.css`, 매니페스트 ↔ `_locales`,
  전역에 올라오지 않는 이름 사용)
- `tests/i18n.test.mjs` — 두 지역의 키 집합, HTML·코드가 쓰는 키의 존재, 치환 자리 수,
  안 쓰는 키, **화면 문구에 한글이 박혀 있지 않은지**

`storage-fallback.test.mjs` 의 마지막 시험은 대체 경로를 없앤 변종을 올려 **값이 실제로
사라지는 것**을 확인한다. 그 시험이 빨갛게 되지 않으면 나머지 시험이 헛도는 것이다.

## 지역화

화면에 보이는 글자는 **하나도 소스에 박혀 있지 않다.** 모두 `_locales/<지역>/messages.json` 에서
온다. 지금 들어 있는 지역은 한국어와 영어다.

- HTML 은 `data-i18n="키"` 를 달고, `src/lib/i18n.js` 의 `hlApplyI18n()` 이 열릴 때 채운다.
  속성은 `data-i18n-title` · `data-i18n-placeholder` · `data-i18n-aria` 를 쓴다
- 자바스크립트는 `hlMsg('키')` 로 읽는다. 치환은 `hlMsg('키', [값1, 값2])`
- 색 이름은 팔레트에 `nameKey` 로만 들고, 화면에 보일 때 푼다
- 없는 키는 빈 글자가 아니라 **키 이름**이 나온다. 조용히 비는 것보다 눈에 띄는 쪽이 낫다

**이름은 어느 지역에서나 한글을 품는다.** 제품의 본 이름은 기본 지역(`ko`)의 `알록` 이고, 다른
지역은 읽는 사람에게 맞춰 순서를 바꾼다 — 영어는 `Allok (알록)` 이다. 한글을 빼거나 로마자만
두지는 않는다. `npm test` 가 그 규칙을 지킨다(기본 지역은 한글만).

지역을 더하려면 `_locales/<코드>/messages.json` 을 한국어 파일과 **같은 키 집합**으로 만들면
된다. `npm test` 가 키가 빠졌는지, 치환 자리 수가 다른지, 소스에 글자가 박혔는지 본다.

영어 화면을 눈으로 보려면:

```
LOCALE=en bash store/shots/make-shots.sh   # store/shots/build/popup.png · options.png
```

한국어가 아닐 때는 스토어 스크린샷을 덮지 않고 쪽 렌더만 남긴다.

## 스토어 제출

`store/LISTING.md` 에 Chrome 웹 스토어 대시보드에 넣을 글과 자료, 남은 수동 단계가 있다(영어 문구는
`store/LISTING.en.md`). 스크린샷 다섯 장과 프로모션 타일은 `bash store/shots/make-shots.sh` 로 다시
만든다(macOS).

개인정보 처리방침의 원본은 `store/privacy.html` 하나이고, `bash store/publish-privacy.sh` 가 공개
저장소 [ddiiwoong/allok-privacy](https://github.com/ddiiwoong/allok-privacy) 로 올린다. 게시된 글은
<https://ddiiwoong.github.io/allok-privacy/> 이며 사본을 손으로 고치지 않는다.

## 권한

`storage`, `activeTab`, `contextMenus` 세 개만 쓴다. 다만 콘텐츠 스크립트가 `<all_urls>`에 주입되므로 설치할 때 "모든 사이트의 데이터를 읽고 변경" 경고가 뜬다. 허용 목록 사이트에만 주입하도록 바꿀 수 있고, 그러면 사이트마다 한 번씩 허용을 눌러야 한다.

바깥으로 나가는 네트워크 요청은 없다. 키워드와 설정은 `chrome.storage`에만 있다.
