// 3.3.3: 두 창에서 쓸 때 기록 지키기, 예시를 봐도 내 값 지키기, 그대로 두기로 한 목표
import test from 'node:test';
import assert from 'node:assert/strict';
const box = { v: null }; globalThis.localStorage = { getItem: () => box.v, setItem: (_, t) => { box.v = t } };
const { clean, seedHist, S, save, pull, undemo, addAdult, switchAdult } = await import('../src/state.js');
const C = await import('../src/calc.js'), { dayMap } = await import('../src/calendar.js');
const me = { sex: 'F', age: 42, cm: null, kg: 60, pbf: null, smm: null, seg: { lean: {}, fat: {} } }, set = o => Object.assign(S, clean(), o);
const demo = () => set({ mine: { ...me }, me: { ...me, sex: 'M', age: 35, cm: 175, kg: 78, pbf: 20 }, demo: true });

test('다른 창이 기록을 바꿨으면 그 기록을 읽고, 보는 화면만 다르면 그대로 둔다', () => {
  set({ me: { ...me } }); assert.ok(save()); assert.equal(pull(), false);
  box.v = JSON.stringify({ ...JSON.parse(box.v), tab: 'fit' }); assert.equal(pull(), false); assert.equal(S.tab, 'body');
  const d = { ...me, d: '2026-12-01', cm: 160, pbf: 30 }; box.v = JSON.stringify({ ...S, tab: 'grow', hist: [d] });
  assert.equal(pull(), true); assert.equal(S.hist.length, 1); assert.equal(S.tab, 'body'); assert.equal(pull(), false);
  // 내용이 같고 적힌 차례만 다르면 그대로 둔다(쓰던 창이 닫히지 않게)
  const { age, ...rest } = S.me; box.v = JSON.stringify({ ...S, me: { ...rest, age }, tab: 'grow' }); assert.equal(pull(), false);
});
test('예시를 본 뒤 다시 열거나 가족을 바꿔도 내 성별·나이·체중이 남는다', () => {
  demo(); const o = seedHist(clean(JSON.parse(JSON.stringify(S)))); assert.deepEqual([o.demo, o.mine, o.me], [false, null, me]); assert.equal(o.hist.length, 0);
  demo(); addAdult('둘째', 'M'); switchAdult(0); assert.deepEqual(S.me, me);
  demo(); undemo(); assert.deepEqual(S.me, me);
});
test('목표: 그대로 두기로 한 값이 크게 벗어나면 다 온 것이 아니다', () => {
  const from = { kg: 80, pbf: 25 }, p = (g, m) => C.progress({ ...g, from }, m);
  assert.equal(p({ kg: 80, pbf: 20 }, { kg: 80.9, pbf: 20 }), 100); assert.equal(p({ kg: 80, pbf: 20 }, { kg: 85, pbf: 20 }), 60);
  assert.ok(p({ kg: 75, pbf: 25 }, { kg: 75, pbf: 35 }) < 20); assert.ok(p(from, { kg: 90, pbf: 35 }) < 20); assert.equal(p(from, from), 100);
});
test('달력: 같은 날 기록은 넣은 차례대로 모인다', () => { const i = n => ({ k: 'pushup', reps: n, d: '2026-12-01' }); assert.deepEqual(dayMap({ log: [i(1), i(2)], items: [i(3)] }).get('2026-12-01').map(x => x.reps), [1, 2, 3]) });
