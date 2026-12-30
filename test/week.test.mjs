// 운동 달력, 아이 예상 키 그림에 쓰는 계산
import test from 'node:test';
import assert from 'node:assert/strict';
import { dayMap, kinds, monday, pastList, weekInfo } from '../src/calendar.js';
import { picks, pickMarks } from '../src/grow-ahead.js';

const L = (ex, d) => ({ k: 'lift', ex, kg: 50, reps: 10, sets: 3, spare: '1', d }), P = d => ({ k: 'pushup', reps: 10, d }), R = d => ({ k: 'cardio', type: 'run', km: 5, min: 30, d });
test('월요일: 달과 해가 바뀌어도 맞다', () => {
  for (const [d, m] of [['2026-12-28', '2026-12-28'], ['2026-12-30', '2026-12-28'], ['2027-01-03', '2026-12-28'], ['2027-01-04', '2027-01-04'], ['2028-03-01', '2028-02-28']]) assert.equal(monday(d), m);
});
test('이번 주와 최근 네 주: 하루에 여러 번 해도 하루', () => {
  const fit = { items: [L('bench', '2026-12-28'), P('2026-12-28'), R('2026-12-30'), { ...P(), d: undefined }], log: [L('squat', '2026-12-20'), R('2026-12-07')] }, w = weekInfo(fit, '2026-12-30');
  assert.equal(w.n, 2); assert.deepEqual(w.past, [{ from: '2026-12-07', n: 1 }, { from: '2026-12-14', n: 1 }, { from: '2026-12-21', n: 0 }, { from: '2026-12-28', n: 2 }]);
  assert.deepEqual(w.rest, { cat: '하체', days: 10 }); assert.equal(dayMap(fit).get('2026-12-28').length, 2); assert.equal(dayMap(fit).size, 4);
  assert.equal(weekInfo({ items: [P('2026-12-24')], log: [] }, '2026-12-30').rest, null); assert.equal(weekInfo({ items: [P('2026-12-23')], log: [] }, '2026-12-30').rest.days, 7);
  assert.deepEqual([weekInfo({ items: [], log: [] }, '2026-12-30').n, weekInfo({ items: [], log: [] }, '2026-12-30').rest], [0, null]);
});
test('지난 이력: 새것부터 달마다, 빠지는 기록이 없다', () => {
  const fit = { items: [L('bench', '2026-12-28'), P('2026-12-28'), { ...P(), d: undefined, reps: 3 }], log: [L('bench', '2025-12-30'), R('2026-11-02'), L('bench', '2026-12-01')] }, G = pastList(fit);
  assert.deepEqual(G.map(g => [g.m, g.days, g.L.length]), [['2026-12', 2, 3], ['2026-11', 1, 1], ['2025-12', 1, 1], ['', 0, 1]]);
  const one = pastList(fit, L('bench')); assert.deepEqual(one.flatMap(g => g.L.map(i => i.d)), ['2026-12-28', '2026-12-01', '2025-12-30']);
  assert.deepEqual(kinds(fit).map(k => k.ex || k.k), ['bench', 'pushup', 'cardio']); assert.deepEqual(pastList({ items: [], log: [] }), []);
});
test('앞으로의 나이 고르기: 지금보다 뒤, 18세까지, 겹치지 않음', () => {
  assert.deepEqual(picks(102, 227), [11, 13, 18]);
  for (let m = 0; m <= 230; m++) for (const to of [35, 107, 227]) { const a = picks(m, to), z = Math.min(18, Math.floor(to / 12)); assert.ok(a.length <= 3 && new Set(a).size === a.length && a.every((v, i) => v * 12 > m && v <= z && (!i || v > a[i - 1])), `${m} ${to} ${a}`); if (z > Math.floor(m / 12)) assert.equal(a.at(-1), z) }
});
test('문틀 줄: 지금은 늘 있고 서로 겹치지 않는다', () => {
  const me = { cm: 131 }, was = [{ cm: 117 }, { cm: 130.5 }, { cm: 124 }], will = [{ cm: 174 }, { cm: 145 }, { cm: 132 }];
  for (const gap of [0, 5, 12, 60]) { const r = pickMarks(me, was, will, gap); assert.ok(r.includes(me)); for (let i = 1; i < r.length; i++) assert.ok(r[i - 1].cm - r[i].cm >= gap) }
});
