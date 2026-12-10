/**
 * 지역화 — 키가 빠지거나 한쪽에만 있지 않은지.
 *
 * 화면 문구가 _locales 로 옮겨 가면 새로운 실패 방식이 생긴다. HTML 의 data-i18n 키를
 * 한쪽 지역에만 넣거나, 코드에서 쓰는 키를 어디에도 안 넣거나, 치환 자리($1)의 수가
 * 지역마다 다른 것이다. 셋 다 브라우저에서는 조용히 빈 글자나 깨진 문장으로 나온다.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { load, readSource, ROOT } from './harness.mjs';

const { g } = load();

const LOCALES = readdirSync(join(ROOT, '_locales'));
const CATALOG = Object.fromEntries(
  LOCALES.map((l) => [l, JSON.parse(readSource(join('_locales', l, 'messages.json')))]),
);

const UI_HTML = ['src/popup/popup.html', 'src/options/options.html'];
const UI_JS = [
  'src/popup/popup.js',
  'src/options/options.js',
  'src/background/service_worker.js',
  'src/lib/palette.js',
];

/** 주석을 지운 코드. 한글 주석은 남겨 두는 것이 맞으므로 검사에서 뺀다. */
function codeOnly(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
}

/** HTML 의 data-i18n* 에 적힌 키 전부. */
function htmlKeys(src) {
  return [...src.matchAll(/data-i18n(?:-title|-placeholder|-aria)?="([^"]+)"/g)].map((m) => m[1]);
}

/**
 * 코드에서 hlMsg(...) 로 쓰는 키 전부.
 *
 * 괄호를 맞춰 읽는다. hlMsg(cond ? 'a' : 'b') 처럼 삼항이나 배열 안에 들어간 키도
 * 세어야 하는데, 앞머리만 보는 정규식은 그것을 놓친다.
 */
function jsKeys(src) {
  const code = codeOnly(src);
  const keys = [];
  let at = 0;
  for (;;) {
    const start = code.indexOf('hlMsg(', at);
    if (start < 0) break;
    let depth = 0;
    let end = start + 5;
    for (; end < code.length; end += 1) {
      if (code[end] === '(') depth += 1;
      else if (code[end] === ')') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const args = code.slice(start + 6, end);
    for (const m of args.matchAll(/'([^']+)'/g)) keys.push(m[1]);
    at = end + 1;
  }
  return keys;
}

test('두 지역의 키 집합이 같다', () => {
  const sets = LOCALES.map((l) => new Set(Object.keys(CATALOG[l])));
  const [first, ...rest] = LOCALES;
  for (let i = 0; i < rest.length; i += 1) {
    const other = rest[i];
    const onlyFirst = [...sets[0]].filter((k) => !sets[i + 1].has(k));
    const onlyOther = [...sets[i + 1]].filter((k) => !sets[0].has(k));
    assert.deepEqual(onlyFirst, [], `${first} 에만 있는 키`);
    assert.deepEqual(onlyOther, [], `${other} 에만 있는 키`);
  }
});

test('모든 메시지에 message 가 있고 비어 있지 않다', () => {
  for (const locale of LOCALES) {
    for (const [key, entry] of Object.entries(CATALOG[locale])) {
      assert.equal(typeof entry.message, 'string', `${locale}/${key}`);
      assert.ok(entry.message.trim(), `${locale}/${key} 가 비어 있다`);
    }
  }
});

test('HTML 의 data-i18n 키가 모든 지역에 있다', () => {
  for (const rel of UI_HTML) {
    const keys = htmlKeys(readSource(rel));
    assert.ok(keys.length > 0, `${rel} 에 data-i18n 이 하나도 없다`);
    for (const key of keys) {
      for (const locale of LOCALES) {
        assert.ok(CATALOG[locale][key], `${rel} 가 쓰는 ${key} 가 ${locale} 에 없다`);
      }
    }
  }
});

test('코드가 쓰는 hlMsg 키가 모든 지역에 있다', () => {
  for (const rel of UI_JS) {
    for (const key of jsKeys(readSource(rel))) {
      for (const locale of LOCALES) {
        assert.ok(CATALOG[locale][key], `${rel} 가 쓰는 ${key} 가 ${locale} 에 없다`);
      }
    }
  }
});

test('팔레트의 색 이름 키가 모든 지역에 있다', () => {
  for (const color of g.HL_PALETTE) {
    assert.ok(color.nameKey, `${color.id} 에 nameKey 가 없다`);
    assert.equal(color.name, undefined, '풀어 둔 name 이 남아 있으면 지역화되지 않는다');
    for (const locale of LOCALES) {
      assert.ok(CATALOG[locale][color.nameKey], `${color.nameKey} 가 ${locale} 에 없다`);
    }
  }
});

test('치환 자리의 수가 지역마다 같다', () => {
  const slots = (msg) => new Set(msg.match(/\$\d/g) || []);
  for (const key of Object.keys(CATALOG[LOCALES[0]])) {
    const sets = LOCALES.map((l) => slots(CATALOG[l][key].message));
    for (let i = 1; i < sets.length; i += 1) {
      assert.deepEqual(
        [...sets[i]].sort(),
        [...sets[0]].sort(),
        `${key}: ${LOCALES[0]} 와 ${LOCALES[i]} 의 치환 자리가 다르다`,
      );
    }
  }
});

test('안 쓰는 메시지 키가 없다', () => {
  // 쓰임은 넉넉하게 센다. 키 이름이 UI 소스 어딘가에 따온 글자로 나오면 쓰는 것으로 본다.
  const haystack = [
    ...UI_HTML.map((rel) => readSource(rel)),
    ...UI_JS.map((rel) => codeOnly(readSource(rel))),
    readSource('manifest.json'),
  ].join('\n');
  const palette = new Set(g.HL_PALETTE.map((c) => c.nameKey));

  const dead = Object.keys(CATALOG[LOCALES[0]]).filter(
    (key) => !palette.has(key) && !haystack.includes(`'${key}'`) && !haystack.includes(`"${key}"`) && !haystack.includes(`__MSG_${key}__`),
  );
  assert.deepEqual(dead, [], '어디서도 쓰지 않는 키 — 지웠거나 키를 잘못 적었다');
});

test('화면 문구에 한글이 박혀 있지 않다', () => {
  // 제품 이름만 예외다. data-i18n 이 채우기 전에 보일 대체 글자로 HTML 에 남긴다.
  for (const rel of UI_HTML) {
    const stripped = readSource(rel)
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replaceAll('알록', ' ');
    const hangul = stripped.match(/[가-힣]+/g);
    assert.deepEqual(hangul, null, `${rel} 에 박힌 한글: ${hangul}`);
  }
  for (const rel of UI_JS) {
    const hangul = codeOnly(readSource(rel)).match(/[가-힣]+/g);
    assert.deepEqual(hangul, null, `${rel} 에 박힌 한글: ${hangul}`);
  }
});

test('검사가 실제로 잡는지 — 한글을 다시 넣으면 걸린다', () => {
  const fake = "const label = '저장됨'; // 주석의 한글은 괜찮다";
  const hangul = codeOnly(fake).match(/[가-힣]+/g);
  assert.deepEqual(hangul, ['저장됨'], '코드의 한글은 잡고 주석은 흘려야 한다');
});

test('hlMsg 는 없는 키에 키 이름을 돌려준다', () => {
  // 빈 글자를 돌려주면 화면이 조용히 비어 버린다. 키가 보이면 바로 눈에 띈다.
  assert.equal(g.hlMsg('없는키'), '없는키');
});
