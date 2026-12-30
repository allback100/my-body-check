// 3.3: 날마다 잰 체중, 운동 달력의 부위, 형제자매 함께 보기
import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, seedHist, putHist, putWt, guessed, S, today, addDays } from '../src/state.js';
import { weights, weekWt } from '../src/weight.js';

const me = { sex: 'M', age: 35, cm: 174, kg: 78, pbf: 24, smm: 33, seg: { lean: {}, fat: {} } }, set = o => Object.assign(S, o);

test('체중만 넣은 값: 잘못된 값은 걸러지고 같은 날은 하나, 날짜순', () => {
  const o = clean({ wt: [{ d: '2026-12-03', kg: 78 }, { d: '2026-12-01', kg: 79 }, { d: '2026-12-03', kg: 77 }, { d: 'x', kg: 70 }, { d: '2026-12-02', kg: 9999 }, { d: '2026-12-04', kg: 'a' }, null] });
  assert.deepEqual(o.wt.map(x => x.d), ['2026-12-01', '2026-12-03']);
  assert.deepEqual(clean({}).wt, []); assert.deepEqual(clean({ wt: 'nope' }).wt, []);
});
test('인바디 뒤에 체중만 넣으면 지금 몸의 체중만 바뀌고 어림값으로 알린다', () => {
  const a = addDays(today(), -10); set({ me: { ...me }, hist: [{ d: a, ...me }], wt: [] }); assert.equal(guessed(), null);
  putWt(today(), 77.2); assert.equal(S.me.kg, 77.2); assert.equal(S.me.pbf, 24); assert.equal(S.me.smm, 33); assert.deepEqual(guessed(), { d: today(), of: a });
  putWt(addDays(today(), -20), 90); assert.equal(S.me.kg, 77.2); // 인바디보다 앞선 날은 지금 몸을 바꾸지 않는다
  putWt(today(), 78); assert.equal(guessed(), null); assert.equal(S.wt.length, 2);
  // 같은 날 인바디를 넣으면 체중만 넣은 값은 빠진다
  putWt(today(), 77); putHist(today(), { ...me, kg: 76.5 }); assert.ok(!S.wt.some(x => x.d === today()));
});
test('다시 켜도 가장 새 체중이 그대로다. 예전 기록에는 아무 일도 없다', () => {
  const h = [{ d: '2026-12-01', ...me }], o = seedHist(clean({ me: { ...me, kg: 77 }, hist: h, wt: [{ d: '2026-12-05', kg: 77 }] }), {}); assert.equal(o.me.kg, 77); assert.equal(o.me.pbf, 24);
  const p = seedHist(clean({ me: { ...me }, hist: h }), {}); assert.equal(p.me.kg, 78); assert.equal(p.hist.length, 1); assert.deepEqual(p.wt, []);
});
test('일주일 평균: 이번 주와 지난주에 두 번 넘게 쟀을 때만 견준다', () => {
  const N = '2026-12-30', o = { hist: [{ d: '2026-12-20', kg: 80 }], wt: [{ d: '2026-12-23', kg: 79 }, { d: '2026-12-24', kg: 78 }, { d: '2026-12-30', kg: 77 }] }, w = weekWt(o, N);
  assert.equal(w.days.length, 7); assert.equal(w.days[0].d, '2026-12-24'); assert.equal(w.n, 2); assert.equal(w.avg, 77.5); assert.equal(w.old, 79.5); assert.equal(w.diff, -2);
  assert.equal(weekWt({ ...o, hist: [] }, N).diff, null); assert.equal(weekWt({ hist: [], wt: [] }, N).avg, null);
  assert.equal(weights({ hist: [{ d: N, kg: 80 }], wt: [{ d: N, kg: 79 }] })[0].kg, 79);
});
