/**
 * 팝업.
 *
 * 규칙 추가/끄기/삭제와 매치 이동만 담당한다. 세부 설정은 설정 페이지로 보낸다.
 * 매치 수는 저장소가 아니라 "지금 보고 있는 탭의 콘텐츠 스크립트"에서 물어온다.
 */

const el = (id) => document.getElementById(id);

let rules = [];
let settings = Object.assign({}, HL_DEFAULT_SETTINGS);
let tab = null;
let pickedColor = HL_DEFAULT_COLOR;
let counts = {};

// ------------------------------------------------------------------- 탭 통신

async function askTab(message) {
  if (tab?.id == null) return null;
  try {
    return await chrome.tabs.sendMessage(tab.id, message, { frameId: 0 });
  } catch {
    return null; // chrome:// 같은 페이지에는 콘텐츠 스크립트가 없다
  }
}

// -------------------------------------------------------------------- 렌더

function renderSwatches() {
  const box = el('swatches');
  box.querySelectorAll('.swatch').forEach((n) => n.remove());
  for (const color of HL_PALETTE) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.backgroundColor = color.bg;
    b.title = hlMsg(color.nameKey);
    b.setAttribute('aria-label', hlMsg(color.nameKey));
    b.setAttribute('aria-pressed', String(color.id === pickedColor));
    b.addEventListener('click', () => {
      pickedColor = color.id;
      renderSwatches();
      el('keyword').focus();
    });
    box.appendChild(b);
  }
}

function renderRules() {
  const list = el('rules');
  list.textContent = '';
  el('empty').hidden = rules.length > 0;

  for (const rule of rules) {
    const li = document.createElement('li');
    li.className = 'rule' + (rule.enabled ? '' : ' off');

    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.backgroundColor = hlColor(rule.color).bg;
    li.appendChild(dot);

    const text = document.createElement('button');
    text.type = 'button';
    text.className = 'text';
    text.textContent = rule.text;
    text.title = hlMsg('ruleGotoTitle');
    text.addEventListener('click', async () => {
      const res = await askTab({ type: 'HL_GOTO_RULE', ruleId: rule.id });
      if (res) showCount(res.total, res.cursor);
    });
    li.appendChild(text);

    if (rule.regex || rule.wholeWord || rule.caseSensitive) {
      const flag = document.createElement('span');
      flag.className = 'flag';
      flag.textContent = [rule.regex ? '.*' : '', rule.wholeWord ? hlMsg('flagWord') : '', rule.caseSensitive ? 'Aa' : '']
        .filter(Boolean)
        .join(' ');
      li.appendChild(flag);
    }

    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = String(counts[rule.id] ?? 0);
    li.appendChild(badge);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'icon';
    toggle.textContent = rule.enabled ? '◉' : '○';
    toggle.title = hlMsg(rule.enabled ? 'ruleTurnOff' : 'ruleTurnOn');
    toggle.setAttribute(
      'aria-label',
      hlMsg(rule.enabled ? 'ruleTurnOffAria' : 'ruleTurnOnAria', [rule.text]),
    );
    toggle.addEventListener('click', async () => {
      rule.enabled = !rule.enabled;
      rules = await hlSaveRules(rules);
      renderRules();
      syncNotice();
      refreshCounts();
    });
    li.appendChild(toggle);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'icon';
    remove.textContent = '✕';
    remove.title = hlMsg('actionDelete');
    remove.setAttribute('aria-label', hlMsg('ruleDeleteAria', [rule.text]));
    remove.addEventListener('click', async () => {
      rules = await hlSaveRules(rules.filter((r) => r.id !== rule.id));
      renderRules();
      syncNotice();
      refreshCounts();
    });
    li.appendChild(remove);

    list.appendChild(li);
  }
}

function showCount(total, cursor) {
  el('count').textContent =
    cursor >= 0 && total > 0
      ? hlMsg('countPosition', [String(total), String(cursor + 1)])
      : hlMsg('countMatches', [String(total)]);
}

async function refreshCounts() {
  const state = await askTab({ type: 'HL_STATE' });
  if (!state) {
    counts = {};
    el('count').textContent = hlMsg('noticeInactive');
    renderRules();
    return;
  }
  counts = state.counts || {};
  showCount(state.total, state.cursor);
  if (!state.supported) {
    note(hlMsg('noticeUnsupported'));
  } else if (!state.activeHere) {
    note(hlMsg(settings.enabled ? 'noticeSiteOff' : 'noticeAllOff'));
  } else {
    note('');
  }
  renderRules();
}

