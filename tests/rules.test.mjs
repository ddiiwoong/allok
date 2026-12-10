/**
 * 규칙 해석 — 정규화, 패턴 컴파일, 사이트 판정.
 *
 * 설정 화면이 저장 전에 검사할 때와 콘텐츠 스크립트가 실제로 찾을 때가 같은 함수를
 * 쓰므로, 여기서 어긋나면 "설정에서는 통과했는데 페이지에서는 안 걸린다"가 된다.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, host } from './harness.mjs';

const { g } = load();
/** 매치 결과를 이 realm 의 배열로 옮겨 돌려준다. */
const all = (re, text) => host(text.match(re) || []);

test('기본 — 색 일곱 가지가 올라와 있다', () => {
  assert.equal(g.HL_PALETTE.length, 7);
  assert.equal(g.HL_DEFAULT_COLOR, 'yellow');
});

test('정규화 — 글자 없는 규칙은 버린다', () => {
  assert.equal(g.hlNormalizeRule(null), null);
  assert.equal(g.hlNormalizeRule({}), null);
  assert.equal(g.hlNormalizeRule({ text: '   ' }), null, '공백만 있는 것도 버린다');
  assert.equal(g.hlNormalizeRule({ text: 0 }), null, '문자열이 아니면 버린다');
  assert.ok(g.hlNormalizeRule({ text: '가' }));
});

test('정규화 — 모르는 색은 기본색으로 떨어뜨리고 id 를 만들어 준다', () => {
  const r = g.hlNormalizeRule({ text: '가', color: '없는색' });
  assert.equal(r.color, 'yellow');
  assert.match(r.id, /^r[a-z0-9]+$/, 'id 가 없으면 만들어야 한다');
  assert.equal(g.hlNormalizeRule({ text: '가', id: 'keep-me' }).id, 'keep-me', '있는 id 는 지킨다');
});

test('정규화 — 켜짐은 기본 참, 나머지 토글은 기본 거짓', () => {
  const r = g.hlNormalizeRule({ text: '가' });
  assert.equal(r.enabled, true);
  assert.equal(r.wholeWord, false);
  assert.equal(r.caseSensitive, false);
  assert.equal(r.regex, false);
  assert.equal(g.hlNormalizeRule({ text: '가', enabled: false }).enabled, false);
  assert.equal(g.hlNormalizeRule({ text: '가', wholeWord: 'yes' }).wholeWord, false, '참값만 받는다');
});

test('설정 정규화 — 최대 매치 수는 100..50000 으로 묶는다', () => {
  assert.equal(g.hlNormalizeSettings({ maxMatches: 10 }).maxMatches, 100);
  assert.equal(g.hlNormalizeSettings({ maxMatches: 999999 }).maxMatches, 50000);
  assert.equal(g.hlNormalizeSettings({ maxMatches: 1234.6 }).maxMatches, 1235);
  assert.equal(
    g.hlNormalizeSettings({ maxMatches: '숫자아님' }).maxMatches,
    g.HL_DEFAULT_SETTINGS.maxMatches,
  );
});

test('설정 정규화 — 모르는 적용 범위는 모든 사이트로, 목록은 문자열만', () => {
  assert.equal(g.hlNormalizeSettings({ siteMode: 'nope' }).siteMode, 'all');
  assert.equal(g.hlNormalizeSettings({ siteMode: 'allowlist' }).siteMode, 'allowlist');
  assert.deepEqual(
    host(g.hlNormalizeSettings({ blocklist: ['a.com', '', '  ', 7, null] }).blocklist),
    ['a.com'],
  );
  assert.deepEqual(host(g.hlNormalizeSettings({ allowlist: 'a.com' }).allowlist), [], '배열이 아니면 버린다');
});

test('패턴 — 보통 글자는 그대로 찾고 특수문자는 이스케이프된다', () => {
  const re = g.hlCompileRule({ text: 'c++', regex: false });
  assert.deepEqual(all(re, 'c++ 와 c+ 와 cxx'), ['c++']);
});

test('패턴 — 대소문자 구분을 끄면 둘 다, 켜면 그대로', () => {
  const off = g.hlCompileRule({ text: 'Seoul', regex: false, caseSensitive: false });
  assert.equal(all(off, 'Seoul seoul SEOUL').length, 3);
  const on = g.hlCompileRule({ text: 'Seoul', regex: false, caseSensitive: true });
  assert.deepEqual(all(on, 'Seoul seoul SEOUL'), ['Seoul']);
});

test('패턴 — 단어 단위가 한글에서 맞는다 (\\b 로는 안 되는 부분)', () => {
  const re = g.hlCompileRule({ text: '서울', regex: false, wholeWord: true });
  assert.deepEqual(all(re, '서울 에 간다'), ['서울'], '홀로 쓰인 것은 걸린다');
  assert.deepEqual(all(re, '서울시 에 간다'), [], '서울시 에는 걸리지 않아야 한다');
  assert.deepEqual(all(re, '남서울 대학교'), [], '앞에 글자가 붙은 것도 걸리지 않는다');
  assert.deepEqual(all(re, '"서울"'), ['서울'], '부호 사이는 단어 경계다');
});

