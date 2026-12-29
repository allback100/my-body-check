// 어른 여러 명과 다시 재기 알림의 기록 정리
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { clean, addDays, S, addAdult, switchAdult, dropAdult } = await import('../src/state.js');
const me = { sex: 'M', age: 35, cm: 174, kg: 78, pbf: 24 };

test('옛 기록은 그대로 첫 사람이 된다', () => {
  const o = clean({ me, hist: [{ ...me, d: '2026-12-01' }] });
  assert.deepEqual([o.adults, o.adult, o.me.kg, o.hist.length], [[{ name: '' }], 0, 78, 1]);
});
test('다른 사람 기록도 하나씩 확인하고, 망가진 값은 버린다', () => {
  const o = clean({ me, adult: 1, adults: [{ name: '<b>나', me: { ...me, kg: 9999 }, fit: { items: [{ k: '없음' }] }, hist: '글자' }, { name: '엄마', me: { kg: 1 } }, null, 3, { name: '다섯' }] });
  assert.equal(o.adults.length, 4); assert.equal(o.adults[0].name, 'b나'); assert.equal(o.adults[0].me.kg, null); assert.deepEqual(o.adults[0].hist, []); assert.deepEqual(o.adults[0].fit.items, []);
  assert.deepEqual(o.adults[1], { name: '엄마' }); assert.equal(o.me.kg, 78);
  assert.equal(clean({ adult: 99, adults: [{}, {}] }).adult, 0); assert.equal(clean({ adult: 3, adults: [{}, {}] }).adult, 1); assert.equal(clean({ adults: 'x' }).adults.length, 1);
  assert.deepEqual(clean(JSON.parse(JSON.stringify(o))), o);
});
test('사람을 바꾸고 지워도 기록이 섞이지 않는다', () => {
  Object.assign(S, clean({ me, hist: [{ ...me, d: '2026-12-01' }] })); addAdult('엄마', 'F'); assert.deepEqual([S.me.kg, S.hist.length, S.adult], [null, 0, 1]);
  S.me.kg = 57; switchAdult(0); assert.deepEqual([S.me.kg, S.hist.length, S.adults[1].me.kg], [78, 1, 57]); switchAdult(1); assert.equal(S.me.kg, 57); assert.equal(S.adults[0].me.kg, 78);
  dropAdult(); assert.deepEqual([S.me.kg, S.adults.length, S.adult], [78, 1, 0]); dropAdult(); assert.equal(S.me.kg, 78);
});
test('날짜 더하기', () => { assert.equal(addDays('2026-12-28', 14), '2027-01-11'); assert.equal(addDays('2028-02-28', 1), '2028-02-29') });
