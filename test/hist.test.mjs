// 변화 기록 저장·검사와 결과지 두 번째 읽기 합치기
import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, seedHist, putHist, S, today } from '../src/state.js';
import { settle } from '../src/sheet.js';

const me = { sex: 'F', age: 35, cm: 162, kg: 58, pbf: 29, smm: 21, seg: { lean: {}, fat: {} } };

test('변화 기록: 잘못된 값과 같은 날짜는 걸러지고 날짜순으로 정렬된다', () => {
  const o = clean({ hist: [{ d: '2026-05-02', ...me }, { d: '2026-03-01', ...me, kg: 60 }, { d: '2026-05-02', ...me, kg: 1 }, { d: 'x', ...me }, { d: '2026-04-01', ...me, pbf: 99 }, null], bk: 'nope' });
  assert.deepEqual(o.hist.map(x => x.d), ['2026-03-01', '2026-05-02']);
  assert.equal(o.hist[0].kg, 60);
  assert.equal(o.bk, '');
  assert.equal(clean({ bk: '2026-01-02' }).bk, '2026-01-02');
});

test('변화 기록: 예전 저장값은 오늘 기록 하나로 옮기고, 기록이 있으면 건드리지 않는다', () => {
  const a = seedHist(clean({ me }));
  assert.equal(a.hist.length, 1); assert.equal(a.hist[0].d, today()); assert.equal(a.hist[0].kg, 58);
  assert.equal(seedHist(clean({})).hist.length, 0);
  const b = seedHist(clean({ me, hist: [{ d: '2026-01-01', ...me, kg: 61 }] }));
  assert.deepEqual(b.hist.map(x => x.kg), [61]);
});

test('변화 기록: 같은 날짜는 새 값으로 바뀌고 순서가 유지된다', () => {
  S.hist = [];
  putHist('2026-06-01', me); putHist('2026-02-01', { ...me, kg: 62 }); putHist('2026-06-01', { ...me, kg: 57 });
  assert.deepEqual(S.hist.map(x => `${x.d}:${x.kg}`), ['2026-02-01:62', '2026-06-01:57']);
});

test('결과지 다시 읽기: 처음 읽은 값은 그대로, 빈 값만 채운다', () => {
  const a = { kg: 70, seg: { lean: { la: 3.1 }, fat: {} } }, b = { kg: 71, pbf: 20, age: 40, seg: { lean: { la: 9, ra: 3.2 }, fat: { tr: 8 } } };
  const r = settle([a, b]);
  assert.equal(r.kg, 70); assert.equal(r.pbf, 20); assert.equal(r.age, 40);
  assert.deepEqual(r.seg, { lean: { la: 3.1, ra: 3.2 }, fat: { tr: 8 } });
  assert.deepEqual(a.seg.lean, { la: 3.1 });
});