test('패턴 — 단어 단위가 영어에서도 맞는다', () => {
  const re = g.hlCompileRule({ text: 'cat', regex: false, wholeWord: true });
  assert.deepEqual(all(re, 'cat category concat'), ['cat']);
});

test('패턴 — 단어 단위를 끄면 부분 일치도 걸린다', () => {
  const re = g.hlCompileRule({ text: '서울', regex: false, wholeWord: false });
  assert.equal(all(re, '서울 서울시 남서울').length, 3);
});

test('패턴 — 정규식 모드는 입력을 패턴으로 쓴다', () => {
  const re = g.hlCompileRule({ text: '\\d+(?:\\.\\d+)?GWh', regex: true });
  assert.deepEqual(all(re, '2GWh 8.5GWh 20GWh 그리고 GWh'), ['2GWh', '8.5GWh', '20GWh']);
});

test('패턴 — 깨진 정규식은 null', () => {
  assert.equal(g.hlCompileRule({ text: '(', regex: true }), null);
  assert.equal(g.hlCompileRule({ text: '[a-', regex: true }), null);
});

test('패턴 — u 플래그와 안 맞는 이스케이프는 한 번 더 봐준다', () => {
  // '\-' 는 u 모드에서 오류지만 u 없이는 쓸 수 있다. 사용자 정규식이니 살려 준다.
  const re = g.hlCompileRule({ text: 'a\\-b', regex: true });
  assert.ok(re, 'u 없이라도 컴파일돼야 한다');
  assert.deepEqual(all(re, 'a-b'), ['a-b']);
});

test('패턴 — 빈 매치가 나는 정규식도 무한히 돌지 않는다', () => {
  const re = g.hlCompileRule({ text: 'x*', regex: true });
  assert.ok(re);
  // 전역 정규식에 빈 매치가 섞여도 exec 를 손으로 돌릴 때 lastIndex 가 멈추지 않아야 한다.
  let guard = 0;
  let m;
  while ((m = re.exec('axbxc')) && guard < 50) {
    if (m.index === re.lastIndex) re.lastIndex += 1; // 콘텐츠 스크립트가 쓰는 방어와 같은 모양
    guard += 1;
  }
  assert.ok(guard < 50, '멈춰야 한다');
});

test('호스트 — URL 에서 호스트를 뽑고 못 뽑으면 빈 문자열', () => {
  assert.equal(g.hlHostOf('https://Example.COM/a?b=1'), 'example.com');
  assert.equal(g.hlHostOf('그냥 글자'), '');
  assert.equal(g.hlHostOf(''), '');
});

test('호스트 — 서브도메인까지 맞고 여러 표기를 받는다', () => {
  assert.equal(g.hlHostMatches('example.com', 'example.com'), true);
  assert.equal(g.hlHostMatches('example.com', 'mail.example.com'), true);
  assert.equal(g.hlHostMatches('*.example.com', 'mail.example.com'), true);
  assert.equal(g.hlHostMatches('https://example.com/path', 'example.com'), true);
  assert.equal(g.hlHostMatches('example.com', 'notexample.com'), false, '꼬리만 같은 것은 아니다');
  assert.equal(g.hlHostMatches('', 'example.com'), false);
});

test('적용 범위 — 끄면 어디서도 돌지 않는다', () => {
  const s = g.hlNormalizeSettings({ enabled: false });
  assert.equal(g.hlSiteEnabled(s, 'https://example.com/'), false);
});

test('적용 범위 — http·https·file 이 아니면 돌지 않는다', () => {
  const s = g.hlNormalizeSettings({});
  assert.equal(g.hlSiteEnabled(s, 'https://example.com/'), true);
  assert.equal(g.hlSiteEnabled(s, 'file:///Users/me/a.html'), true);
  assert.equal(g.hlSiteEnabled(s, 'chrome://extensions'), false);
  assert.equal(g.hlSiteEnabled(s, 'chrome-extension://abc/popup.html'), false);
  assert.equal(g.hlSiteEnabled(s, 'about:blank'), false);
});

test('적용 범위 — 제외 목록과 허용 목록', () => {
  const block = g.hlNormalizeSettings({ siteMode: 'blocklist', blocklist: ['mail.google.com'] });
  assert.equal(g.hlSiteEnabled(block, 'https://news.example.com/'), true);
  assert.equal(g.hlSiteEnabled(block, 'https://mail.google.com/u/0'), false);

  const allow = g.hlNormalizeSettings({ siteMode: 'allowlist', allowlist: ['example.com'] });
  assert.equal(g.hlSiteEnabled(allow, 'https://docs.example.com/'), true);
  assert.equal(g.hlSiteEnabled(allow, 'https://other.com/'), false);
});
