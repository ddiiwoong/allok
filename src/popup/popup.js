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
    b.title = color.name;
    b.setAttribute('aria-label', color.name);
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
    text.title = '이 키워드의 다음 매치로 이동';
    text.addEventListener('click', async () => {
      const res = await askTab({ type: 'HL_GOTO_RULE', ruleId: rule.id });
      if (res) showCount(res.total, res.cursor);
    });
    li.appendChild(text);

    if (rule.regex || rule.wholeWord || rule.caseSensitive) {
      const flag = document.createElement('span');
      flag.className = 'flag';
      flag.textContent = [rule.regex ? '.*' : '', rule.wholeWord ? '단어' : '', rule.caseSensitive ? 'Aa' : '']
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
    toggle.title = rule.enabled ? '끄기' : '켜기';
    toggle.setAttribute('aria-label', rule.enabled ? `${rule.text} 끄기` : `${rule.text} 켜기`);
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
    remove.title = '삭제';
    remove.setAttribute('aria-label', `${rule.text} 삭제`);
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
  const where = cursor >= 0 && total > 0 ? ` · ${cursor + 1}번째` : '';
  el('count').textContent = `매치 ${total}개${where}`;
}

async function refreshCounts() {
  const state = await askTab({ type: 'HL_STATE' });
  if (!state) {
    counts = {};
    el('count').textContent = '이 페이지에서는 동작하지 않습니다';
    renderRules();
    return;
  }
  counts = state.counts || {};
  showCount(state.total, state.cursor);
  if (!state.supported) {
    note('이 Chrome 버전은 지원되지 않습니다 (105 이상 필요).');
  } else if (!state.activeHere) {
    note(settings.enabled ? '이 사이트에서는 꺼져 있습니다.' : '전체가 꺼져 있습니다.');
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

const HL_SYNC_NOTE = '동기화 한도를 넘어 이 기기에만 저장됩니다. 키워드를 줄이면 다시 동기화됩니다.';

/**
 * 기기 저장 모드로 떨어졌는지 보고 안내를 켜거나 끈다.
 * 키워드를 지워 한도 아래로 내려가면 저장이 sync 로 돌아가므로 안내도 사라져야 한다.
 * 더 급한 알림(브라우저 미지원 등)이 떠 있으면 건드리지 않는다.
 */
async function syncNotice() {
  const current = el('notice').textContent;
  if (current && current !== HL_SYNC_NOTE) return;
  note((await hlIsLocalOnly()) ? HL_SYNC_NOTE : '');
}

function renderSettings() {
  el('master').checked = settings.enabled;
  el('master-text').textContent = settings.enabled ? '켜짐' : '꺼짐';

  const host = hlHostOf(tab?.url || '');
  const label = el('site-label');
  const box = el('site-off');
  const wrap = label.closest('.site');
  if (!host) {
    box.disabled = true;
    label.textContent = '사이트 없음';
    if (wrap) wrap.title = '이 페이지에는 적용되지 않습니다';
    return;
  }
  // 호스트 이름은 길이 제한이 없어서(긴 서브도메인·국가 코드) 340px 팝업의 하단
  // 한 줄을 밀어낸다. 보이는 글자는 고정하고 어느 사이트인지는 툴팁으로 알린다.
  label.textContent = '이 사이트 끄기';
  if (wrap) wrap.title = `${host} 에서 끄기`;
  // 사이트별 끄기는 blocklist 모드에서만 뜻이 있다. allowlist 모드면 설정 페이지로.
  if (settings.siteMode === 'allowlist') {
    box.disabled = true;
    label.textContent = '허용 목록 모드';
    if (wrap) wrap.title = `${host} · 허용 목록 모드에서는 설정 페이지에서 바꿉니다`;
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