function note(message) {
  const n = el('notice');
  n.textContent = message;
  n.hidden = !message;
}

/**
 * 기기 저장 모드로 떨어졌는지 보고 안내를 켜거나 끈다.
 * 키워드를 지워 한도 아래로 내려가면 저장이 sync 로 돌아가므로 안내도 사라져야 한다.
 * 더 급한 알림(브라우저 미지원 등)이 떠 있으면 건드리지 않는다.
 */
async function syncNotice() {
  const message = hlMsg('noticeLocalOnly');
  const current = el('notice').textContent;
  if (current && current !== message) return;
  note((await hlIsLocalOnly()) ? message : '');
}

function renderSettings() {
  el('master').checked = settings.enabled;
  el('master-text').textContent = hlMsg(settings.enabled ? 'stateOn' : 'stateOff');

  const host = hlHostOf(tab?.url || '');
  const label = el('site-label');
  const box = el('site-off');
  const wrap = label.closest('.site');
  if (!host) {
    box.disabled = true;
    label.textContent = hlMsg('siteNone');
    if (wrap) wrap.title = hlMsg('siteNoneTitle');
    return;
  }
  // 호스트 이름은 길이 제한이 없어서(긴 서브도메인·국가 코드) 340px 팝업의 하단
  // 한 줄을 밀어낸다. 보이는 글자는 고정하고 어느 사이트인지는 툴팁으로 알린다.
  label.textContent = hlMsg('siteOffLabel');
  if (wrap) wrap.title = hlMsg('siteOffHostTitle', [host]);
  // 사이트별 끄기는 blocklist 모드에서만 뜻이 있다. allowlist 모드면 설정 페이지로.
  if (settings.siteMode === 'allowlist') {
    box.disabled = true;
    label.textContent = hlMsg('siteAllowlistMode');
    if (wrap) wrap.title = hlMsg('siteAllowlistModeTitle', [host]);
    return;
  }
  box.disabled = false;
  box.checked = settings.blocklist.some((p) => hlHostMatches(p, host));
}

// -------------------------------------------------------------------- 이벤트

el('add-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = el('keyword');
  const text = input.value.trim();
  if (!text) return;

  const duplicate = rules.find((r) => !r.regex && r.text.toLowerCase() === text.toLowerCase());
  if (duplicate) {
    duplicate.enabled = true;
    duplicate.color = pickedColor;
  } else {
    rules.push(
      hlNormalizeRule({
        text,
        color: pickedColor,
        enabled: true,
        wholeWord: el('whole-word').checked,
        caseSensitive: el('case-sensitive').checked,
      }),
    );
  }
  rules = await hlSaveRules(rules);
  input.value = '';
  renderRules();
  syncNotice();
  // 저장 후 콘텐츠 스크립트가 다시 계산할 틈을 준다.
  setTimeout(refreshCounts, 350);
});

el('master').addEventListener('change', async (event) => {
  settings = await hlSaveSettings({ enabled: event.target.checked });
  renderSettings();
  setTimeout(refreshCounts, 350);
});

el('site-off').addEventListener('change', async (event) => {
  const host = hlHostOf(tab?.url || '');
  if (!host) return;
  let blocklist = settings.blocklist.filter((p) => !hlHostMatches(p, host));
  if (event.target.checked) blocklist = blocklist.concat(host);
  settings = await hlSaveSettings({ siteMode: 'blocklist', blocklist });
  renderSettings();
  setTimeout(refreshCounts, 350);
});

el('prev').addEventListener('click', async () => {
  const res = await askTab({ type: 'HL_NAV', direction: -1 });
  if (res) showCount(res.total, res.cursor);
});

el('next').addEventListener('click', async () => {
  const res = await askTab({ type: 'HL_NAV', direction: 1 });
  if (res) showCount(res.total, res.cursor);
});

el('open-options').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

// ---------------------------------------------------------------------- 시작

(async function init() {
  hlApplyI18n(); // 정적 문구를 먼저 채운다
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const state = await hlLoadState();
  rules = state.rules;
  settings = state.settings;

  // 이미 쓰인 색을 피해 다음 색을 기본으로 고른다.
  const used = new Set(rules.map((r) => r.color));
  pickedColor = (HL_PALETTE.find((c) => !used.has(c.id)) || HL_PALETTE[0]).id;

  renderSwatches();
  renderSettings();
  renderRules();
  await refreshCounts();
  await syncNotice();
  el('keyword').focus();
})();
