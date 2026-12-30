// 평균·상위 25%·상위 10% 에 적히는 수치: 그 값을 그대로 넣으면 정말 그 등수가 나오는지, 순서와 크기가 말이 되는지
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/calc.js';
import { detail } from '../src/fit-detail.js';

const rankOf = (me, group) => i => {
  const b = { sex: me.sex, age: me.age, bw: me.kg, group };
  if (i.k === 'lift') return C.liftRank({ ...b, ex: i.ex, kg: i.kg, reps: i.reps, sets: i.sets, spare: C.SPARE.find(s => s[0] === i.spare)[2] });
  if (i.k === 'pushup') return C.pushupRank({ ...b, reps: i.reps });
  return C.cardioRank({ ...b, type: i.type, km: i.km, min: i.min, incline: i.inc || 0, watts: i.watts, effort: C.EFFORT.find(e => e[0] === i.effort)[2] });
};
const num = s => { let m = /(?:(\d+)시간 )?(\d+)분(?: (\d+)초)?/.exec(s); return m ? (m[1] || 0) * 60 + +m[2] + (m[3] || 0) / 60 : parseFloat(s) };
const rows = html => [...html.matchAll(/<li class="(\w*)"><b>(.*?) <small>(\d+)등<\/small><\/b><strong>(.*?)<\/strong>(.*?)<\/li>/g)].map(m => ({ cls: m[1], name: m[2], R: +m[3], v: m[4], more: m[5].replace(/<[^>]+>/g, ' ').trim() }));
const people = []; for (const sex of ['M', 'F']) for (const age of [20, 35, 52, 68]) for (const kg of sex === 'M' ? [60, 72, 105] : [48, 60, 85]) people.push({ sex, age, kg });

function check(i, me, group, key, up, min, max) {
  const rank = rankOf(me, group), r = rank(i), L = rows(detail(i, r, rank, me)), at = `${JSON.stringify(i)} ${JSON.stringify(me)} ${group}`;
  assert.equal(L.length, 4, at); assert.equal(L.filter(x => x.cls === 'mine').length, 1, at); assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(L)), at);
  const T = L.filter(x => x.cls !== 'mine'); assert.deepEqual(T.map(x => x.name), ['평균', '상위 25%', '상위 10%'], at);
  assert.deepEqual(L.map(x => x.R), L.map(x => x.R).sort((a, b) => b - a), '등수 순서 ' + at);
  let last = null;
  for (const t of T) {
    assert.equal(t.cls === 'done', r.rank <= t.R, at); if (t.v === '기준 밖') continue;
    const v = num(t.v), got = rank({ ...i, [key]: v }).rank; assert.ok(v >= min && v <= max, `${t.name} ${t.v} ${at}`);
    assert.ok(got <= t.R, `${t.name} ${t.v} 를 넣으면 ${got}등 ${at}`);
    if (last != null) assert.ok(up ? v >= last : v <= last, '순서 ' + JSON.stringify(T.map(x => x.v)) + at); last = v;
  }
  return L;
}
test('근력: 모든 기구, 남녀, 나이, 비교 집단', () => {
  for (const me of people) for (const group of ['general', 'athlete']) for (const ex in C.LIFTS) for (const [kg, reps, sets, spare] of [[10, 12, 3, '1'], [40, 10, 3, '5'], [90, 5, 1, '0'], [200, 8, 5, '3']]) check({ k: 'lift', ex, kg, reps, sets, spare }, me, group, 'kg', true, 1, 1500);
});
test('팔굽혀펴기', () => { for (const me of people) for (const g of ['general', 'athlete']) for (const reps of [1, 5, 12, 25, 40, 70]) check({ k: 'pushup', reps }, me, g, 'reps', true, 1, 300) });
test('유산소: 시간과 파워', () => {
  for (const me of people) for (const g of ['general', 'athlete']) for (const effort of ['1', '2', '4']) {
    for (const type of ['treadmill', 'run', 'walk']) for (const [km, min] of [[2, 14], [5, 32], [10, 48], [3, 40]]) check({ k: 'cardio', type, km, min, effort }, me, g, 'min', false, 1, 1000);
    for (const [km, min] of [[10, 25], [30, 75]]) check({ k: 'cardio', type: 'bikeout', km, min, effort }, me, g, 'min', false, 1, 1000);
    for (const w of [60, 140, 260]) check({ k: 'cardio', type: 'bikein', min: 30, watts: w, effort }, me, g, 'watts', true, 10, 1200);
  }
});
test('사진 속 기록: 평균과 상위 25%, 10% 의 무게가 모두 나온다', () => {
  const me = { sex: 'M', age: 35, kg: 72 }, i = { k: 'lift', ex: 'bench', kg: 60, reps: 10, sets: 3, spare: '1' }, r = rankOf(me, 'general')(i), L = check(i, me, 'general', 'kg', true, 1, 200);
  assert.ok(L.every(x => /^[\d.]+kg$/.test(x.v) && /한 번 최대 \d+kg/.test(x.more)), JSON.stringify(L));
  assert.match(L[0].more, new RegExp(`한 번 최대 ${Math.round(r.avg)}kg`)); // 위 표의 '비교 집단 중간'과 같은 값
});

// 막대 네 개와 다음 목표
const barsOf = html => [...html.matchAll(/<li class="b-(mine|std)( none)?"><strong>(.*?)<\/strong><i style="--h:([\d.]+)"><\/i><b>(.*?)<\/b><small>(\d+)등<\/small><\/li>/g)].map(m => ({ who: m[1], none: !!m[2], v: m[3].replace(/<[^>]+>/g, ''), h: +m[4], name: m[5], R: +m[6] }));
test('막대: 높이가 값에 비례하고 다음 목표가 맞는다', () => {
  const S = [[{ k: 'lift', ex: 'bench', kg: 60, reps: 10, sets: 3, spare: '1' }, 'kg'], [{ k: 'pushup', reps: 18 }, 'reps'], [{ k: 'cardio', type: 'run', km: 5, min: 29, effort: '2', inc: 0 }, 'min'], [{ k: 'cardio', type: 'bikein', min: 40, watts: 150, effort: '2', inc: 0 }, 'watts']];
  for (const me of people) for (const group of ['general', 'athlete']) for (const [i, key] of S) {
    const rank = rankOf(me, group), r = rank(i), html = detail(i, r, rank, me), B = barsOf(html), L = rows(html), at = `${JSON.stringify(i)} ${JSON.stringify(me)} ${group}`;
    assert.equal(B.length, 4, at); assert.deepEqual(B.map(b => b.v), L.map(x => x.v), at); assert.deepEqual(B.map(b => b.name), L.map(x => x.name), at);
    const ok = B.filter(b => !b.none), top = Math.max(...ok.map(b => num(b.v))); for (const b of ok) assert.ok(Math.abs(b.h - Math.max(.04, num(b.v) / top)) < .02, `${b.v} ${b.h} ${at}`);
    const n = /<p class="fd-n"><small>(.*?)<\/small><b>(.*?)<\/b>/.exec(html), T = L.filter(x => x.cls !== 'mine').sort((a, b) => b.R - a.R), goal = T.find(x => x.cls !== 'done');
    if (!goal) { assert.match(n[2], /벌써 상위 10% 안/, at); continue }
    if (goal.v === '기준 밖') continue;
    assert.ok(n[2].includes(goal.name), n[2] + at); const by = num(n[2]), v = key === 'min' ? i.min - by : i[key] + by; assert.ok(rank({ ...i, [key]: v }).rank <= goal.R, `${n[2]} 를 하면 ${rank({ ...i, [key]: v }).rank}등 ${at}`);
  }
});
