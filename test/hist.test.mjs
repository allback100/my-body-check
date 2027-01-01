// 변화 기록 저장·검사와 결과지 두 번째 읽기 합치기
import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, seedHist, putHist, dropHist, save, S, today, DATE, field } from '../src/state.js';
import { settle } from '../src/sheet.js';
import { stepper } from '../src/step.js';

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

test('변화 기록: 마지막 하나를 지우면 다시 열어도 되살아나지 않는다', () => {
  const again = () => seedHist(clean(JSON.parse(JSON.stringify(S))));
  S.hist = []; putHist('2026-02-01', { ...me, kg: 62 }); putHist('2026-06-01', me); S.me = structuredClone(me);
  dropHist(1); assert.deepEqual(again().hist.map(x => x.kg), [62]); assert.equal(again().me.kg, 62);
  S.wt = [{ d: '2026-06-02', kg: 58 }]; dropHist(0); assert.equal(again().hist.length, 0); S.wt = [];
  assert.deepEqual([S.me.sex, S.me.age, S.me.cm, S.me.kg, S.me.pbf, S.me.smm], ['F', 35, 162, 58, null, null]);
});

test('오래된 기록도 개수 때문에 잘리지 않는다', () => {
  const day = n => new Date(Date.UTC(2015, 0, 1 + n)).toISOString().slice(0, 10);
  const o = clean({ hist: Array.from({ length: 301 }, (_, n) => ({ d: day(n), ...me })), fit: { log: Array.from({ length: 3001 }, (_, n) => ({ k: 'pushup', reps: 10, d: day(n) })) } });
  assert.equal(o.hist.length, 301); assert.equal(o.hist[0].d, day(0)); assert.equal(o.fit.log.length, 3001);
  assert.equal(clean({ wt: Array.from({ length: 4001 }, (_, n) => ({ d: day(n), kg: 70 })) }).wt.length, 4001);
});

test('저장에 실패하면 false 를 돌려주고, 뒤따르는 알림이 경고를 덮지 못한다', async () => {
  const { toast } = await import('../src/state.js'), box = { textContent: '' }, old = ['document', 'localStorage'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]), set = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  try {
    set('document', { querySelector: () => box }); set('localStorage', { getItem: () => null, setItem() { throw Error('full') } });
    assert.equal(save(), false); toast('저장했어요'); assert.match(box.textContent, /막혀/);
    set('localStorage', { getItem: () => null, setItem() {} }); assert.equal(save(), true); toast('저장했어요'); assert.equal(box.textContent, '저장했어요');
  } finally { for (const [k, d] of old) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k] }
});

test('날짜는 달력에 있는 글자만 받는다: 배열, 2월 30일, 빈칸은 버린다', () => {
  for (const d of [['2026-12-01'], '2026-02-30', '2026-13-01', '2026.12.01', '', null, undefined, 20261201]) assert.equal(DATE.test(d), false, String(d));
  assert.ok(DATE.test('2024-02-29')); assert.ok(DATE.test('2026-12-01'));
  const o = clean({ bk: ['2026-12-01'], recap: ['2026-11'], hist: [{ d: ['2026-12-01'], ...me }], fit: { items: [{ k: 'pushup', reps: 9, d: ['2026-12-01'] }] } });
  assert.deepEqual([o.bk, o.recap, o.hist.length, o.fit.items], ['', '', 0, [{ k: 'pushup', reps: 9 }]]);
});

test('입력칸: 쓰던 글자를 다시 채울 때 화면 코드로 바뀌지 않는다', () => {
  for (const h of [field('a', '나이', '세', '"><img src=x>'), stepper('a', '나이', '세', '"><img src=x>')]) { assert.ok(!h.includes('<img')); assert.ok(h.includes('value="&quot;&gt;&lt;img src=x&gt;"')) }
  assert.ok(field('a', '', '', 0).includes('value="0"')); assert.ok(field('a', '', '', null).includes('value=""'));
});
