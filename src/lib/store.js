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

/*
 * 저장 영역: sync 를 먼저 쓰고, 한도에 걸리면 local 로 떨어진다.
 *
 * chrome.storage.sync 의 항목당 한도는 8,192바이트인데 규칙 전체가 'rules' 한 항목에
 * 들어간다. 실측하면 짧은 한글 키워드 하나가 약 117바이트이므로(규칙 120개 = 14,066바이트,
 * Chrome 158) 키워드가 일흔 개 안팎을 넘으면 set 이 'Resource::kQuotaBytesPerItem quota
 * exceeded' 로 거부된다. 그걸 그냥 흘리면 화면에는 저장된 것처럼 보이고 값은 날아간다.
 * 그래서 아래 hlWrite 가 local 로 떨어뜨리고 그 사실을 깃발로 남긴다.
 *
 * 떨어질 때와 돌아올 때 모두 '전체'를 옮긴다. 한쪽 키만 옮기면 다른 키가 그 영역에
 * 없어서 기본값으로 되돌아간다(예: rules 만 떨어뜨리면 사이트 목록이 사라진다).
 */
const HL_SYNC_AREA = 'sync';
const HL_LOCAL_AREA = 'local';
/** 이 기기에만 저장 중임을 나타내는 깃발. local 에만 둔다 — 동기화되면 안 된다. */
const HL_LOCAL_ONLY_KEY = 'hlLocalOnly';
/** 한 덩이로 옮겨 다니는 키들. */
const HL_STATE_KEYS = ['rules', 'settings'];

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

/** 지금 진짜 값이 들어 있는 영역. 깃발이 서 있으면 local 이다. */
async function hlActiveArea() {
  try {
    const got = await chrome.storage[HL_LOCAL_AREA].get(HL_LOCAL_ONLY_KEY);
    return got[HL_LOCAL_ONLY_KEY] === true ? HL_LOCAL_AREA : HL_SYNC_AREA;
  } catch {
    return HL_LOCAL_AREA;
  }
}

/** 이 기기에만 저장되고 있는가. 화면 안내에 쓴다. */
async function hlIsLocalOnly() {
  return (await hlActiveArea()) === HL_LOCAL_AREA;
}

async function hlSetLocalOnly(on) {
  try {
    if (on) await chrome.storage[HL_LOCAL_AREA].set({ [HL_LOCAL_ONLY_KEY]: true });
    else await chrome.storage[HL_LOCAL_AREA].remove(HL_LOCAL_ONLY_KEY);
  } catch {
    // local 쓰기까지 막히면 더 할 수 있는 일이 없다. 깃발만 못 남는다.
  }
}

/** 영역 하나에서 상태 전체를 읽는다. 실패하면 빈 객체. */
async function hlReadArea(area) {
  try {
    return (await chrome.storage[area].get(HL_STATE_KEYS)) || {};
  } catch {
    return {};
  }
}

/**
 * 상태 조각을 저장한다. 돌려주는 값은 실제로 쓴 영역 이름.
 *
 * 순서가 중요하다. 떨어질 때는 값을 local 에 안전하게 둔 다음 깃발을 세우고,
 * 돌아올 때는 local 의 전체가 sync 에 들어간 뒤에야 깃발을 내린다. 반대로 하면
 * 중간에 끊겼을 때 비어 있는 영역을 진짜로 읽는다.
 */
async function hlWrite(patch) {
  if ((await hlActiveArea()) === HL_SYNC_AREA) {
    try {
      await chrome.storage[HL_SYNC_AREA].set(patch);
      return HL_SYNC_AREA;
    } catch {
      // sync 에 있던 나머지를 먼저 옮기고, 그 위에 이번 조각을 덮는다.
      const whole = await hlReadArea(HL_SYNC_AREA);
      try {
        await chrome.storage[HL_LOCAL_AREA].set(Object.assign({}, whole, patch));
        await hlSetLocalOnly(true);
      } catch {
        // local 도 막혔다. 이번 저장은 어디에도 남지 않는다.
      }
      return HL_LOCAL_AREA;
    }
  }

  // 이미 기기 저장 모드. 값을 먼저 안전하게 두고 sync 로 돌아갈 수 있는지 시험한다.
  try {
    await chrome.storage[HL_LOCAL_AREA].set(patch);
  } catch {
    return HL_LOCAL_AREA;
  }
  const whole = await hlReadArea(HL_LOCAL_AREA);
  try {
    await chrome.storage[HL_SYNC_AREA].set({
      rules: Array.isArray(whole.rules) ? whole.rules : [],
      settings: hlNormalizeSettings(whole.settings),
    });
    await hlSetLocalOnly(false);
    return HL_SYNC_AREA;
  } catch {
    return HL_LOCAL_AREA;
  }
}

/** { rules, settings } 를 읽어 항상 정규화된 형태로 돌려준다. */
async function hlLoadState() {
  const got = await hlReadArea(await hlActiveArea());
  const rules = Array.isArray(got.rules) ? got.rules.map(hlNormalizeRule).filter(Boolean) : [];
  return { rules, settings: hlNormalizeSettings(got.settings) };
}

async function hlSaveRules(rules) {
  const clean = rules.map(hlNormalizeRule).filter(Boolean);
  await hlWrite({ rules: clean });
  return clean;
}

async function hlSaveSettings(patch) {
  const got = await hlReadArea(await hlActiveArea());
  const next = hlNormalizeSettings(Object.assign({}, got.settings, patch));
  await hlWrite({ settings: next });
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
    HL_SYNC_AREA,
    HL_LOCAL_AREA,
    HL_LOCAL_ONLY_KEY,
    HL_STATE_KEYS,
    hlNewRuleId,
    hlNormalizeRule,
    hlNormalizeSettings,
    hlActiveArea,
    hlIsLocalOnly,
    hlWrite,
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
