/**
 * 설정 페이지.
 *
 * 규칙 전체 편집 · 적용 범위 · 동작 옵션 · 백업.
 * 저장은 입력마다 자동으로 하고(텍스트는 디바운스), 결과를 status 영역에 알린다.
 */

const el = (id) => document.getElementById(id);

let rules = [];
let settings = Object.assign({}, HL_DEFAULT_SETTINGS);
let saveTimer = 0;

function status(id, message) {
  const node = el(id);
  node.textContent = message;
  if (message) {
    clearTimeout(node._timer);
    node._timer = setTimeout(() => {
      node.textContent = '';
    }, 2500);
  }
}

// ------------------------------------------------------------------ 규칙 표

function makeRow(rule) {
  const tr = document.createElement('tr');
  tr.dataset.id = rule.id;

  // 사용
  const onCell = document.createElement('td');
  onCell.className = 'c-on';
  const onBox = document.createElement('input');
  onBox.type = 'checkbox';
  onBox.checked = rule.enabled;
  onBox.setAttribute('aria-label', hlMsg('rowOnAria', [rule.text || hlMsg('newKeyword')]));
  onBox.addEventListener('change', () => {
    rule.enabled = onBox.checked;
    saveRulesNow();
  });
  onCell.appendChild(onBox);
  tr.appendChild(onCell);

  // 키워드
  const textCell = document.createElement('td');
  const text = document.createElement('input');
  text.type = 'text';
  text.value = rule.text;
  text.placeholder = hlMsg('rowTextPlaceholder');
  text.spellcheck = false;
  text.setAttribute('aria-label', hlMsg('colKeyword'));
  text.addEventListener('input', () => {
    rule.text = text.value;
    const ok = !rule.text.trim() || !!hlCompileRule(rule);
    text.classList.toggle('invalid', !ok);
    text.title = ok ? '' : hlMsg('regexInvalid');
    saveRulesSoon();
  });
  textCell.appendChild(text);
  tr.appendChild(textCell);

  // 색
  const colorCell = document.createElement('td');
  colorCell.className = 'c-color';
  const pick = document.createElement('div');
  pick.className = 'swatch-pick';
  const dot = document.createElement('span');
  dot.className = 'swatch-dot';
  dot.style.backgroundColor = hlColor(rule.color).bg;
  const select = document.createElement('select');
  select.setAttribute('aria-label', hlMsg('colColor'));
  for (const color of HL_PALETTE) {
    const option = document.createElement('option');
    option.value = color.id;
    option.textContent = hlMsg(color.nameKey);
    option.selected = color.id === rule.color;
    select.appendChild(option);
  }
  select.addEventListener('change', () => {
    rule.color = select.value;
    dot.style.backgroundColor = hlColor(rule.color).bg;
    saveRulesNow();
  });
  pick.append(dot, select);
  colorCell.appendChild(pick);
  tr.appendChild(colorCell);

  // 플래그 셋
  for (const [key, labelKey] of [
    ['wholeWord', 'optWholeWord'],
    ['caseSensitive', 'optCaseSensitive'],
    ['regex', 'optRegex'],
  ]) {
    const cell = document.createElement('td');
    cell.className = 'c-flag';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = rule[key] === true;
    box.setAttribute('aria-label', hlMsg(labelKey));
    box.addEventListener('change', () => {
      rule[key] = box.checked;
      if (key === 'regex') {
        const ok = !rule.text.trim() || !!hlCompileRule(rule);
        text.classList.toggle('invalid', !ok);
      }
      saveRulesNow();
    });
    cell.appendChild(box);
    tr.appendChild(cell);
  }

  // 삭제
  const delCell = document.createElement('td');
  delCell.className = 'c-del';
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'del';
  del.textContent = '✕';
  del.title = hlMsg('actionDelete');
  del.setAttribute('aria-label', hlMsg('ruleDeleteAria', [rule.text || hlMsg('newKeyword')]));
  del.addEventListener('click', () => {
    rules = rules.filter((r) => r.id !== rule.id);
    tr.remove();
    saveRulesNow();
  });
  delCell.appendChild(del);
  tr.appendChild(delCell);

  return tr;
}

function renderRules() {
  const body = el('rules-body');
  body.textContent = '';
  for (const rule of rules) body.appendChild(makeRow(rule));
}

/**
 * 비어 있는 행은 저장하지 않지만 화면에서는 지우지 않는다 —
 * 타이핑 중에 행이 사라지면 입력을 이어갈 수 없다.
 */
