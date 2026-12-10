/**
 * 서비스 워커.
 *
 * 하는 일 셋: 툴바 배지에 매치 수 표시 · 단축키 처리 · 우클릭으로 선택 글자 추가.
 * MV3 워커는 언제든 잠들기 때문에 메모리 상태(배지 집계)는 깨져도 되는 값만 담는다.
 */

importScripts('/src/lib/i18n.js', '/src/lib/palette.js', '/src/lib/store.js');

/** tabId -> (frameId -> 매치 수). 프레임마다 따로 세서 합한다. */
const tabCounts = new Map();

function sumForTab(tabId) {
  const frames = tabCounts.get(tabId);
  if (!frames) return 0;
  let total = 0;
  for (const n of frames.values()) total += n;
  return total;
}

async function paintBadge(tabId) {
  const { settings } = await hlLoadState();
  const total = sumForTab(tabId);
  const show = settings.showBadge && settings.enabled && total > 0;
  try {
    await chrome.action.setBadgeText({ tabId, text: show ? String(Math.min(total, 9999)) : '' });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#f76707' });
  } catch {
    /* 탭이 이미 닫힌 경우 */
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type !== 'HL_COUNT' || !sender.tab) return undefined;
  const tabId = sender.tab.id;
  const frameId = sender.frameId ?? 0;
  let frames = tabCounts.get(tabId);
  if (!frames) tabCounts.set(tabId, (frames = new Map()));
  frames.set(frameId, Number(msg.total) || 0);
  paintBadge(tabId);
  reply?.({ ok: true });
  return false;
});

chrome.tabs.onRemoved.addListener((tabId) => tabCounts.delete(tabId));

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') {
    tabCounts.delete(tabId);
    paintBadge(tabId);
  }
});

// ------------------------------------------------------------------- 단축키

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

/** 콘텐츠 스크립트가 없는 페이지(chrome://, 웹스토어 등)에서는 조용히 실패해야 한다. */
async function tellTab(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message, { frameId: 0 });
  } catch {
    return null;
  }
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-enabled') {
    const { settings } = await hlLoadState();
    await hlSaveSettings({ enabled: !settings.enabled });
    const tab = await activeTab();
    if (tab?.id != null) paintBadge(tab.id);
    return;
  }
  if (command === 'next-match' || command === 'prev-match') {
    const tab = await activeTab();
    if (tab?.id != null) {
      await tellTab(tab.id, { type: 'HL_NAV', direction: command === 'next-match' ? 1 : -1 });
    }
  }
});

// ---------------------------------------------------------------- 우클릭 메뉴

const MENU_ID = 'kwhl-add-selection';

function installMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: hlMsg('contextMenuAdd'),
      contexts: ['selection'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => installMenu());
chrome.runtime.onStartup.addListener(() => installMenu());

/** 아직 안 쓴 색을 먼저 고른다 — 새 키워드가 기존 것과 안 섞이게. */
function pickColor(rules) {
  const used = new Set(rules.map((r) => r.color));
  const free = HL_PALETTE.find((c) => !used.has(c.id));
  if (free) return free.id;
  return HL_PALETTE[rules.length % HL_PALETTE.length].id;
}

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== MENU_ID) return;
  const text = String(info.selectionText || '').trim().replace(/\s+/g, ' ');
  if (!text) return;

  const { rules } = await hlLoadState();
  const already = rules.find((r) => !r.regex && r.text.toLowerCase() === text.toLowerCase());
  if (already) {
    if (!already.enabled) {
      already.enabled = true;
      await hlSaveRules(rules);
    }
    return;
  }
  rules.push(hlNormalizeRule({ text, color: pickColor(rules), enabled: true }));
  await hlSaveRules(rules);
  // 저장소 변경을 콘텐츠 스크립트가 듣고 있으므로 따로 깨우지 않아도 다시 그려진다.
});
