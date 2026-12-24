// 1.12.0: 아이 성장 (기록 잇기, 자란 양, 살펴볼 점, 날짜, 사람 그림)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/calc.js';
import { clean } from '../src/state.js';
import { figure } from '../src/figure.js';
import { ageText } from '../src/grow-chart.js';

const near = (a, b, e, t = '') => assert.ok(Math.abs(a - b) <= e, `${t} ${a} ≈ ${b}`);
// 나이마다 정한 등수(z)에 딱 맞는 키로 기록을 만든다
const at = (sex, L) => ({ sex, items: L.map(([m, z]) => ({ m, cm: C.lmsX(C.lmsAt('height', sex, m), z), kg: 20 })) });

test('기록 잇기: 기록 사이는 등수가 고르게 바뀌고, 앞뒤로는 그 등수가 이어진다', () => {
  const G = at('M', [[60, 1], [84, -1]]), T = C.track(G, 'height');
  near(C.zAt(T, 60), 1, 1e-6); near(C.zAt(T, 72), 0, 1e-6); near(C.zAt(T, 84), -1, 1e-6); near(C.zAt(T, 20), 1, 1e-6); near(C.zAt(T, 200), -1, 1e-6);
  near(C.sizeAt(G, 'height', 72), C.lmsAt('height', 'M', 72)[1], 1e-6); assert.equal(C.sizeAt({ sex: 'M', items: [] }, 'height', 72), null);
});
test('기록 잇기: 키나 몸무게가 빠진 기록은 그 항목에서만 뺀다', () => {
  const G = { sex: 'F', items: [{ m: 10, cm: 72, kg: null }, { m: 30, cm: null, kg: 13 }, { m: 40, cm: 97, kg: 15 }] };
  assert.deepEqual(C.track(G, 'height').map(p => p.i), [0, 2]); assert.deepEqual(C.track(G, 'weight').map(p => p.i), [1, 2]); assert.deepEqual(C.track(G, 'bmi').map(p => p.i), [2]);
});
test('등수는 성장 결과와 똑같다', () => {
  for (const [m, cm, kg] of [[3, 60, 6], [24, 86, 12], [90, 126, 26], [227, 172, 66]]) { const g = C.growth({ sex: 'M', months: m, cm, kg }), G = { sex: 'M', items: [{ m, cm, kg }] }; for (const k of ['height', 'weight', 'bmi']) assert.equal(C.track(G, k)[0]?.rank ?? null, g[k]?.rank ?? null, `${m}개월 ${k}`) }
});
test('자란 양: 또래 중간인 아이는 또래와 같고, 세 달 안의 기록은 묶는다', () => {
  const G = at('F', [[48, 0], [60, 0], [70, 0], [71, 0], [72, 0]]), L = C.gains(G, 'height');
  assert.deepEqual(L.map(g => [g.from.m, g.to.m]), [[48, 60], [60, 72]]); for (const g of L) { near(g.v, g.avg, 1e-6); near(g.year, g.v, 1e-6); assert.ok(g.v > 4 && g.v < 8) }
  assert.deepEqual(C.gains(at('F', [[48, 0]]), 'height'), []); assert.deepEqual(C.gains(at('F', [[48, 0], [49, 0]]), 'height'), []);
});
test('다른 아이의 같은 나이 값: 기록한 나이 범위 안에서만', () => {
  const K = at('M', [[24, 0], [60, 0]]); near(C.sameAge(K, 'height', 40), C.lmsAt('height', 'M', 40)[1], 1e-6); assert.ok(C.sameAge(K, 'height', 62)); assert.equal(C.sameAge(K, 'height', 63), null); assert.equal(C.sameAge(K, 'height', 21), null); assert.equal(C.sameAge({ sex: 'M', items: [] }, 'height', 40), null);
});
test('살펴볼 점: 한 해에 4cm 보다 적게 자랄 때만', () => {
  const G = (a, b, x, y, sex = 'M') => ({ sex, items: [{ m: a, cm: x }, { m: b, cm: y }] }), slow = (g, m) => C.watch(g, m).filter(w => w.k === 'slow');
  near(slow(G(84, 96, 120, 123.5), 96)[0].year, 3.5, 1e-9); assert.equal(slow(G(84, 96, 120, 124.1), 96).length, 0);
  assert.equal(slow(G(84, 89, 120, 120.5), 89).length, 0, '6개월이 안 되면 판단하지 않는다'); assert.equal(slow(G(84, 90, 120, 121.9), 90).length, 1);
  assert.equal(slow(G(30, 42, 92, 95), 42).length, 0, '만 3세 전부터 잰 기간'); assert.equal(slow(G(120, 133, 140, 142), 133).length, 0, '사춘기 나이'); assert.equal(slow(G(112, 122, 135, 137, 'F'), 122).length, 0); assert.equal(slow(G(108, 120, 135, 137, 'F'), 120).length, 1);
  // 1년에 가장 가까운 기록과 견준다
  const L = { sex: 'M', items: [{ m: 60, cm: 108 }, { m: 84, cm: 120 }, { m: 89, cm: 121.6 }, { m: 96, cm: 123 }] }; assert.equal(slow(L, 96)[0].gap, 12);
});
test('살펴볼 점: 등수가 세 번 이어서 뒤로 갈 때만, 지난 기록을 볼 때는 그때까지만', () => {
  const drop = (L, m) => C.watch(at('F', L), m).filter(w => w.k === 'drop');
  assert.equal(drop([[60, .5], [72, 0], [84, -.5]], 84).length, 1); assert.equal(drop([[60, .5], [72, 0], [84, -.5]], 72).length, 0);
  assert.equal(drop([[60, .5], [72, .3], [84, 0]], 84).length, 0, '조금 내려간 것은 보통'); assert.equal(drop([[60, .5], [72, -.6], [84, -.5]], 84).length, 0, '다시 올라온 경우'); assert.equal(drop([[12, .5], [24, 0], [36, -.5]], 36).length, 0, '두 돌 전');
  assert.equal(drop([[60, .5], [64, 0], [68, -.5]], 68).length, 0, '한 해가 안 되는 기간'); assert.deepEqual(C.watch({ sex: 'M', items: [] }, 10), []);
});
test('날짜: 생일과 몇 개월이 되는 날', () => {
  assert.equal(C.dayAt('2019-03-20', 81), '2025-12-20'); assert.equal(C.dayAt('2020-01-31', 1), '2020-03-01'); assert.equal(C.dayAt('2020-02-29', 12), '2021-03-01'); assert.equal(C.dayAt('2020-02-29', 48), '2024-02-29');
  for (const b of ['2019-03-20', '2020-01-31', '2020-02-29', '2018-12-31']) for (let m = 0; m < 228; m++) assert.equal(C.monthsBetween(b, C.dayAt(b, m)), m, `${b} ${m}`);
  assert.deepEqual(C.birthday('2019-03-20', '2026-12-23'), { age: 8, d: '2027-03-20' }); assert.deepEqual(C.birthday('2019-03-20', '2027-03-20'), { age: 9, d: '2028-03-20' }); assert.deepEqual(C.birthday('2019-03-20', '2019-03-20'), { age: 1, d: '2020-03-20' });
});
test('생년월일을 바꾸면 잰 날이 있는 기록만 나이를 다시 계산한다', () => {
  const L = [{ m: 12, cm: 75 }, { m: 81, cm: 120, d: '2025-12-25' }]; assert.equal(C.rebirth(L, '2020-03-20'), ''); assert.deepEqual(L.map(x => x.m), [12, 69]);
  assert.equal(C.rebirth(L, '2026-01-01'), '2025-12-25'); assert.deepEqual(L.map(x => x.m), [12, 69], '맞지 않으면 바꾸지 않는다'); assert.equal(C.rebirth(L, ''), ''); assert.deepEqual(L.map(x => x.m), [12, 69]);
});
test('저장: 잰 날은 지키고 이상한 날짜는 버린다. 예전 기록도 그대로 읽는다', () => {
  const o = clean({ kids: [{ birth: '2019-03-20', by: 'months', items: [{ m: 5, cm: 120, kg: 23, d: '2025-12-25' }, { m: 40, cm: 100, d: '<b>' }, { m: 50, cm: 105 }, { m: 60, cm: 110, d: '2010-01-01' }] }] }), L = o.grow.items;
  assert.deepEqual(L.map(x => x.m), [40, 50, 60, 81]); assert.deepEqual(L.map(x => x.d), [undefined, undefined, '2010-01-01', '2025-12-25']); assert.equal(o.grow.by, 'months'); assert.equal(clean({}).grow.by, 'date'); assert.equal(clean({ kids: [{ by: 'months' }] }).grow.by, 'date');
  assert.deepEqual(clean(JSON.parse(JSON.stringify(o))), o);
});
test('사람 그림: 어느 나이·성별이나 숫자가 온전하고 발에서 정수리까지가 키와 같다', () => {
  // 정수리 위와 신발 아래의 빈칸은 그림마다 조금씩 달라서 그림(src/img)에서 잰 값을 figure.js 가 들고 있다
  const used = new Set();
  for (const sex of ['M', 'F']) for (const soft of [false, true]) for (let m = 0; m <= 227; m += 7) {
    const cm = C.lmsAt('height', sex, m)[1], s = figure({ cm, m, sex, soft }); assert.ok(!/NaN|undefined|Infinity/.test(s), `${sex} ${m}`);
    const [, n, x, y, w, h] = s.match(/^<image href="img:([a-z0-9]+)\.webp" x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)"/); used.add(n);
    assert.equal(n.slice(0, 2), 'k' + sex.toLowerCase()); near(-2 * x, +w, .02, '가운데'); const over = -y - cm, under = +y + +h; assert.ok(over > h * .05 && over < h * .08 && under > h * .009 && under < h * .018, `정수리와 발바닥 자리 ${sex} ${m}`); assert.equal(s.includes('#soft'), soft);
  }
  assert.equal(used.size, 16); for (const who of ['mom', 'dad']) assert.ok(figure({ cm: 170, m: 420, sex: 'M', who }).includes(`img:${who}.webp`));
});
test('나이 글', () => { assert.equal(ageText(0), '0개월'); assert.equal(ageText(23.9), '23개월'); assert.equal(ageText(24), '만 2세'); assert.equal(ageText(93), '만 7세 9개월'); assert.equal(ageText(227), '만 18세 11개월') });
