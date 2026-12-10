/**
 * 색 팔레트와 기본값.
 *
 * 콘텐츠 스크립트 · 팝업 · 설정 페이지 · 서비스 워커가 모두 읽는다.
 * MV3 콘텐츠 스크립트는 ES 모듈을 못 쓰므로 일반 스크립트로 두고 전역에 올린다.
 */

/** 하이라이트 이름 접두사. ::highlight(kwhl-<colorId>) 와 짝이 맞아야 한다. */
const HL_PREFIX = 'kwhl-';

/** 현재 선택된 매치에 쓰는 하이라이트 이름. */
const HL_ACTIVE = 'kwhl-active';

/**
 * 색 7종. bg/fg 값은 src/content/highlight.css 의 ::highlight() 규칙과
 * 반드시 같아야 한다(한쪽만 바꾸면 미리보기와 실제 색이 달라진다).
 *
 * nameKey 는 _locales 의 메시지 키다. 화면에 보일 때 hlMsg(nameKey) 로 푼다 —
 * 콘텐츠 스크립트에는 i18n 이 올라가지 않으므로 여기서 미리 풀지 않는다.
 */
const HL_PALETTE = [
  { id: 'yellow', nameKey: 'colorYellow', bg: '#ffe066', fg: '#1f2937' },
  { id: 'green', nameKey: 'colorGreen', bg: '#8ce99a', fg: '#14281a' },
  { id: 'blue', nameKey: 'colorBlue', bg: '#74c0fc', fg: '#0b2545' },
  { id: 'pink', nameKey: 'colorPink', bg: '#faa2c1', fg: '#3d0a1f' },
  { id: 'orange', nameKey: 'colorOrange', bg: '#ffc078', fg: '#3b2300' },
  { id: 'purple', nameKey: 'colorPurple', bg: '#d0bfff', fg: '#241046' },
  { id: 'cyan', nameKey: 'colorCyan', bg: '#66d9e8', fg: '#07303a' },
];

const HL_DEFAULT_COLOR = HL_PALETTE[0].id;

/** 설정 기본값. 저장된 값과 머지해서 쓰므로 키가 늘어나도 기존 설치가 깨지지 않는다. */
const HL_DEFAULT_SETTINGS = {
  enabled: true,
  /** 'all' = 모든 사이트 · 'blocklist' = 목록만 제외 · 'allowlist' = 목록에서만 */
  siteMode: 'all',
  blocklist: [],
  allowlist: [],
  /** 한 프레임에서 찾을 매치 상한. 거대한 페이지가 멈추는 것을 막는다. */
  maxMatches: 5000,
  /** 매치 개수를 툴바 아이콘 배지에 표시 */
  showBadge: true,
  /** 이동할 때 부드럽게 스크롤 */
  smoothScroll: true,
};

/** colorId -> 팔레트 항목. 모르는 값이면 기본색으로 떨어뜨린다. */
function hlColor(colorId) {
  return HL_PALETTE.find((c) => c.id === colorId) || HL_PALETTE[0];
}

if (typeof globalThis !== 'undefined') {
  globalThis.HL_PREFIX = HL_PREFIX;
  globalThis.HL_ACTIVE = HL_ACTIVE;
  globalThis.HL_PALETTE = HL_PALETTE;
  globalThis.HL_DEFAULT_COLOR = HL_DEFAULT_COLOR;
  globalThis.HL_DEFAULT_SETTINGS = HL_DEFAULT_SETTINGS;
  globalThis.hlColor = hlColor;
}
