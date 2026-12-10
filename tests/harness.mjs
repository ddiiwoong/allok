/**
 * 시험 환경. 저장소의 실제 소스 파일을 그대로 올린다.
 *
 * 사본을 만들지 않는 것이 중요하다 — 두 벌을 두면 한쪽만 고쳐져 시험이 엉뚱한 코드를
 * 지키게 된다. palette.js 와 store.js 는 확장에서도 모듈이 아닌 보통 스크립트로
 * 읽히고 전역에 올라가므로, vm 컨텍스트에 차례로 넣는 방식이 실제 구조와 같다.
 */

import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export const readSource = (rel) => readFileSync(join(ROOT, rel), 'utf8');

/**
 * chrome.storage 영역 하나를 흉내 낸다.
 *
 * itemCap 으로 항목당 한도를 재현한다. 실제 chrome.storage.sync 는
 * QUOTA_BYTES_PER_ITEM 이 8,192바이트이고, 키 이름과 값의 JSON 직렬화 길이를 합해 센다.
 */
export function makeArea({ itemCap = Infinity, broken = false } = {}) {
  const data = {};
  const area = {
    data,
    writes: 0,
    itemSize(key, value) {
      return Buffer.byteLength(key + JSON.stringify(value), 'utf8');
    },
    async get(keys) {
      if (broken) throw new Error('storage unavailable');
      if (keys == null) return structuredClone(data);
      const out = {};
      for (const k of Array.isArray(keys) ? keys : [keys]) {
        if (k in data) out[k] = structuredClone(data[k]);
      }
      return out;
    },
    async set(patch) {
      if (broken) throw new Error('storage unavailable');
      for (const [k, v] of Object.entries(patch)) {
        const size = area.itemSize(k, v);
        if (size > itemCap) {
          const error = new Error(
            `QUOTA_BYTES_PER_ITEM quota exceeded for '${k}' (${size} > ${itemCap})`,
          );
          error.quota = true;
          throw error;
        }
      }
      area.writes += 1;
      Object.assign(data, structuredClone(patch));
    },
    async remove(keys) {
      if (broken) throw new Error('storage unavailable');
      for (const k of Array.isArray(keys) ? keys : [keys]) delete data[k];
    },
  };
  return area;
}

/**
 * palette.js + store.js 를 올린 환경. 돌려주는 g 가 그 전역이다.
 *
 * mutate 는 store.js 의 소스를 바꿔 올리는 데 쓴다. 결함을 일부러 되살려 시험이
 * 실제로 그것을 잡는지 보이는 용도이고, 바뀌지 않으면 던진다 — 정규식이 빗나가
 * 원본이 그대로 올라가면 '변종을 잡았다'가 거짓이 되기 때문이다.
 */
export function load({ sync = {}, local = {}, mutate = null } = {}) {
  const syncArea = makeArea(sync);
  const localArea = makeArea(local);
  const sandbox = {
    console,
    structuredClone,
    URL,
    Buffer,
    chrome: { storage: { sync: syncArea, local: localArea } },
  };
  const ctx = createContext(sandbox);
  // 확장에서 읽는 순서와 같다. i18n 이 먼저여야 palette·store 가 hlMsg 를 쓸 수 있다.
  for (const rel of ['src/lib/i18n.js', 'src/lib/palette.js', 'src/lib/store.js']) {
    let source = readSource(rel);
    if (mutate && rel === 'src/lib/store.js') {
      const changed = mutate(source);
      if (changed === source) throw new Error('변종이 소스를 바꾸지 못했다 — 시험의 전제가 깨졌다');
      source = changed;
    }
    runInContext(source, ctx, { filename: rel });
  }
  return { g: sandbox, sync: syncArea, local: localArea };
}

/**
 * vm 안에서 만들어진 값을 이 realm 의 값으로 옮긴다.
 *
 * vm 컨텍스트의 배열·객체는 프로토타입이 달라서 deepStrictEqual 이 내용과 무관하게
 * 거부한다(정규식의 match 결과도 vm 쪽에서 만들어진다). 내용만 보려면 한 번 옮겨야 한다.
 */
export const host = (value) => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

/** 규칙 n 개. 한도를 넘기는 시험에 쓴다. */
export function manyRules(n, prefix = '낱말') {
  return Array.from({ length: n }, (_, i) => ({
    id: `r${i}`,
    text: `${prefix}${i}`,
    color: 'yellow',
    enabled: true,
    wholeWord: false,
    caseSensitive: false,
    regex: false,
  }));
}

/** 규칙 배열이 그 한도에서 실제로 넘치는지 센다. 시험의 전제를 재는 데 쓴다. */
export function rulesItemSize(rules) {
  return Buffer.byteLength('rules' + JSON.stringify(rules), 'utf8');
}
