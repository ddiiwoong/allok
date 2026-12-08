/**
 * 저장소 접근과 규칙 해석.
 *
 * 규칙 하나(Rule):
 *   { id, text, color, enabled, wholeWord, caseSensitive, regex }
 *
 * 패턴 컴파일이 여기 있는 이유: 설정 화면이 저장 전에 정규식을 검증할 때와
 * 콘텐츠 스크립트가 실제로 찾을 때가 같은 함수를 써야 "설정에서는 통과했는데
 * 페이지에서는 안 걸리는" 어긋남이 생기지 않는다.
 */

const HL_STORE_AREA = 'sync'; // 기기 간 동기화. 용량이 모자라면 'local'로 바꾼다.

function hlNewRuleId() {
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** 저장된 규칙 하나를 현재 스키마로 맞춘다. 깨진 항목은 null. */
function hlNormalizeRule(raw) {
  if (!raw || typeof raw.text !== 'string') return null;
  const text = raw.text;
  if (!text.trim()) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : hlNewRuleId(),
    text,
    color: hlColor(raw.color).id,
    enabled: raw.enabled !== false,
    wholeWord: raw.wholeWord === true,
    caseSensitive: raw.caseSensitive === true,
    regex: raw.regex === true,
  };
}

function hlNormalizeSettings(raw) {
  const s = Object.assign({}, HL_DEFAULT_SETTINGS, raw || {});
  if (!['all', 'blocklist', 'allowlist'].includes(s.siteMode)) s.siteMode = 'all';
  s.blocklist = Array.isArray(s.blocklist) ? s.blocklist.filter((x) => typeof x === 'string' && x.trim()) : [];
  s.allowlist = Array.isArray(s.allowlist) ? s.allowlist.filter((x) => typeof x === 'string' && x.trim()) : [];
  const n = Number(s.maxMatches);
  s.maxMatches = Number.isFinite(n) ? Math.min(50000, Math.max(100, Math.round(n))) : HL_DEFAULT_SETTINGS.maxMatches;
  s.enabled = s.enabled !== false;
  s.showBadge = s.showBadge !== false;
  s.smoothScroll = s.smoothScroll !== false;
  return s;
}

/** { rules, settings } 를 읽어 항상 정규화된 형태로 돌려준다. */
async function hlLoadState() {
  const got = await chrome.storage[HL_STORE_AREA].get(['rules', 'settings']);
  const rules = Array.isArray(got.rules) ? got.rules.map(hlNormalizeRule).filter(Boolean) : [];
  return { rules, settings: hlNormalizeSettings(got.settings) };
}

async function hlSaveRules(rules) {
  const clean = rules.map(hlNormalizeRule).filter(Boolean);
  await chrome.storage[HL_STORE_AREA].set({ rules: clean });
  return clean;
}

async function hlSaveSettings(patch) {
  const got = await chrome.storage[HL_STORE_AREA].get('settings');
  const next = hlNormalizeSettings(Object.assign({}, got.settings, patch));
  await chrome.storage[HL_STORE_AREA].set({ settings: next });
  return next;
}

/** URL -> 호스트명. 해석 불가면 빈 문자열. */
function hlHostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/** 'example.com' 은 서브도메인까지, '*.example.com' 도 같은 뜻으로 받는다. */
function hlHostMatches(pattern, host) {
  const p = String(pattern).trim().toLowerCase().replace(/^\*\./, '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!p || !host) return false;
  return host === p || host.endsWith('.' + p);
}

/** 이 URL에서 하이라이트를 돌려야 하는가. */
function hlSiteEnabled(settings, url) {
  if (!settings.enabled) return false;
  if (!/^https?:|^file:/.test(String(url))) return false;
  const host = hlHostOf(url);
  if (settings.siteMode === 'blocklist') {
    return !settings.blocklist.some((p) => hlHostMatches(p, host));
  }
  if (settings.siteMode === 'allowlist') {
    return settings.allowlist.some((p) => hlHostMatches(p, host));
  }
  return true;
}

function hlEscapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 규칙 -> RegExp. 못 만들면 null.
 *
 * 단어 경계에 \b 를 쓰지 않는다: \b 는 ASCII 기준이라 한글에서는 전혀 맞지 않는다.
 * 대신 유니코드 문자/숫자/밑줄을 "단어 글자"로 보고 전후를 lookaround 로 막는다.
 */
function hlCompileRule(rule) {
  let source;
  if (rule.regex) {
    source = rule.text;
  } else {
    source = hlEscapeRegExp(rule.text);
    if (rule.wholeWord) source = '(?<![\\p{L}\\p{N}_])' + source + '(?![\\p{L}\\p{N}_])';
  }
  const flags = 'gu' + (rule.caseSensitive ? '' : 'i');
  try {
    return new RegExp(source, flags);
  } catch {
    // 사용자 정규식이 u 플래그와 안 맞는 경우(예: 이스케이프 안 한 '-')를 한 번 더 봐준다.
    if (!rule.regex) return null;
    try {
      return new RegExp(source, 'g' + (rule.caseSensitive ? '' : 'i'));
    } catch {
      return null;
    }
  }
}

if (typeof globalThis !== 'undefined') {
  Object.assign(globalThis, {
    hlNewRuleId,
    hlNormalizeRule,
    hlNormalizeSettings,
    hlLoadState,
    hlSaveRules,
    hlSaveSettings,
    hlHostOf,
    hlHostMatches,
    hlSiteEnabled,
    hlEscapeRegExp,
    hlCompileRule,
  });
}
