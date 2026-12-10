/**
 * 하이라이트 엔진.
 *
 * DOM을 바꾸지 않는다. 텍스트 노드를 훑어 Range 를 모으고 CSS Custom Highlight
 * API(CSS.highlights)에 넘기는 것이 전부다. 예전 확장들이 쓰던 <mark> 끼워넣기는
 * React/Vue 처럼 자기 DOM을 관리하는 페이지를 깨뜨리고, 그 페이지가 다시 그리면
 * 하이라이트도 날아간다. 여기서는 그 두 문제가 원천적으로 없다.
 *
 * 한계: ::highlight() 는 배경·글자색 계열만 입힐 수 있고, input/textarea 내부와
 * 교차 출처 iframe 에는 적용되지 않는다(iframe 은 all_frames 로 따로 주입된다).
 */

(() => {
  'use strict';

  // 같은 프레임에 두 번 주입되는 경우(개발 중 재로드 등) 중복 실행 방지
  if (globalThis.__kwhlInstalled) return;
  globalThis.__kwhlInstalled = true;

  const SUPPORTED = typeof CSS !== 'undefined' && !!CSS.highlights && typeof Highlight === 'function';

  /** 텍스트를 읽지 않을 태그. */
  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA', 'INPUT',
    'SELECT', 'OPTION', 'HEAD', 'TITLE', 'META', 'LINK', 'SVG', 'CANVAS',
  ]);

  const RECOMPUTE_DELAY = 300;

  let rules = [];
  let settings = Object.assign({}, HL_DEFAULT_SETTINGS);
  let activeHere = false;

  /** 문서 순서로 정렬된 매치 목록: { range, ruleId } */
  let matches = [];
  /** ruleId -> 매치 수 */
  let counts = {};
  /** 현재 선택된 매치 인덱스. -1 = 선택 없음 */
  let cursor = -1;

  let recomputeTimer = 0;
  let observer = null;

  // ---------------------------------------------------------------- 유틸

  function isAlive() {
    // 확장이 재로드되면 chrome.runtime.id 가 사라진다. 그 뒤의 호출은 모두 던진다.
    try {
      return !!chrome.runtime?.id;
    } catch {
      return false;
    }
  }

  function send(message) {
    if (!isAlive()) return;
    try {
      chrome.runtime.sendMessage(message).catch(() => {});
    } catch {
      /* 서비스 워커가 자고 있거나 컨텍스트가 끊긴 경우 — 무시 */
    }
  }

  // ------------------------------------------------------- 텍스트 노드 순회

  function* textNodes(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const value = node.nodeValue;
        if (!value || value.length > 100000 || !value.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let node;
    while ((node = walker.nextNode())) yield node;
  }

  // ----------------------------------------------------------- 매치 계산

  function compileActiveRules() {
    const compiled = [];
    for (const rule of rules) {
      if (!rule.enabled || !rule.text.trim()) continue;
      const re = hlCompileRule(rule);
      if (re) compiled.push({ rule, re });
    }
    return compiled;
  }

  function computeMatches() {
    const found = [];
    const tally = {};
    const compiled = compileActiveRules();
    for (const { rule } of compiled) tally[rule.id] = 0;
    if (!compiled.length) return { found, tally };

    const limit = settings.maxMatches;
    let total = 0;

    outer: for (const node of textNodes(document.body)) {
      const text = node.nodeValue;
      /** 이 노드에서 찾은 것들. 문서 순서를 지키려고 노드 단위로 모아 정렬한다. */
      const inNode = [];

      for (const { rule, re } of compiled) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(text)) !== null) {
          if (m[0].length === 0) {
            // 빈 매치(예: 'a*')는 무한 루프가 되므로 한 글자 전진시킨다.
            re.lastIndex += 1;
            continue;
          }
          inNode.push({ start: m.index, end: m.index + m[0].length, ruleId: rule.id });
          tally[rule.id] += 1;
          if (++total >= limit) {
            inNode.sort((a, b) => a.start - b.start);
            pushRanges(node, inNode, found);
            break outer;
          }
        }
      }

      if (inNode.length) {
        inNode.sort((a, b) => a.start - b.start);
        pushRanges(node, inNode, found);
      }
    }

    return { found, tally };
  }

  function pushRanges(node, hits, out) {
    for (const hit of hits) {
      try {
        const range = document.createRange();
        range.setStart(node, hit.start);
        range.setEnd(node, hit.end);
        out.push({ range, ruleId: hit.ruleId });
      } catch {
        /* 계산 중에 노드가 바뀐 경우 — 다음 재계산에서 잡힌다 */
      }
    }
  }

  // ------------------------------------------------------- 하이라이트 적용

  function clearHighlights() {
    if (!SUPPORTED) return;
    for (const color of HL_PALETTE) CSS.highlights.delete(HL_PREFIX + color.id);
    CSS.highlights.delete(HL_ACTIVE);
  }

  function applyHighlights() {
    if (!SUPPORTED) return;
    clearHighlights();
    if (!matches.length) return;

    const colorOf = new Map(rules.map((r) => [r.id, hlColor(r.color).id]));
    /** colorId -> Range[] (여러 규칙이 같은 색을 쓸 수 있다) */
    const byColor = new Map();
    for (const { range, ruleId } of matches) {
      const colorId = colorOf.get(ruleId) || HL_DEFAULT_COLOR;
      let list = byColor.get(colorId);
      if (!list) byColor.set(colorId, (list = []));
      list.push(range);
    }

    for (const [colorId, ranges] of byColor) {
      const highlight = new Highlight(...ranges);
      highlight.priority = 1;
      CSS.highlights.set(HL_PREFIX + colorId, highlight);
    }
  }

  function applyActive() {
    if (!SUPPORTED) return;
    if (cursor < 0 || cursor >= matches.length) {
      CSS.highlights.delete(HL_ACTIVE);
      return;
    }
    const highlight = new Highlight(matches[cursor].range);
    highlight.priority = 10; // 색 하이라이트(1)를 덮는다
    CSS.highlights.set(HL_ACTIVE, highlight);
  }

  // --------------------------------------------------------------- 재계산

  function refresh() {
    clearTimeout(recomputeTimer);
    recomputeTimer = 0;

    if (!SUPPORTED || !activeHere) {
      matches = [];
      counts = {};
      cursor = -1;
      clearHighlights();
      send({ type: 'HL_COUNT', total: 0 });
      return;
    }

    const { found, tally } = computeMatches();
    matches = found;
    counts = tally;
    if (cursor >= matches.length) cursor = matches.length ? matches.length - 1 : -1;

    applyHighlights();
    applyActive();
    send({ type: 'HL_COUNT', total: matches.length });
  }

  function scheduleRefresh(delay = RECOMPUTE_DELAY) {
    if (recomputeTimer) return;
    recomputeTimer = setTimeout(refresh, delay);
  }

  // ----------------------------------------------------------------- 이동

  function navigate(direction) {
    if (!matches.length) return { total: 0, cursor: -1 };
    if (cursor < 0) {
      cursor = direction >= 0 ? 0 : matches.length - 1;
    } else {
      cursor = (cursor + direction + matches.length) % matches.length;
    }
    applyActive();
    scrollToCursor();
    return { total: matches.length, cursor };
  }

  function scrollToCursor() {
    const entry = matches[cursor];
    if (!entry) return;
    const behavior = settings.smoothScroll ? 'smooth' : 'auto';
    const rect = entry.range.getBoundingClientRect();
    const fits = rect.height > 0 && rect.top >= 60 && rect.bottom <= window.innerHeight - 40;
    if (fits) return;

    // 먼저 element 기준으로 옮긴다 — 안쪽 스크롤 컨테이너까지 처리된다.
    const el = entry.range.startContainer.parentElement;
    if (el) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior });

    // 긴 단락이면 element 중앙이 매치 위치와 다를 수 있어 한 번 더 맞춘다.
    requestAnimationFrame(() => {
      const r = entry.range.getBoundingClientRect();
      if (r.height === 0) return;
      if (r.top < 60 || r.bottom > window.innerHeight - 40) {
        window.scrollBy({ top: r.top - window.innerHeight / 2, behavior });
      }
    });
  }

  // --------------------------------------------------------------- 메시지

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (!msg || typeof msg.type !== 'string') return undefined;

    switch (msg.type) {
      case 'HL_STATE':
        reply({
          ok: true,
          supported: SUPPORTED,
          activeHere,
          total: matches.length,
          cursor,
          counts,
        });
        return true;

      case 'HL_REFRESH':
        reloadState();
        reply({ ok: true });
        return true;

      case 'HL_NAV': {
        const result = navigate(msg.direction >= 0 ? 1 : -1);
        reply(Object.assign({ ok: true }, result));
        return true;
      }

      case 'HL_GOTO_RULE': {
        // 특정 규칙의 첫(또는 다음) 매치로 이동
        const start = cursor + 1;
        let index = -1;
        for (let i = 0; i < matches.length; i += 1) {
          const at = (start + i) % matches.length;
          if (matches[at].ruleId === msg.ruleId) {
            index = at;
            break;
          }
        }
        if (index >= 0) {
          cursor = index;
          applyActive();
          scrollToCursor();
        }
        reply({ ok: true, total: matches.length, cursor });
        return true;
      }

      default:
        return undefined;
    }
  });

  // ------------------------------------------------------------- 상태 적용

  async function reloadState() {
    if (!isAlive()) return;
    try {
      const state = await hlLoadState();
      rules = state.rules;
      settings = state.settings;
    } catch {
      return; // 컨텍스트 끊김
    }
    activeHere = hlSiteEnabled(settings, location.href);
    refresh();
  }

  function startObserver() {
    if (observer || !document.documentElement) return;
    observer = new MutationObserver((records) => {
      if (!activeHere) return;
      // 우리는 DOM을 건드리지 않으니 되먹임 루프가 없다. 폭주만 디바운스로 막는다.
      for (const record of records) {
        if (record.type === 'characterData' || record.addedNodes.length || record.removedNodes.length) {
          scheduleRefresh();
          return;
        }
      }
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  if (!SUPPORTED) {
    console.warn('[알록] 이 브라우저는 CSS Custom Highlight API를 지원하지 않습니다 (Chrome 105+ 필요).');
    return;
  }

  // 두 영역을 다 듣는다. 한도를 넘으면 저장이 sync 에서 local 로 떨어지므로
  // 한쪽만 들으면 그 뒤의 변경이 페이지에 반영되지 않는다. 어느 쪽이 진짜인지는
  // reloadState 안의 hlLoadState 가 가린다.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== HL_SYNC_AREA && area !== HL_LOCAL_AREA) return;
    if (changes.rules || changes.settings) reloadState();
  });

  // SPA 내부 이동은 URL만 바뀌므로 사이트 판정을 다시 해야 한다.
  let lastHref = location.href;
  setInterval(() => {
    if (location.href === lastHref) return;
    lastHref = location.href;
    reloadState();
  }, 1000);

  reloadState().then(startObserver);
})();
