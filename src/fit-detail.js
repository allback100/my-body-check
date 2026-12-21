// 체력 기록 하나의 자세한 설명: 입력값, 중간값과의 차이, 몇 명보다 앞서는지, 다음 목표
import * as C from './calc.js';
import { n1 } from './state.js';

const GOALS = [[50, '평균 (100명 중 50등)'], [25, '상위 25% (25등)'], [10, '상위 10% (10등)']];
const LEVEL = pct => pct < 10 ? '아주 낮은 편' : pct < 30 ? '낮은 편' : pct <= 70 ? '보통' : pct <= 90 ? '높은 편' : '아주 높은 편';
// 분(소수)을 '12분 30초' 처럼
export function fmtMin(m) {
  const t = Math.round(m * 60), h = t / 3600 | 0, mm = (t % 3600) / 60 | 0, s = t % 60;
  return h ? `${h}시간 ${mm}분` : s ? `${mm}분 ${s}초` : `${mm}분`;
}
const pace = (min, km) => { const p = min / km, m = p | 0, s = Math.round((p - m) * 60); return s === 60 ? `${m + 1}분 00초` : `${m}분 ${String(s).padStart(2, '0')}초`; };
// 값을 바꿔 가며 목표 등수에 처음 들어오는 값을 찾는다. up=true: 클수록 좋음
function solve(rank, make, lo, hi, up, R) {
  const ok = v => rank(make(v)).rank <= R;
  if (up ? !ok(hi) : !ok(lo)) return null;
  if (up ? ok(lo) : ok(hi)) return up ? lo : hi;
  for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (ok(mid) === up) hi = mid; else lo = mid }
  return up ? hi : lo;
}
const goalList = (cur, rows) => `<ul class="fd-g">${rows.map(([name, text, done]) => `<li class="${done ? 'done' : ''}"><b>${name}</b><span>${done ? '이미 넘었어요' : text}</span></li>`).join('')}</ul>`;
const dl = a => `<dl class="fd-s">${a.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

// i: 기록, r: calc 결과, rank: 값을 바꿔 다시 계산하는 함수, me: 내 정보
export function detail(i, r, rank, me) {
  const ahead = r.rank - 1, behind = 100 - r.rank;
  let stats, diff, goals;
  if (i.k === 'lift') {
    const sp = C.SPARE.find(s => s[0] === i.spare)?.[1] ?? '', d = r.rm - r.avg;
    stats = dl([['든 무게', `${n1(i.kg)}kg × ${i.reps}회 × ${i.sets}세트`], ['마지막 세트 후', sp], ['1회 최대 (추정)', `${Math.round(r.rm)}kg`], ['내 체중 대비', `${n1(r.rm / me.kg, 2)}배`], ['비교 집단 중간', `${Math.round(r.avg)}kg`], ['중간과의 차이', `${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d))}kg (${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d) / r.avg * 100)}%)`]]);
    diff = `한 번에 최대 약 <b>${Math.round(r.rm)}kg</b>를 들 수 있는 힘이에요.`;
    goals = GOALS.map(([R, name]) => { const kg = solve(rank, v => ({ ...i, kg: v }), 1, 1500, true, R); return [name, kg == null ? '기준 범위를 넘어요' : `같은 ${i.reps}회 ${i.sets}세트로 <b>${n1(Math.ceil(kg * 2) / 2)}kg</b> (지금보다 +${n1(Math.max(.5, Math.ceil(kg * 2) / 2 - i.kg))}kg)`, r.rank <= R] });
  } else if (i.k === 'pushup') {
    const d = i.reps - r.avg;
    stats = dl([['쉬지 않고', `${i.reps}회`], ['비교 집단 중간', `${Math.round(r.avg)}회`], ['중간과의 차이', `${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d))}회`]]);
    diff = '쉬지 않고 한 번에 할 수 있는 최대 횟수예요.';
    goals = GOALS.map(([R, name]) => { const v = solve(rank, x => ({ ...i, reps: Math.round(x) }), 0, 300, true, R); const n = v == null ? null : Math.ceil(v - 1e-6); return [name, n == null ? '기준 범위를 넘어요' : `<b>${n}회</b> (지금보다 +${Math.max(1, n - i.reps)}회)`, r.rank <= R] });
  } else {
    const name = C.CARDIO[i.type], d = r.vo2 - r.avg, bike = i.type.startsWith('bike'), useW = bike && i.watts;
    const rows = [['종류', name]];
    if (i.km) rows.push(['거리', `${n1(i.km, 2)}km`]);
    rows.push(['걸린 시간', fmtMin(i.min)]);
    if (i.km && !bike) rows.push(['1km 평균', pace(i.min, i.km)]);
    if (i.km) rows.push(['평균 속도', `시속 ${n1(r.kmh)}km`]);
    if (i.inc) rows.push(['경사', `${n1(i.inc)}%`]);
    if (i.watts) rows.push(['평균 파워', `${i.watts}W`]);
    rows.push(['심폐 점수', n1(r.vo2)], ['비교 집단 중간', n1(r.avg)], ['중간과의 차이', `${d >= 0 ? '+' : '−'}${n1(Math.abs(d))}`]);
    stats = dl(rows);
    diff = '심폐 점수는 1분 동안 몸무게 1kg당 쓸 수 있는 산소의 양(ml)이에요. 높을수록 오래, 빨리 달릴 수 있어요.';
    goals = GOALS.map(([R, nm]) => {
      if (useW || !i.km) { const w = solve(rank, v => ({ ...i, watts: v }), 10, 1200, true, R); return [nm, w == null ? '기준 범위를 넘어요' : `같은 ${fmtMin(i.min)} 동안 평균 <b>${Math.ceil(w)}W</b>`, r.rank <= R] }
      const t = solve(rank, v => ({ ...i, min: v }), 1, 1000, false, R); return [nm, t == null ? '기준 범위를 넘어요' : `같은 ${n1(i.km, 2)}km를 <b>${fmtMin(t)}</b> 안에 (지금보다 ${fmtMin(Math.max(0, i.min - t))} 빠르게)`, r.rank <= R];
    });
  }
  const basis = r.real ? '이 기록은 실제로 측정한 자료와 비교한 값이에요.' : '이 기록은 비슷한 운동에서 환산한 추정 기준이라 오차가 있을 수 있어요.';
  return `<div class="fd"><p class="fd-v"><b>${r.rank}등</b>, 100명 중 ${ahead}명이 나보다 앞서고 ${behind}명이 뒤예요. <span class="gv ${r.rank <= 25 ? 'ok' : r.rank <= 75 ? 'mid' : 'far'}">${LEVEL(r.pct)}</span></p>
  ${stats}<p class="sub">${diff}</p><h4>다음 목표</h4>${goalList(r.rank, goals)}<p class="sub">${basis}</p></div>`;
}
