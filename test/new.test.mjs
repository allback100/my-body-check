// 1.8.0: 목표 몸, 예상 키, 저장 구조 옮기기
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/calc.js';
import { clean, seedHist, sameFit, kidName, S } from '../src/state.js';

const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} ≈ ${b}`);
const me = { sex: 'M', age: 35, cm: 174, kg: 80, pbf: 25, smm: 33, seg: { lean: { la: 3, ra: 3.3 }, fat: { tr: 10 } } };

test('목표 몸: 전체와 부위가 같은 비율로 바뀌고 원래 값은 그대로', () => {
  const g = C.goalBody(me, { kg: 74, pbf: 18.9 }), k = 74 * (1 - .189) / 60;
  near(g.seg.lean.la, 3 * k, 1e-9); near(g.seg.lean.ra / g.seg.lean.la, 1.1, 1e-9); near(g.seg.fat.tr, 10 * 74 * .189 / 20, 1e-9);
  assert.equal(me.seg.lean.la, 3); assert.equal(me.kg, 80);
});
test('목표까지 온 정도: 0, 절반, 지나침, 거꾸로', () => {
  const g = { kg: 70, pbf: 15, from: { kg: 80, pbf: 25 } };
  assert.equal(C.progress(g, me), 0); assert.equal(C.progress(g, { kg: 75, pbf: 20 }), 50); assert.equal(C.progress(g, { kg: 60, pbf: 10 }), 100); assert.equal(C.progress(g, { kg: 90, pbf: 30 }), 0);
  assert.equal(C.progress({ kg: 80, pbf: 25, from: { kg: 80, pbf: 25 } }, me), 100);
});
test('예상 키: 중간 키 아이는 성인 중간값, 부모 키 공식', () => {
  const [L, M, Sg] = C.lmsAt('height', 'M', 100), a = C.adult({ sex: 'M', pa: 175, ma: 162 }, { m: 100 }, { z: C.lmsZ([L, M, Sg], M) });
  near(a.own, C.lmsAt('height', 'M', 227)[1], .01); assert.equal(a.mid, 175);
  assert.equal(C.adult({ sex: 'F', pa: 175, ma: 162 }, { m: 100 }, null).mid, 162);
  assert.equal(C.adult({ sex: 'F' }, { m: 10 }, { z: 0 }).own, null);
});
test('자라는 속도: 6개월 넘게 떨어진 기록만 쓴다', () => {
  const now = { m: 96, cm: 128 }, G = { sex: 'M', items: [{ m: 84, cm: 122 }, { m: 93, cm: 127 }, now] };
  near(C.speed(G, now).v, 6, 1e-9); assert.ok(C.speed(G, now).avg > 4 && C.speed(G, now).avg < 8);
  assert.equal(C.speed({ sex: 'M', items: [now] }, now), null);
});
test('예전 저장값: 아이 한 명, 얼굴 글자열을 새 구조로 옮긴다', () => {
  const o = clean({ grow: { sex: 'F', birth: '2019-03-20', items: [{ m: 60, kg: 18 }] }, face: 'data:image/jpeg;base64,AAAA', tone: { skin: '#aabbcc', hair: '#112233' } });
  assert.equal(o.kids.length, 1); assert.equal(o.grow, o.kids[0]); assert.equal(o.grow.sex, 'F'); assert.equal(o.grow.items.length, 1);
  assert.deepEqual(o.face, { img: 'data:image/jpeg;base64,AAAA', pts: null, skin: '#aabbcc', hair: '#112233', style: 'auto' });
  const again = clean(JSON.parse(JSON.stringify(o))); assert.deepEqual(again, o); assert.equal(again.grow, again.kids[0]);
});
test('망가진 값: 얼굴, 목표, 아이, 운동 기록', () => {
  const o = clean({ face: { img: 'javascript:alert(1)' }, goal: { kg: 'x', pbf: 10 }, kids: [{}, { name: '<img src=x>긴이름입니다열글자', sex: 'Z', pa: 9 }], kid: 1, fit: { log: [null, { k: 'pushup', reps: -1 }, { k: 'pushup', reps: 9, d: '2026-01-02' }, { k: 'pushup', reps: 8, d: '2026-01-01' }] } });
  assert.equal(o.face, null); assert.equal(o.goal, null); assert.equal(o.kids.length, 2); assert.equal(o.kid, 1); assert.ok(!/[<>]/.test(o.grow.name) && o.grow.name.length <= 8); assert.equal(o.grow.pa, null);
  assert.deepEqual(o.fit.log.map(x => x.reps), [8, 9]);
});
test('지금 몸은 늘 가장 최근 기록과 같다', () => {
  const h = (d, kg) => ({ d, ...me, kg }), o = seedHist(clean({ me: h('', 90), hist: [h('2026-01-01', 90), h('2026-05-01', 80)] })); assert.equal(o.me.kg, 80); assert.equal(o.hist.length, 2);
});
test('같은 운동 판단', () => { assert.ok(sameFit({ k: 'lift', ex: 'bench' }, { k: 'lift', ex: 'bench' })); assert.ok(!sameFit({ k: 'lift', ex: 'bench' }, { k: 'lift', ex: 'squat' })); assert.ok(!sameFit({ k: 'cardio', type: 'treadmill' }, { k: 'cardio', type: 'bikein' })) });
test('아이 이름', () => { S.kids = [{ name: '' }]; assert.equal(kidName(S.kids[0], 0), '우리 아이'); S.kids.push({ name: '둘째' }); assert.equal(kidName(S.kids[0], 0), '아이 1'); assert.equal(kidName(S.kids[1], 1), '둘째') });

test('아이 번호가 이상하면 안전한 값으로', () => { for (const kid of [99, -1, 'x', null]) assert.ok(clean({ kids: [{}, {}], kid }).grow) });

test('예시 몸은 기록으로 남지 않는다', () => { const o = seedHist(clean({ me, demo: true })); assert.equal(o.me.kg, null); assert.equal(o.hist.length, 0); assert.equal(o.demo, false); assert.equal(clean({ me, demo: true, hist: [{ d: '2026-01-01', ...me }] }).demo, false) });
