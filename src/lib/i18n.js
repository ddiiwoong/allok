/**
 * 지역화 도우미.
 *
 * 화면에 보이는 글자는 모두 _locales 에서 온다. 빌드 단계가 없으므로 HTML 에는
 * data-i18n* 표식만 달고 hlApplyI18n 이 열릴 때 채운다.
 *
 * 확장 이름(messages.json 의 extName)은 기본 지역에서 한글 '알록' 이고, 다른 지역은
 * 읽는 사람에게 맞춰 순서를 바꾼다(영어는 'Allok (알록)'). 한글은 어디서도 빼지 않는다.
 */

/** 메시지 하나. 없으면 키 이름을 그대로 돌려줘서 빠진 키가 화면에 드러나게 한다. */
function hlMsg(key, subs) {
  const api = typeof chrome !== 'undefined' && chrome.i18n;
  const got = api && chrome.i18n.getMessage ? chrome.i18n.getMessage(key, subs) : '';
  return got || key;
}

/**
 * data-i18n 표식을 채운다. <title> 에 달아도 된다(textContent 가 문서 제목이다).
 *
 *   data-i18n             → textContent
 *   data-i18n-title       → title 속성
 *   data-i18n-placeholder → placeholder 속성
 *   data-i18n-aria        → aria-label 속성
 */
function hlApplyI18n(root) {
  const scope = root || document;
  const jobs = [
    ['data-i18n', (node, text) => { node.textContent = text; }],
    ['data-i18n-title', (node, text) => node.setAttribute('title', text)],
    ['data-i18n-placeholder', (node, text) => node.setAttribute('placeholder', text)],
    ['data-i18n-aria', (node, text) => node.setAttribute('aria-label', text)],
  ];
  for (const [attr, apply] of jobs) {
    for (const node of scope.querySelectorAll('[' + attr + ']')) {
      apply(node, hlMsg(node.getAttribute(attr)));
    }
  }
  // 문서 언어를 브라우저 지역에 맞춘다. 읽어 주는 목소리와 줄바꿈 규칙이 여기에 걸린다.
  if (scope === document && typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getUILanguage) {
    document.documentElement.lang = chrome.i18n.getUILanguage();
  }
}

if (typeof globalThis !== 'undefined') {
  Object.assign(globalThis, { hlMsg, hlApplyI18n });
}
