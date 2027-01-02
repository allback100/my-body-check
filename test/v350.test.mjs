// 3.5.0: 운동한 날짜를 골라 넣기
import test from 'node:test';
import assert from 'node:assert/strict';
import { addFit, undoFit } from '../src/fit-score.js';

const B = (kg, d) => ({ k: 'lift', ex: 'bench', kg, reps: 10, sets: 3, spare: '1', d }), kgs = L => L.map(i => i.kg);
const make = () => ({ items: [{ k: 'pushup', reps: 20, d: '2027-01-01' }, B(60, '2027-01-01')], log: [B(50, '2026-12-01'), B(55, '2026-12-20')] });
test('지난 날짜로 넣으면 최근 기록은 그대로 두고 날짜 차례에 맞게 들어간다', () => {
  const f = make(), r = addFit(f, B(52), '2026-12-10', true);
  assert.equal(r.late, true); assert.deepEqual(kgs(f.log), [50, 52, 55]); assert.equal(f.items[1].kg, 60); assert.equal(r.now.d, '2026-12-10');
  assert.equal(undoFit(f, r), true); assert.deepEqual(f, make()); assert.equal(undoFit(f, r), false);
});
test('지난 날짜라도 가장 최근이면 순위에 쓰고, 첫 기록이면 그대로 들어간다', () => {
  const f = make(); let r = addFit(f, B(65), '2027-01-01', true); assert.equal(f.items[0].kg, 65); assert.deepEqual(kgs(f.log), [50, 55, 60]);
  undoFit(f, r); assert.deepEqual(f, make());
  r = addFit(f, { ...B(80), ex: 'squat' }, '2026-11-01', true); assert.equal(f.items[0].ex, 'squat'); undoFit(f, r); assert.deepEqual(f, make());
});
test('오늘 기록은 앞 기록의 날짜와 상관없이 순위에 쓴다', () => {
  const f = make(); f.items[1].d = '2027-09-09'; addFit(f, B(70), '2027-01-02'); assert.equal(f.items[0].kg, 70);
});
