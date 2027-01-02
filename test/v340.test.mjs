// 3.4.0: GPT 혹평에서 나온 것들
import test from 'node:test';
import assert from 'node:assert/strict';
import { weekWt } from '../src/weight.js';

test('체중이 일주일 새 10% 넘게 벌어지면 잘못 넣은 값으로 보고 확인하게 한다', () => {
  const N = '2026-12-30', wt = L => ({ hist: [], wt: L.map(([d, kg]) => ({ d, kg })) });
  assert.deepEqual(weekWt(wt([['2026-12-28', 78], ['2026-12-30', 178]]), N).odd, [78, 178]);
  assert.equal(weekWt(wt([['2026-12-28', 78], ['2026-12-30', 80.5]]), N).odd, null);
  for (const [d, odd] of [['2026-12-23', [70, 78]], ['2026-12-22', null], ['2026-12-17', null]]) assert.deepEqual(weekWt(wt([[d, 70], ['2026-12-30', 78]]), N).odd, odd); // 이레 안에 잰 것끼리만 견준다
  assert.equal(weekWt(wt([['2026-11-01', 100], ['2026-12-30', 78]]), N).odd, null); assert.equal(weekWt(wt([]), N).odd, null);
});
