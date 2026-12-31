// 3.3.2: 체중만 넣은 값 지키기, 목표 진행률과 범위, 1년 키
import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, putHist, putWt, S, today, addDays } from '../src/state.js';
import * as C from '../src/calc.js';
import { renderWeight } from '../src/view-weight.js';
import { yearUp } from '../src/view-sibs.js';

const me = { sex: 'M', age: 35, cm: 175, kg: 80, pbf: 25, smm: null, seg: { lean: {}, fat: {} } }, set = o => Object.assign(S, clean(), o);

test('같은 날 인바디의 체지방률만 고치면 따로 넣은 체중은 남고, 체중을 바꾸면 새 체중을 쓴다', () => {
  set({ me: { ...me }, hist: [{ d: today(), ...me }] }); putWt(today(), 79);
  putHist(today(), { ...me, pbf: 24 }); assert.deepEqual(S.wt, [{ d: today(), kg: 79 }]); assert.equal(S.hist[0].pbf, 24);
  putHist(today(), { ...me, kg: 78 }); assert.deepEqual(S.wt, []);
});
test('목표: 체중을 넘치게 줄여도 체지방률이 그대로면 다 온 것이 아니다', () => {
  assert.equal(C.progress({ kg: 75, pbf: 20, from: { kg: 80, pbf: 25 } }, { kg: 70, pbf: 25 }), 50);
  const g = { kg: 80, pbf: 20, from: { kg: 100, pbf: 30 } }; assert.equal(C.progress(g, { kg: 80.1, pbf: 20 }), 99); assert.equal(C.progress(g, { kg: 80, pbf: 20.02 }), 100);
});
test('목표: 화면에서 고를 수 있는 값은 다시 열어도 남는다', () => {
  const from = { d: '2026-12-01', kg: 200, pbf: 60 };
  for (const g of [{ kg: 251, pbf: 40 }, { kg: 300, pbf: 65 }]) assert.deepEqual(clean({ goal: { ...g, from } }).goal, { ...g, from });
});
test('이레 넘게 안 재도 체중만 넣은 날 목록은 보인다', () => {
  set({ me: { ...me }, hist: [{ d: addDays(today(), -20), ...me }] }); putWt(addDays(today(), -10), 78); assert.match(renderWeight(), /id="wtMore"/);
});
test('1년 동안 자란 키: 꼭 12개월 전 기록이 아니면 어림값이다', () => {
  const T = m => [{ m, v: 110 }, { m: 72, v: 116 }]; assert.deepEqual(yearUp({}, T(60)), { v: 6, sure: true }); for (const m of [59, 61]) assert.equal(yearUp({}, T(m)).sure, false);
});
