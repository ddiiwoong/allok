/**
 * 파일 사이의 약속을 지키는 시험.
 *
 * 한 곳만 고치면 조용히 어긋나는 짝들이 있다. 색 팔레트와 ::highlight() 규칙,
 * 매니페스트의 메시지 키와 _locales, 저장 영역 상수와 그걸 읽는 콘텐츠 스크립트.
 * 컴파일러가 없으니 이 시험이 그 역할을 한다.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { load, readSource, ROOT } from './harness.mjs';

const { g } = load();

test('색 팔레트와 highlight.css 의 값이 같다', () => {
  const css = readSource('src/content/highlight.css');
  for (const color of g.HL_PALETTE) {
    const rule = new RegExp(
      `::highlight\\(${g.HL_PREFIX}${color.id}\\)\\s*\\{([^}]*)\\}`,
      'i',
    );
    const found = css.match(rule);
    assert.ok(found, `${color.id} 의 ::highlight 규칙이 CSS 에 없다`);
    const body = found[1].toLowerCase();
    assert.ok(
      body.includes(color.bg.toLowerCase()),
      `${color.id}: CSS 의 배경색이 팔레트의 ${color.bg} 와 다르다 → ${found[1].trim()}`,
    );
    assert.ok(
      body.includes(color.fg.toLowerCase()),
      `${color.id}: CSS 의 글자색이 팔레트의 ${color.fg} 와 다르다 → ${found[1].trim()}`,
    );
  }
});

test('현재 매치용 하이라이트 이름이 CSS 에 있다', () => {
  const css = readSource('src/content/highlight.css');
  assert.ok(
    css.includes(`::highlight(${g.HL_ACTIVE})`),
    `${g.HL_ACTIVE} 규칙이 CSS 에 없으면 지금 보는 매치가 구분되지 않는다`,
  );
});

test('하이라이트 이름이 모두 같은 접두사를 쓴다', () => {
  assert.equal(g.HL_PREFIX, 'kwhl-');
  assert.ok(g.HL_ACTIVE.startsWith(g.HL_PREFIX));
});

test('콘텐츠 스크립트가 사라진 저장 영역 상수를 참조하지 않는다', () => {
  // 예전에는 HL_STORE_AREA 하나였다. 저장이 sync 에서 local 로 떨어질 수 있게
  // 바꾸면서 그 상수를 없앴으므로, 남아 있으면 onChanged 리스너가 즉시 터진다.
  const src = readSource('src/content/highlighter.js');
  assert.ok(!src.includes('HL_STORE_AREA'), 'HL_STORE_AREA 참조가 남아 있다');
  assert.ok(src.includes('HL_SYNC_AREA'), 'sync 영역을 듣지 않는다');
  assert.ok(src.includes('HL_LOCAL_AREA'), 'local 영역을 듣지 않으면 떨어진 뒤 변경이 반영되지 않는다');
});

/** 문자열·주석을 지운다. 메시지 타입('HL_STATE')이 식별자로 읽히는 것을 막는다. */
function codeOnly(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""')
    .replace(/`(?:[^`\\]|\\.)*`/g, '``');
}

test('store.js·palette.js 가 내보내는 이름이 다른 파일이 쓰는 것을 모두 덮는다', () => {
  const exported = new Set(Object.keys(g));
  const users = [
    'src/content/highlighter.js',
    'src/popup/popup.js',
    'src/options/options.js',
    'src/background/service_worker.js',
  ];
  const missing = [];
  for (const rel of users) {
    const code = codeOnly(readSource(rel));
    // 그 파일이 스스로 선언한 이름은 전역에서 올 필요가 없다.
    const local = new Set(
      [...code.matchAll(/\b(?:const|let|var|function|class)\s+(hl[A-Z]\w*|HL_[A-Z_]+)\b/g)].map((m) => m[1]),
    );
    for (const name of code.match(/\b(?:hl[A-Z]\w*|HL_[A-Z_]+)\b/g) || []) {
      const where = `${rel}:${name}`;
      if (!exported.has(name) && !local.has(name) && !missing.includes(where)) missing.push(where);
    }
  }
  assert.deepEqual(missing, [], '전역에 올라오지 않고 스스로 선언하지도 않은 이름을 쓰고 있다');
});

test('이름 검사가 실제로 잡는지 — 없는 이름을 넣으면 걸린다', () => {
  // 위 시험이 헛돌지 않는다는 증거. 같은 탐지기에 가짜 소스를 물린다.
  const exported = new Set(Object.keys(g));
  const fake = "const a = hlNoSuchFunction(1); const b = '쓰지 않는 HL_FAKE_TYPE';";
  const code = codeOnly(fake);
  const found = (code.match(/\b(?:hl[A-Z]\w*|HL_[A-Z_]+)\b/g) || []).filter((n) => !exported.has(n));
  assert.deepEqual(found, ['hlNoSuchFunction'], '없는 함수는 잡고 문자열 안의 이름은 흘려야 한다');
});

test('매니페스트의 메시지 키가 모든 지역에 있다', () => {
  const manifest = JSON.parse(readSource('manifest.json'));
  const keys = new Set((JSON.stringify(manifest).match(/__MSG_(\w+)__/g) || []).map((m) => m.slice(6, -2)));
  assert.ok(keys.size > 0, '메시지 키를 안 쓰면 지역화가 안 된다');

  const locales = readdirSync(join(ROOT, '_locales'));
  assert.ok(locales.includes(manifest.default_locale), 'default_locale 폴더가 없으면 확장이 로드되지 않는다');

  for (const locale of locales) {
    const messages = JSON.parse(readSource(join('_locales', locale, 'messages.json')));
    for (const key of keys) {
      assert.ok(messages[key], `${locale} 에 ${key} 가 없다`);
      assert.equal(typeof messages[key].message, 'string', `${locale}/${key} 에 message 가 없다`);
    }
    assert.ok(
      messages.extDesc.message.length <= 132,
      `${locale} 의 설명이 ${messages.extDesc.message.length}자로 132자 한도를 넘는다`,
    );
  }
});

test('확장 이름은 어느 지역에서나 한글을 품는다', () => {
  // 제품명은 한글이 기본이다. 그 뜻은 '기본 지역의 이름이 한글' 이라는 것이고,
  // 다른 지역은 읽는 사람에게 맞춰 순서를 바꿔도 된다(영어 지역은 로마자가 앞).
  // 다만 어느 지역에서도 한글을 빼지는 못한다.
  const locales = readdirSync(join(ROOT, '_locales'));
  const manifest = JSON.parse(readSource('manifest.json'));
  for (const locale of locales) {
    const name = JSON.parse(readSource(join('_locales', locale, 'messages.json'))).extName.message;
    assert.ok(name.includes('알록'), `${locale} 의 이름에 한글이 없다: ${name}`);
    if (locale === manifest.default_locale) {
      assert.equal(name, '알록', '기본 지역의 이름에는 군더더기를 붙이지 않는다');
    }
  }
});

test('이름 검사가 실제로 잡는지 — 한글을 빼면 걸린다', () => {
  for (const bad of ['Allok', 'allok', 'Allok Highlighter']) {
    assert.ok(!bad.includes('알록'), `${bad} 은 걸러져야 한다`);
  }
  for (const good of ['알록', '알록 (Allok)', 'Allok (알록)']) {
    assert.ok(good.includes('알록'), `${good} 은 통과해야 한다`);
  }
});

test('매니페스트가 가리키는 파일이 모두 있다', () => {
  const manifest = JSON.parse(readSource('manifest.json'));
  const refs = [
    ...Object.values(manifest.icons),
    ...Object.values(manifest.action.default_icon),
    manifest.action.default_popup,
    manifest.options_page,
    manifest.background.service_worker,
    ...manifest.content_scripts.flatMap((cs) => [...(cs.js || []), ...(cs.css || [])]),
  ];
  for (const ref of refs) {
    assert.doesNotThrow(() => readSource(ref), `매니페스트가 가리키는 ${ref} 가 없다`);
  }
});