async function saveRulesNow() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  const keep = rules.filter((r) => r.text.trim());
  const saved = await hlSaveRules(keep);
  // 저장된 id 를 화면 객체에 되돌려 넣어 다음 저장에서 중복 생성되지 않게 한다.
  for (let i = 0; i < saved.length; i += 1) {
    const target = rules.find((r) => r.id === saved[i].id);
    if (target) Object.assign(target, saved[i]);
  }
  const dropped = rules.length - keep.length;
  status(
    'rules-status',
    dropped
      ? hlMsg('savedCountDropped', [String(saved.length), String(dropped)])
      : hlMsg('savedCount', [String(saved.length)]),
  );
  syncBanner();
}

function saveRulesSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveRulesNow, 500);
}

el('add-row').addEventListener('click', () => {
  const used = new Set(rules.map((r) => r.color));
  const color = (HL_PALETTE.find((c) => !used.has(c.id)) || HL_PALETTE[rules.length % HL_PALETTE.length]).id;
  const rule = { id: hlNewRuleId(), text: '', color, enabled: true, wholeWord: false, caseSensitive: false, regex: false };
  rules.push(rule);
  const row = makeRow(rule);
  el('rules-body').appendChild(row);
  row.querySelector('input[type="text"]').focus();
});

// ----------------------------------------------------------------- 설정 항목

function renderSettings() {
  for (const radio of document.querySelectorAll('input[name="site-mode"]')) {
    radio.checked = radio.value === settings.siteMode;
  }
  el('blocklist').value = settings.blocklist.join('\n');
  el('allowlist').value = settings.allowlist.join('\n');
  el('max-matches').value = String(settings.maxMatches);
  el('show-badge').checked = settings.showBadge;
  el('smooth-scroll').checked = settings.smoothScroll;
}

async function patch(update) {
  settings = await hlSaveSettings(update);
  status('rules-status', hlMsg('saved'));
  syncBanner();
}

/**
 * 동기화 한도를 넘어 기기 저장으로 떨어졌는지 보고 띠를 켜거나 끈다.
 * 키워드를 줄여 한도 아래로 내려가면 저장이 sync 로 돌아가므로 띠도 사라져야 한다.
 */
async function syncBanner() {
  const bar = el('sync-banner');
  if (await hlIsLocalOnly()) {
    bar.textContent = hlMsg('bannerLocalOnly');
    bar.hidden = false;
  } else {
    bar.textContent = '';
    bar.hidden = true;
  }
}

for (const radio of document.querySelectorAll('input[name="site-mode"]')) {
  radio.addEventListener('change', () => radio.checked && patch({ siteMode: radio.value }));
}

function lines(value) {
  return value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

let listTimer = 0;
for (const id of ['blocklist', 'allowlist']) {
  el(id).addEventListener('input', () => {
    clearTimeout(listTimer);
    listTimer = setTimeout(() => patch({ [id]: lines(el(id).value) }), 500);
  });
}

el('max-matches').addEventListener('change', () => patch({ maxMatches: Number(el('max-matches').value) }));
el('show-badge').addEventListener('change', () => patch({ showBadge: el('show-badge').checked }));
el('smooth-scroll').addEventListener('change', () => patch({ smoothScroll: el('smooth-scroll').checked }));

el('open-shortcuts').addEventListener('click', () => {
  // 확장 페이지에서는 chrome:// 링크를 누를 수 없지만 tabs.create 로는 열 수 있다.
  chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
});

// -------------------------------------------------------------------- 백업

el('export').addEventListener('click', async () => {
  const state = await hlLoadState();
  const payload = JSON.stringify({ format: 'keyword-highlighter', version: 1, ...state }, null, 2);
  const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `keyword-highlighter-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status('backup-status', hlMsg('exported'));
});

el('import-btn').addEventListener('click', () => el('import-file').click());

el('import-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const incoming = Array.isArray(parsed) ? parsed : parsed.rules;
    if (!Array.isArray(incoming)) throw new Error(hlMsg('importNoRules'));

    // 같은 키워드는 덮어쓰지 않고 건너뛴다 — 가져오기로 기존 설정이 사라지면 안 된다.
    const seen = new Set(rules.map((r) => `${r.regex ? 're:' : ''}${r.text.toLowerCase()}`));
    let added = 0;
    for (const raw of incoming) {
      const rule = hlNormalizeRule(raw);
      if (!rule) continue;
      const key = `${rule.regex ? 're:' : ''}${rule.text.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rule.id = hlNewRuleId();
      rules.push(rule);
      added += 1;
    }
    if (parsed.settings) settings = await hlSaveSettings(parsed.settings);
    await saveRulesNow();
    renderRules();
    renderSettings();
    status('backup-status', hlMsg('importAdded', [String(added)]));
  } catch (error) {
    status('backup-status', hlMsg('importFailed', [error.message]));
  }
});

// ---------------------------------------------------------------------- 시작

(async function init() {
  hlApplyI18n(); // 정적 문구를 먼저 채운다
  const state = await hlLoadState();
  rules = state.rules;
  settings = state.settings;
  renderRules();
  renderSettings();
  await syncBanner();
})();
