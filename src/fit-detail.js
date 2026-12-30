// 체력 기록 하나의 자세한 설명: 입력값, 중간값과의 차이, 몇 명보다 앞서는지, 평균·상위 25%·상위 10% 의 수치
import * as C from './calc.js';
import { n1 } from './state.js';

const GOALS = [[50, '평균', '50등'], [25, '상위 25%', '25등'], [10, '상위 10%', '10등']];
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
/* 등수마다 필요한 기록. rows: [등수, 이름, 몇 등, 수치, 덧붙임, 나와의 차이, 넘었는지]. 내 기록도 등수 자리에 끼워 넣어 견준다 */
const goalList = (rows, me) => { const L = rows.slice(0, -1), mine = rows.at(-1), at = L.findIndex(x => x[0] < me); L.splice(at < 0 ? L.length : at, 0, mine);
  return `<ul class="fd-g">${L.map(([, name, rank, v, more, gap, done]) => `<li class="${done == null ? 'mine' : done ? 'done' : ''}"><b>${name} <small>${rank}</small></b><strong>${v}</strong>${more || gap ? `<span>${more ? `<i>${more}</i>` : ''}${gap ? `<em>${gap}</em>` : ''}</span>` : ''}</li>`).join('')}</ul>` };
// 넘었으면 얼마나 앞서는지, 아니면 얼마나 더 해야 하는지
const gapText = (done, d, zero, ahead, need) => done ? d > zero ? `내가 ${ahead}` : '넘었어요' : need;
const dl = a => `<dl class="fd-s">${a.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

// i: 기록, r: calc 결과, rank: 값을 바꿔 다시 계산하는 함수, me: 내 정보
export function detail(i, r, rank, me) {
  const ahead = r.rank - 1, behind = 100 - r.rank;
  let stats, diff, goals, how;
  if (i.k === 'lift') {
    const sp = C.SPARE.find(s => s[0] === i.spare)?.[1] ?? '', d = r.rm - r.avg;
    stats = dl([['든 무게', `${n1(i.kg)}kg × ${i.reps}회 × ${i.sets}세트`], ['남은 힘', sp], ['1회 최대 (추정)', `${Math.round(r.rm)}kg`], ['내 체중 대비', `${n1(r.rm / me.kg, 2)}배`], ['비교 집단 중간', `${Math.round(r.avg)}kg`], ['중간과의 차이', `${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d))}kg (${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d) / r.avg * 100)}%)`]]);
    diff = `한 번에 최대 약 <b>${Math.round(r.rm)}kg</b>를 들 수 있는 힘이에요.`;
    how = `나처럼 ${i.reps}회 ${i.sets}세트를 할 때의 무게예요.`;
    goals = GOALS.map(([R, ...nm]) => { const kg = solve(rank, v => ({ ...i, kg: v }), 1, 1500, true, R), done = r.rank <= R; if (kg == null) return [R, ...nm, '기준 밖', '', '', false];
      const need = done ? Math.min(i.kg, Math.ceil(kg * 2) / 2) : Math.max(i.kg + .5, Math.ceil(kg * 2) / 2); return [R, ...nm, `${n1(need)}kg`, `한 번 최대 ${Math.round(rank({ ...i, kg }).rm)}kg`, gapText(done, i.kg - need, .04, `${n1(i.kg - need)}kg 더 들어요`, `${n1(need - i.kg)}kg 더 들면 돼요`), done] });
    goals.push([r.rank, '나', `${r.rank}등`, `${n1(i.kg)}kg`, `한 번 최대 ${Math.round(r.rm)}kg`, '']);
  } else if (i.k === 'pushup') {
    const d = i.reps - r.avg;
    stats = dl([['쉬지 않고', `${i.reps}회`], ['비교 집단 중간', `${Math.round(r.avg)}회`], ['중간과의 차이', `${d >= 0 ? '+' : '−'}${Math.round(Math.abs(d))}회`]]);
    diff = '쉬지 않고 한 번에 할 수 있는 최대 횟수예요.';
    how = '쉬지 않고 한 번에 하는 횟수예요.';
    goals = GOALS.map(([R, ...nm]) => { const v = solve(rank, x => ({ ...i, reps: Math.round(x) }), 0, 300, true, R), done = r.rank <= R; if (v == null) return [R, ...nm, '기준 밖', '', '', false];
      const n = Math.max(1, Math.round(v)), need = done ? Math.min(i.reps, n) : Math.max(i.reps + 1, n); return [R, ...nm, `${need}회`, '', gapText(done, i.reps - need, 0, `${i.reps - need}회 더 해요`, `${need - i.reps}회 더 하면 돼요`), done] });
    goals.push([r.rank, '나', `${r.rank}등`, `${i.reps}회`, '', '']);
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
    const watt = useW || !i.km, score = x => `심폐 점수 ${n1(rank(x).vo2)}`;
    how = watt ? `나처럼 ${fmtMin(i.min)} 동안 탈 때의 평균 파워예요.` : `나처럼 ${n1(i.km, 2)}km를 갈 때 걸리는 시간이에요.`;
    goals = GOALS.map(([R, ...nm]) => {
      const done = r.rank <= R, x = watt ? solve(rank, v => ({ ...i, watts: v }), 10, 1200, true, R) : solve(rank, v => ({ ...i, min: v }), 1, 1000, false, R); if (x == null) return [R, ...nm, '기준 밖', '', '', false];
      if (watt) { const w = Math.ceil(x), need = i.watts ? done ? Math.min(i.watts, w) : Math.max(+i.watts + 1, w) : w; return [R, ...nm, `${need}W`, score({ ...i, watts: x }), i.watts ? gapText(done, i.watts - need, 0, `${i.watts - need}W 더 세요`, `${need - i.watts}W 더 세게`) : done ? '넘었어요' : '', done] }
      const t = done ? Math.max(i.min, Math.floor(x * 60) / 60) : Math.min(i.min - 1 / 60, Math.floor(x * 60) / 60), d = Math.abs(t - i.min); return [R, ...nm, fmtMin(t), score({ ...i, min: x }), gapText(done, d, .008, `${fmtMin(d)} 더 빨라요`, `${fmtMin(d)} 더 빠르게`), done];
    });
    goals.push([r.rank, '나', `${r.rank}등`, watt ? i.watts ? `${i.watts}W` : fmtMin(i.min) : fmtMin(i.min), `심폐 점수 ${n1(r.vo2)}`, '']);
  }
  const basis = r.real ? '이 기록은 실제로 측정한 자료와 비교한 값이에요.' : '이 기록은 비슷한 운동에서 환산한 추정 기준이라 오차가 있을 수 있어요.';
  return `<div class="fd"><p class="fd-v"><b>${r.rank}등</b>, 100명 중 ${ahead}명이 나보다 앞서고 ${behind}명이 뒤예요. <span class="gv ${r.rank <= 25 ? 'ok' : r.rank <= 75 ? 'mid' : 'far'}">${LEVEL(r.pct)}</span></p>
  ${stats}<p class="sub">${diff}</p><h4>평균과 상위 기록</h4><p class="sub">${how}</p>${goalList(goals, r.rank)}<p class="sub">${basis}</p></div>`;
}
