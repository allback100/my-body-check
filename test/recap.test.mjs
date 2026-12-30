// 돌아보기(한 달, 한 해)와 지난 기록과 견주기
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../src/state.js';
import { recapMonth, recapYear, grew, often, daysIn } from '../src/recap.js';
import { changed, isBest, score, rankFit } from '../src/fit-score.js';

const L = (ex, kg, d, reps = 10, sets = 3) => ({ k: 'lift', ex, kg, reps, sets, spare: '1', d }), P = (reps, d) => ({ k: 'pushup', reps, d }), R = (km, min, d) => ({ k: 'cardio', type: 'run', km, min, inc: 0, effort: '2', d });
Object.assign(S.me, { sex: 'M', age: 35, cm: 174, kg: 78, pbf: 24 }); const g = 'general', rate = i => score(i, g)[0], rank = i => rankFit(i, g).rank;

test('무엇이 바뀌었나: 오르면 오른 값, 내리면 내린 값 하나만', () => {
  const w = changed(L('bench', 60), L('bench', 65), g); assert.deepEqual([w.up, w.from, w.to, w.unit], [true, '60', '65', 'kg']); assert.match(w.text, /5kg 더 들었어요/);
  assert.equal(changed(L('bench', 60), L('bench', 60), g), null);
  const r = changed(L('bench', 60, '', 8), L('bench', 60, '', 10), g); assert.deepEqual([r.from, r.to, r.unit], ['8', '10', '회']);
  const t = changed(R(5, 33), R(5, 29), g); assert.deepEqual([t.up, t.from, t.to, t.unit], [true, '33', '29', '분']);
  assert.equal(changed(P(20), P(15), g).up, false); assert.match(changed(P(20), P(15), g).text, /5회 덜 했어요/);
  for (const [a, b] of [[L('bench', 60, '', 10), L('bench', 70, '', 5)], [L('bench', 70, '', 5), L('bench', 60, '', 12)], [R(5, 30), R(10, 65)], [R(10, 65), R(5, 28)], [L('bench', 60), L('bench', 62.5)]]) { const c = changed(a, b, g); if (c) { assert.equal(c.up, rate(b) > rate(a)); assert.doesNotMatch(c.text, /NaN|undefined/) } }
});
test('점수가 같아도 하나만 바뀌었으면 그 값을 알려 준다(파워를 넣은 실내자전거의 거리)', () => {
  const B = (km, watts, min = 30) => ({ k: 'cardio', type: 'bikein', km, min, inc: 0, watts, effort: '2' }), c = changed(B(10, 150), B(12, 150), g), d = changed(B(12, 150), B(10, 150), g);
  assert.deepEqual([c.up, c.from, c.to, c.unit], [true, '10', '12', 'km']); assert.match(c.text, /2km 더 갔어요/); assert.equal(d.up, false); assert.match(d.text, /2km 덜 갔어요/);
  assert.equal(changed(B(null, 150, 3), B(null, 150, 2), g), null, '거리가 없으면 빨라졌다고 하지 않는다');
  assert.equal(changed(B(10, 150), B(10, 150), g), null); assert.equal(changed(B(null, 150), B(12, 150), g), null);
});
test('최고 기록: 지난 기록이 있어야 하고, 같으면 아니다', () => {
  S.fit.log = [L('bench', 60, '2026-11-01'), L('bench', 62.5, '2026-11-20')];
  assert.equal(isBest(L('bench', 65), g), true); assert.equal(isBest(L('bench', 62.5), g), false); assert.equal(isBest(L('squat', 100), g), false); S.fit.log = [];
});
const fit = { items: [L('bench', 65, '2026-12-28'), P(20, '2026-12-28'), R(5, 29, '2026-12-27'), { k: 'pushup', reps: 9 }], log: [L('bench', 60, '2026-12-05'), L('bench', 55, '2026-11-20'), R(5, 33, '2026-10-01'), P(18, '2025-12-31')] };
test('한 달: 날 수, 지난달, 가장 크게 는 운동, 가장 적은 것', () => {
  const hist = [{ d: '2026-11-30', kg: 80 }, { d: '2026-12-01', kg: 79 }, { d: '2026-12-20', kg: 78 }], kids = [{ items: [{ m: 80, cm: 120, d: '2026-06-01' }, { m: 86, cm: 124, d: '2026-12-10' }] }, { items: [{ m: 20, kg: 11, d: '2026-12-10' }] }], r = recapMonth({ fit, hist, kids }, '2026-12', rate);
  assert.deepEqual([r.days, r.before, r.n], [3, 1, { upper: 3, lower: 0, cardio: 1 }]); assert.equal(r.least, 'lower');
  assert.equal(r.grew.i.ex, 'bench'); assert.deepEqual([r.grew.p.kg, r.grew.i.kg], [55, 65]); // 달 앞의 마지막 기록과 견준다
  assert.deepEqual([r.body.now.kg, r.body.was.kg], [78, 79]); assert.deepEqual(r.kid.map(k => [k.at, k.i.cm, k.p.cm]), [[0, 124, 120]]);
  assert.equal(r.rows.reduce((a, x) => a + x.n, 0), 4); assert.equal(often(fit, '2026-12').n, 2);
});
test('해가 바뀌는 달과 빈 달', () => {
  const r = recapMonth({ fit }, '2026-01', rate); assert.deepEqual([r.days, r.before, r.grew, r.least, r.body], [0, 1, null, null, null]); assert.equal(daysIn(fit, '2025'), 1);
  assert.equal(recapMonth({ fit: { items: [], log: [] } }, '2026-12', rate).days, 0);
});
test('한 해: 달마다 날 수, 가장 잘한 것', () => {
  const y = recapYear({ fit }, '2026', rate, rank); assert.deepEqual(y.months, [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 3]); assert.deepEqual([y.total, y.max, y.top], [5, 3, 12]);
  const all = [...fit.items, ...fit.log].filter(i => i.d?.startsWith('2026')); assert.equal(y.best.rank, Math.min(...all.map(rank)));
  const no = recapYear({ fit: { items: [], log: [] } }, '2026', rate, rank); assert.deepEqual([no.total, no.top, no.best, no.grew], [0, 0, null, null]);
  assert.equal(recapYear({ fit }, '2026').best, null); // 나이나 체중이 없으면 등수 없이
});
test('는 운동이 없으면 null: 같거나 줄었을 때', () => { assert.equal(grew({ items: [P(10, '2026-12-02')], log: [P(12, '2026-12-01')] }, '2026-12', rate), null); assert.equal(grew({ items: [P(10, '2026-12-02')], log: [] }, '2026-12', rate), null) });
