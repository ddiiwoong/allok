// 스토어 스크린샷용 chrome API 대역.
//
// 확장 코드(palette.js · store.js · highlighter.js · popup.js · options.js)는
// make-shots.sh 가 src/ 에서 그대로 복사해 온다. 복사본은 커밋하지 않는다 —
// 두 벌을 두면 한쪽만 바뀌어 스크린샷이 실제 화면과 어긋난다.
//
// 이 파일만 chrome.* 를 메모리로 흉내 내서, 브라우저에 확장을 올리지 않고도
// 실제 코드가 실제 데이터로 렌더되게 한다.
//
// 한 파일이 세 쪽을 다 맡는다.
//   - 기사 페이지: highlighter.js 가 onMessage 핸들러를 등록하므로 tabs.sendMessage 를
//     그 핸들러로 그대로 흘려보낸다. 매치 수는 거기서 실제로 계산된 값이다.
//   - 팝업 · 설정: 등록된 핸들러가 없으므로 TAB_STATE 를 돌려준다. 이 숫자는
//     같은 규칙으로 기사 페이지를 렌더해 측정한 값을 적어 둔 것이다(아래 주석).

// 아래 세 값은 쪽에서 먼저 정해 두면 그것을 쓴다(page2.html 처럼 다른 규칙으로
// 렌더하는 쪽이 있다). 정해 두지 않았으면 이 기본값을 쓴다.
window.HL_SHOT_RULES = window.HL_SHOT_RULES || [
  { id: 'r1', text: '전고체', color: 'yellow', enabled: true, wholeWord: false, caseSensitive: false, regex: false },
  { id: 'r2', text: '리튬', color: 'green', enabled: true, wholeWord: true, caseSensitive: false, regex: false },
  { id: 'r3', text: '양극재', color: 'blue', enabled: true, wholeWord: false, caseSensitive: false, regex: false },
  { id: 'r4', text: '2027', color: 'orange', enabled: true, wholeWord: false, caseSensitive: false, regex: false },
  { id: 'r5', text: '\\d+(?:\\.\\d+)?GWh', color: 'pink', enabled: true, wholeWord: false, caseSensitive: false, regex: true },
];

window.HL_SHOT_SETTINGS = window.HL_SHOT_SETTINGS || {
  enabled: true,
  siteMode: 'blocklist',
  blocklist: ['mail.google.com', 'docs.google.com'],
  allowlist: [],
  maxMatches: 5000,
  showBadge: true,
  smoothScroll: true,
};

// page.html 을 렌더하면 제목에 실제 측정값이 찍힌다. 그 값을 여기에 옮겨 적는다.
// 측정값(store/shots/page.html, 위 규칙): total 18, cursor 2,
//   counts r1:4(전고체) r2:4(리튬·단어 단위) r3:3(양극재) r4:4(2027) r5:3(정규식)
window.HL_SHOT_TAB_STATE = {
  ok: true,
  supported: true,
  activeHere: true,
  total: 18,
  cursor: 2,
  counts: { r1: 4, r2: 4, r3: 3, r4: 4, r5: 3 },
};

window.HL_SHOT_TAB = {
  id: 1,
  url: 'https://techreport.example.com/battery/solid-state',
  title: '전고체 배터리, 양산까지 남은 숙제',
};

(function () {
  const data = { rules: window.HL_SHOT_RULES, settings: window.HL_SHOT_SETTINGS };
  const listeners = [];

  /** 콘텐츠 스크립트가 등록한 핸들러에 메시지를 넣고 답을 받는다. */
  window.__hlMessage = (msg) =>
    new Promise((resolve) => {
      let answered = false;
      for (const fn of listeners) {
        const kept = fn(msg, null, (value) => {
          answered = true;
          resolve(value);
        });
        if (kept === true) return;
      }
      if (!answered) resolve(null);
    });

  function canned(msg) {
    const s = window.HL_SHOT_TAB_STATE;
    if (!msg || typeof msg.type !== 'string') return null;
    if (msg.type === 'HL_STATE') return s;
    if (msg.type === 'HL_NAV' || msg.type === 'HL_GOTO_RULE') {
      return { ok: true, total: s.total, cursor: s.cursor };
    }
    return { ok: true };
  }

  const area = {
    get: async () => ({ rules: data.rules, settings: data.settings }),
    set: async (patch) => {
      Object.assign(data, patch);
    },
    remove: async () => {},
  };

  window.chrome = {
    storage: { sync: area, local: area, onChanged: { addListener() {} } },
    runtime: {
      id: 'allok-shot',
      sendMessage: async () => undefined,
      onMessage: { addListener: (fn) => listeners.push(fn) },
      openOptionsPage() {},
      getURL: (p) => p,
    },
    tabs: {
      // 기사 페이지에서는 살아 있는 콘텐츠 스크립트로, 팝업에서는 측정값으로.
      query: async () => [listeners.length ? { id: 1, url: location.href, title: document.title } : window.HL_SHOT_TAB],
      sendMessage: async (_id, msg) => (listeners.length ? window.__hlMessage(msg) : canned(msg)),
      create() {},
    },
    i18n: {
      /**
       * 화면 문구는 make-shots.sh 가 올려 둔 _locales 의 실제 메시지에서 온다.
       * $1 치환은 chrome.i18n 과 같은 모양으로 흉내 낸다.
       */
      getMessage(key, subs) {
        const entry = (window.HL_SHOT_MESSAGES || {})[key];
        if (!entry) return '';
        let text = entry.message;
        const list = Array.isArray(subs) ? subs : subs == null ? [] : [subs];
        list.forEach((value, i) => {
          text = text.split('$' + (i + 1)).join(String(value));
        });
        return text;
      },
      getUILanguage: () => window.HL_SHOT_LOCALE || 'ko',
    },
  };
})();
