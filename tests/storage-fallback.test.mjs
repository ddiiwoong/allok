/**
 * 저장 한도에 걸렸을 때의 동작.
 *
 * 왜 이 시험이 있는가: chrome.storage.sync 의 항목당 한도는 8,192바이트인데 규칙 전체가
 * 'rules' 한 항목에 들어간다. 규칙 하나가 120~150바이트이므로 키워드가 쉰에서 예순쯤
 * 넘어가면 set 이 거부된다. 예전 코드는 그 거부를 잡지 않아서 화면에는 저장된 것처럼
 * 보이고 값은 사라졌다.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, manyRules, rulesItemSize } from './harness.mjs';

const CAP = 8192; // 실제 QUOTA_BYTES_PER_ITEM

test('하네스 자기검증 — 작은 항목은 들어가고 큰 항목은 거부된다', async () => {
  const { sync } = load({ sync: { itemCap: CAP } });

  await sync.set({ rules: manyRules(3) });
  assert.equal(sync.data.rules.length, 3, '작은 저장은 들어가야 한다');

  const big = manyRules(120);
  assert.ok(
    rulesItemSize(big) > CAP,
    `시험의 전제가 깨졌다: 규칙 120개가 ${rulesItemSize(big)}바이트로 한도 ${CAP} 안에 들어간다`,
  );
  await assert.rejects(() => sync.set({ rules: big }), /quota exceeded/);
});

test('한도 안이면 sync 에 저장되고 기기 저장 모드가 아니다', async () => {
  const { g, sync, local } = load({ sync: { itemCap: CAP } });

  const saved = await g.hlSaveRules(manyRules(5));

  assert.equal(saved.length, 5);
  assert.equal(sync.data.rules.length, 5, 'sync 에 들어가야 한다');
  assert.equal(local.data.rules, undefined, 'local 은 건드리지 않아야 한다');
  assert.equal(await g.hlIsLocalOnly(), false);
  assert.equal(await g.hlActiveArea(), 'sync');
});

test('한도를 넘으면 던지지 않고 local 로 떨어뜨리며 값을 지킨다', async () => {
  const { g, sync, local } = load({ sync: { itemCap: CAP } });
  const big = manyRules(120);

  const saved = await g.hlSaveRules(big); // 예전 코드는 여기서 거부를 흘렸다

  assert.equal(saved.length, 120, '호출한 쪽은 정규화된 전체를 받아야 한다');
  assert.equal(local.data.rules.length, 120, 'local 에 전체가 남아야 한다');
  assert.equal(sync.data.rules, undefined, 'sync 에는 들어가지 않는다');
  assert.equal(await g.hlIsLocalOnly(), true, '기기 저장 모드 깃발이 서야 한다');

  const state = await g.hlLoadState();
  assert.equal(state.rules.length, 120, '다시 읽으면 전체가 나와야 한다');
});

test('떨어질 때 sync 에 있던 설정이 기본값으로 되돌아가지 않는다', async () => {
  const { g, sync } = load({ sync: { itemCap: CAP } });

  // 먼저 설정을 sync 에 넣어 둔다.
  await g.hlSaveSettings({ siteMode: 'blocklist', blocklist: ['mail.google.com'], maxMatches: 777 });
  assert.equal(sync.data.settings.siteMode, 'blocklist');

  // 규칙이 넘쳐 local 로 떨어진다. settings 는 이번 저장에 들어 있지 않다.
  await g.hlSaveRules(manyRules(120));

  const state = await g.hlLoadState();
  assert.equal(state.settings.siteMode, 'blocklist', '사이트 모드가 살아 있어야 한다');
  assert.deepEqual(state.settings.blocklist, ['mail.google.com'], '제외 목록이 살아 있어야 한다');
  assert.equal(state.settings.maxMatches, 777);
});

test('기기 저장 모드에서 설정만 저장해도 규칙이 사라지지 않는다', async () => {
  const { g, sync } = load({ sync: { itemCap: CAP } });

  await g.hlSaveRules(manyRules(120));
  assert.equal(await g.hlIsLocalOnly(), true);

  // settings 하나는 sync 한도에 들어간다. 이때 sync 로 '일부만' 올리고 깃발을 내리면
  // sync 의 비어 있는 rules 를 진짜로 읽게 된다.
  await g.hlSaveSettings({ maxMatches: 1234 });

  const state = await g.hlLoadState();
  assert.equal(state.rules.length, 120, '규칙이 그대로 있어야 한다');
  assert.equal(state.settings.maxMatches, 1234);
  assert.equal(await g.hlIsLocalOnly(), true, '규칙이 아직 안 들어가므로 기기 저장 모드여야 한다');
  assert.equal(sync.data.rules, undefined, 'sync 에 반쪽 상태를 만들지 않아야 한다');
});

test('한도 아래로 줄이면 sync 로 돌아오고 전체가 올라간다', async () => {
  const { g, sync, local } = load({ sync: { itemCap: CAP } });

  await g.hlSaveRules(manyRules(120));
  await g.hlSaveSettings({ maxMatches: 1234, siteMode: 'allowlist', allowlist: ['news.ycombinator.com'] });
  assert.equal(await g.hlIsLocalOnly(), true);

  await g.hlSaveRules(manyRules(5)); // 사용자가 키워드를 지웠다

  assert.equal(await g.hlIsLocalOnly(), false, '깃발이 내려가야 한다');
  assert.equal(await g.hlActiveArea(), 'sync');
  assert.equal(sync.data.rules.length, 5);
  assert.equal(sync.data.settings.maxMatches, 1234, '설정도 함께 올라가야 한다');
  assert.deepEqual(sync.data.settings.allowlist, ['news.ycombinator.com']);
  assert.equal(local.data[g.HL_LOCAL_ONLY_KEY], undefined, '깃발 키가 지워져야 한다');

  const state = await g.hlLoadState();
  assert.equal(state.rules.length, 5);
  assert.equal(state.settings.maxMatches, 1234);
});

test('local 까지 막혀도 던지지 않는다', async () => {
  const { g } = load({ sync: { itemCap: 10 }, local: { broken: true } });

  const saved = await g.hlSaveRules(manyRules(3));

  assert.equal(saved.length, 3, '저장은 못 해도 호출한 쪽에 정규화된 값은 돌려준다');
  const state = await g.hlLoadState();
  assert.equal(state.rules.length, 0, '읽기도 조용히 빈 값이어야 한다');
  assert.equal(state.settings.siteMode, 'all', '설정은 기본값으로 떨어진다');
});

test('증명 — 대체 경로를 없애면 저장이 조용히 날아간다', async () => {
  // 위 시험들이 헛돌지 않는다는 증거. hlWrite 를 예전처럼 sync 직접 쓰기로 되돌린
  // 변종을 올려, 같은 상황에서 실제로 값이 사라지는 것을 확인한다.
  const mutate = (src) =>
    src.replace(
      /async function hlWrite\(patch\) \{[\s\S]*?\n\}\n/,
      'async function hlWrite(patch) {\n  await chrome.storage[HL_SYNC_AREA].set(patch);\n  return HL_SYNC_AREA;\n}\n',
    );
  const { g, sync, local } = load({ sync: { itemCap: CAP }, mutate });

  await assert.rejects(
    () => g.hlSaveRules(manyRules(120)),
    /quota exceeded/,
    '대체 경로가 없으면 거부가 호출한 쪽까지 올라온다',
  );
  assert.equal(sync.data.rules, undefined, 'sync 에 없다');
  assert.equal(local.data.rules, undefined, 'local 에도 없다 — 값이 사라졌다');
  assert.equal(await g.hlIsLocalOnly(), false, '떨어진 사실도 남지 않는다');
});

test('sync 가 아예 죽어 있어도 첫 저장부터 local 로 간다', async () => {
  const { g, local } = load({ sync: { broken: true } });

  await g.hlSaveRules(manyRules(4));

  assert.equal(await g.hlIsLocalOnly(), true);
  assert.equal(local.data.rules.length, 4);
  assert.equal((await g.hlLoadState()).rules.length, 4);
});
