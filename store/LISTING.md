# 알록 — Chrome 웹 스토어 등록 정보

개발자 대시보드의 칸에 넣은 글과 자료. 2026-12-10 에 이 글로 제출했고, 무엇을 어디에 넣었는지는
맨 아래 「제출 기록」에 적어 뒀다. 영어 문구는 `store/LISTING.en.md`.

| 무엇 | 어디 |
| --- | --- |
| 패키지 | `allok-1.0.0.zip` (저장소 뿌리. `*.zip` 은 gitignore 대상) |
| 스토어 아이콘 128x128 | `icons/icon128.png` |
| 스크린샷 5장 (각 1280x800) | `store/screenshots/store-1.png` … `store-5.png` |
| 작은 프로모션 타일 440x280 | `store/promo/promo-440x280.png` |
| 마퀴 프로모션 타일 1400x560 | `store/promo/promo-1400x560.png` |
| 개인정보 처리방침 | https://ddiiwoong.github.io/allok-privacy/ (원본 `store/privacy.html`) |

필수는 아이콘 한 장과 스크린샷 한 장 이상이고 타일 둘은 선택이다
([공식 문서](https://developer.chrome.com/docs/webstore/cws-dashboard-listing)).

자료를 다시 만들려면 `bash store/shots/make-shots.sh`.
처리방침을 고쳤으면 `bash store/publish-privacy.sh`.

### 스크린샷 올리는 순서

1. 기사에 색칠된 모습 + 팝업 — 무엇을 하는 확장인지 한 장으로
2. 색 일곱 가지와 낱말별 규칙
3. 로그와 표에서 정규식 · 대소문자 구분
4. 적용 범위를 사이트별로
5. 페이지의 HTML 을 건드리지 않는다는 비교

## 제품 정보

### 이름

```
알록
```

### 간단한 설명 (요약, 132자 제한 · 아래는 83자)

목록과 검색 결과에서는 앞부분만 보이므로 무엇을 하는지부터 적는다.

```
정해 둔 낱말을 모든 페이지에서 찾아 색칠합니다. 색 일곱 가지 · 단어 단위 · 정규식 · 사이트별 끄기. 페이지의 HTML 을 건드리지 않습니다.
```

### 자세한 설명

```
알록은 정해 둔 낱말을 모든 웹페이지에서 찾아 색칠하는 Chrome 확장입니다.
한 번 넣어 두면 페이지를 열 때마다 알아서 칠해져 있고, 찾은 자리 사이는 단축키로 오갑니다.

■ 이런 때 씁니다
· 긴 문서나 기사에서 쫓고 있는 낱말이 어디 있는지 먼저 훑고 싶을 때
· 여러 페이지를 돌며 같은 키워드를 계속 확인할 때 — 조사, 채용 공고, 매물, 공시
· 로그나 대시보드에서 오류 코드나 ID 를 눈으로 가려야 할 때

■ 기능
· 키워드 여러 개, 색 일곱 가지. 낱말마다 색을 따로 줍니다
· 키워드별로 단어 단위 · 대소문자 구분 · 정규식을 켭니다
· 단어 단위가 한글에도 맞습니다. '서울' 이 '서울시' 에 걸리지 않습니다
· Alt+Shift+K 다음 매치, Alt+Shift+J 이전 매치, Alt+Shift+H 전체 켜고 끄기
· 지금 보고 있는 매치는 주황으로 구분합니다
· 찾은 개수를 툴바 아이콘 배지에 띄웁니다
· 페이지에서 글자를 선택하고 우클릭해 바로 더합니다
· 적용 범위를 사이트별로 정합니다 — 모든 사이트 / 목록만 제외 / 목록에서만
· 설정을 JSON 한 파일로 내보내고 가져옵니다

■ 페이지를 깨뜨리지 않습니다
옛 하이라이터들은 찾은 글자마다 <mark> 태그를 끼워 넣어 페이지의 HTML 을 고칩니다.
그러면 React · Vue 가 관리하는 DOM 이 어긋나고, 화면이 다시 그려질 때 하이라이트가
날아갑니다.

알록은 CSS Custom Highlight API 를 씁니다. 글자의 위치만 모아 브라우저에 넘기므로
HTML 을 전혀 건드리지 않습니다. 한 단락에서 네 곳을 색칠해도 그 단락은 텍스트 노드
하나 그대로입니다.

그래서 두 가지 제약이 있습니다.
· Chrome 105 이상이 필요합니다
· 입력창(input · textarea) 안의 글자에는 적용되지 않습니다

■ 데이터
바깥으로 나가는 네트워크 요청이 없습니다. 분석 도구도, 광고도, 원격 코드도 없습니다.
키워드와 설정은 Chrome 확장 저장소에만 있고, 페이지에서 읽은 글자는 그 자리에서 쓰고
버립니다.

처리방침: https://ddiiwoong.github.io/allok-privacy/
소스: https://github.com/ddiiwoong/allok (MIT)
```

### 카테고리

**기능 및 UI (Functionality & UI)** — 생산성 묶음에 있다. 대시보드의 카테고리는 2023년에 열한 개에서
세 묶음 열일곱 개로 바뀌었다([Chromium 공지](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/YS-HD7Ta3EQ)).
읽기·조사 도구로 분류하고 싶으면 **워크플로 및 계획**이 대안이다.

### 언어

```
한국어
```

패키지에 `_locales/ko` 와 `_locales/en` 이 들어 있으므로 대시보드에서 **English 목록도 열린다**.
영어 문구는 `store/LISTING.en.md`. 지역 드롭다운에서 English 를 고르고 그 문서의 글을 넣는다.

확장 **화면 문구도 번역돼 있다** — 팝업과 설정 페이지가 모든 글자를 `_locales` 에서 읽으므로
브라우저 지역이 영어면 영어 화면이 나온다.

이름(`extName`)은 한국어 지역에서 `알록`, 영어 지역에서 `Allok (알록)` 이다. 매니페스트의 `name` 이
`__MSG_extName__` 이므로 **스토어 목록에 보이는 제품 이름도 지역을 따른다** — 영어권 사용자에게는
`Allok (알록)` 으로 보인다. 찾고 타자로 칠 수 있는 로마자를 앞에 두고, 한글은 괄호로 남긴다.
제품의 본 이름은 기본 지역(`ko`)의 `알록` 이다.

## 개인정보 보호 탭

### 단일 목적 설명

```
사용자가 지정한 낱말을 웹페이지에서 찾아 강조 표시하고, 찾은 자리 사이를 이동하게 합니다.
```

### 권한 사유

심사자가 읽는 칸이라 한국어와 영어를 함께 적는다.

| 권한 | 사유 |
| --- | --- |
| `storage` | 사용자가 넣은 키워드·색·규칙과 적용 범위 설정을 저장하고 다시 읽기 위해 씁니다. 저장하는 값은 사용자가 직접 입력한 것뿐이고 외부로 보내지 않습니다. / Stores the user's own keywords, colors, per-keyword options and site scope settings. Nothing is sent anywhere. |
| `activeTab` | 툴바 팝업이 현재 탭의 콘텐츠 스크립트에 매치 개수를 묻고 "다음·이전 매치로 이동" 명령을 보내기 위해 씁니다. / Lets the toolbar popup ask the active tab for its match count and send navigation commands. |
| `contextMenus` | 페이지에서 선택한 글자를 우클릭 메뉴로 키워드 목록에 더하기 위해 씁니다. / Adds one context-menu item that turns the selected text into a keyword. |
| 모든 사이트 접근 (`content_scripts` 의 `<all_urls>`) | 키워드를 어느 페이지에서나 찾으려면 그 페이지에서 콘텐츠 스크립트가 실행돼야 합니다. 스크립트는 텍스트 노드를 읽어 매치 위치를 모으고 CSS Custom Highlight API 로 색을 그리는 일만 합니다. 페이지 내용을 저장하거나 전송하지 않으며, 네트워크 요청을 전혀 하지 않습니다. 사용자는 설정에서 제외 목록·허용 목록으로 실행 범위를 줄일 수 있습니다. / The content script must run on pages the user visits to find and highlight their keywords. It only reads text nodes and paints highlights; no page content is stored or transmitted and the extension makes no network requests. |

### 데이터 사용 공개

수집 항목은 **전부 "수집하지 않음"** 으로 둔다.

| 항목 | 답 |
| --- | --- |
| 개인 식별 정보 · 건강 · 금융 · 인증 정보 | 수집하지 않음 |
| 개인 통신 · 위치 · 웹 기록 · 사용자 활동 | 수집하지 않음 |
| 웹사이트 콘텐츠 | 수집하지 않음 (페이지 글자를 읽지만 저장·전송하지 않는다) |

인증 세 개는 모두 체크한다.

- 승인된 용도 외로 사용자 데이터를 쓰거나 넘기지 않습니다
- 사용자 데이터를 제3자에게 팔지 않습니다
- 신용도 평가나 대출 심사 등의 목적으로 쓰거나 넘기지 않습니다

원격 코드 사용: **아니요** (모든 코드가 패키지 안에 있다.)

### 개인정보 처리방침 URL

```
https://ddiiwoong.github.io/allok-privacy/
```

원본은 `store/privacy.html` 하나이고 `bash store/publish-privacy.sh` 가 공개 저장소
[ddiiwoong/allok-privacy](https://github.com/ddiiwoong/allok-privacy) 의 `index.html` 로 올린다.
공개된 글을 손으로 고치지 않는다.

## 배포 탭

- 공개 범위: 처음에는 **비공개로 올려 심사를 받고** 확인한 뒤 공개로 바꾸는 쪽이 안전하다.
- 배포 지역: 기본은 전 지역. 한국어만 넣었으므로 그대로 둬도 되고 한국으로 좁혀도 된다.

## 제출 기록

**2026-12-10 22:10 KST, 알록 1.0.0 을 심사에 제출했다. 상태 `검토 대기 중`.**

| 무엇 | 값 |
| --- | --- |
| 항목 ID | `badoehnaajalnfkfmkpjliifccipkccp` |
| 게시 후 주소 | https://chromewebstore.google.com/detail/badoehnaajalnfkfmkpjliifccipkccp |
| 대시보드 | https://chrome.google.com/webstore/devconsole/08e66b87-9d01-47b2-b9bc-42fbba98d5a5/badoehnaajalnfkfmkpjliifccipkccp/edit |
| 게시자 | ddiiwoong (ddiiwoong@gmail.com) |

넣은 것:

- 패키지 `allok-1.0.0.zip`. 제목은 매니페스트에서 와서 한국어 지역 `알록`, 영어 지역 `Allok (알록)`
- 한국어 등록정보: 이 문서의 자세한 설명 1,124자, 카테고리 **기능 및 UI**
- 영어 등록정보: `store/LISTING.en.md` 의 설명 1,889자. 패키지에 `_locales/en` 이 있어서 영어 지역이 열렸다
- 그래픽: 아이콘 `icons/icon128.png`, 스크린샷 5장과 타일 2장을 **전 언어 공통** 칸에 올렸다
  (지역별 칸은 비워 뒀다 — 스크린샷이 한국어 화면이고 영어판을 따로 만들지 않았다)
- 추가 입력란: 홈페이지 `https://github.com/ddiiwoong/allok`,
  지원 `https://github.com/ddiiwoong/allok/issues`. 공식 URL 은 사이트 소유 확인이 필요해 비워 뒀다
- 개인정보 보호: 전용 목적과 권한 사유 4개를 한·영 병기로, 데이터 수집 항목은 아홉 개 모두 체크 안 함,
  인증 3개 체크, 처리방침 URL `https://ddiiwoong.github.io/allok-privacy/`
- 배포: 공개 · 무료 · 전체 지역. 제출 창의 **"검토 통과 후 자동으로 게시"** 가 켜진 채로 들어갔으므로
  통과하면 따로 누를 것 없이 공개된다

제출하면서 걸린 것 두 가지:

- **게시 한도.** 공개로 바꾸자 제출 버튼이 막히고 "허용되는 최대 확장 프로그램 수인 2개를 게시했습니다"
  가 떴다. VertaPane(게시됨)과 갈무리(검토 대기 중)가 2/2 를 쓰고 있었다. 같은 창의 '상향 요청' 을
  누르니 즉시 "이제 최대 3개의 확장 프로그램을 게시할 수 있습니다" 로 올라갔다. 미등록(unlisted) 은
  이 한도에 들어가지 않아서, 공개로 바꾸기 전에는 제출 버튼이 살아 있었다
- **광범위한 호스트 권한.** `content_scripts` 의 `<all_urls>` 때문에 "자세한 검토가 필요해 게시가
  지연될 수 있다" 는 경고를 받고 그대로 제출했다. 모든 페이지에서 키워드를 찾는 것이 이 확장의 본
  기능이라 좁힐 수 없다. 심사는 영업일 며칠에서 몇 주까지 걸릴 수 있다. 또 "게시 취소하더라도 검토는
  취소되지 않으며, 진행 중인 검토가 끝나야 다시 제출할 수 있다"

심사 상태는 하루 한 번 자동으로 확인한다 — 크론 `allok-review-status`
(`~/.kiro/crew/crons/allok_review.py:check`). 상태 글자가 바뀔 때만 알리고, `게시됨` 이 되면
스스로 멈춘다.

## 확인한 것

- zip 안에 매니페스트가 **루트**에 있다(폴더로 한 겹 싸이면 거부된다). 매니페스트가 가리키는 파일
  11개가 모두 들어 있고, `.git`·README·`tools/`·`store/` 는 들어가지 않는다
- zip 안의 아이콘 4장이 `icons/` 의 파일과 sha256 이 같다
- 스크린샷 5장이 1280x800, 타일이 440x280 과 1400x560
- 처리방침 라이브 주소가 `store/privacy.html` 과 바이트 단위로 같다
- 스크린샷에 보이는 팝업·설정·하이라이트는 저장소의 실제 코드(`popup.js` · `options.js` ·
  `highlighter.js`)를 그대로 렌더한 것이다. `store/shots/stub.js` 가 `chrome.*` 만 메모리로 대신한다
- 팝업의 "매치 18개 · 3번째"와 규칙별 개수(4·4·3·4·3), 로그 화면의 27개(4·7·4·5·7)는 손으로 적은
  숫자가 아니라 같은 규칙으로 실제 `highlighter.js` 를 돌려 측정한 값이다
- 다섯째 장의 "자식 노드 1개 · 끼워 넣은 요소 0개"도 색칠한 뒤 그 단락의 `innerHTML` 을 읽어
  확인한 값이다
- **실제 Chrome 158 에 확장을 올려 확인했다**(CDP `Extensions.loadUnpacked`). 매니페스트 이름이
  `_locales` 에서 `알록` 으로 풀리고, 콘텐츠 스크립트가 같은 규칙으로 매치 18개(4·4·3·4·3)를 찾고,
  툴바 배지에 `18` 이 찍히고, 단락은 자식 노드 1개·`mark` 태그 0개로 남고, 매치 이동이
  앞뒤로 동작한다. Chrome 137 부터 `--load-extension` 은 무시되므로 CDP 로 올려야 한다
- 시험 49개가 통과한다(`npm test`). 동기화 한도를 넘었을 때 값이 날아가지 않는지, 한도 아래로
  줄이면 다시 동기화로 돌아오는지, 두 지역의 메시지 키가 맞는지, 화면 문구에 한글이 박히지
  않았는지가 여기 들어 있다
- **영어 지역 화면을 진웅이 영어 환경에서 직접 확인했다**(2026-12-10). 이 기계는 시스템 언어가
  한국어이고 macOS 에서는 `--lang` 이 무시되므로, 지역 전환은 사람이 보는 쪽이 유일한 길이었다
- 같은 저장 대체 경로를 **실제 Chrome 의 진짜 한도**에 대고도 확인했다. 규칙 120개는
  14,066바이트여서 Chrome 이 `Resource::kQuotaBytesPerItem quota exceeded` 로 거부하고,
  그때 알록은 던지지 않고 기기 저장으로 떨어지며 설정과 규칙을 둘 다 지킨다
