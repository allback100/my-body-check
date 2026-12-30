// 운동 달력: 체력 화면 맨 위의 '이번 주'와, 누르면 열리는 한 달 달력
import * as C from './calc.js';
import { $, n1, S, today, addDays, josa } from './state.js';
import { ico, GO } from './img.js';
import { sheet } from './ui.js';

export const WEEK_GOAL = 3; // 일주일에 운동할 날 수
// 기록 옆에 붙는 그림, 이름, 짧은 설명
export const PIC = i => i.k === 'pushup' ? 'pushup' : i.k === 'lift' ? { push: 'pushdown', legpress45: 'lp45' }[i.ex] || i.ex : { treadmill: 'tread', bikein: 'spin', bikeout: 'bike' }[i.type] || i.type;
export const nameOf = i => i.k === 'lift' ? C.LIFTS[i.ex].name : i.k === 'pushup' ? '팔굽혀펴기' : C.CARDIO[i.type];
export const brief = i => i.k === 'lift' ? `${n1(i.kg)}kg ${i.reps}회 ${i.sets}세트` : i.k === 'pushup' ? `쉬지 않고 ${i.reps}회` : [i.km && `${n1(i.km, 2)}km`, `${n1(i.min)}분`, i.inc && `경사 ${n1(i.inc)}%`, i.watts && `${i.watts}W`].filter(Boolean).join(', ');
export const catOf = i => i.k === 'cardio' ? 'cardio' : i.k === 'pushup' || C.LIFTS[i.ex].g === 'up' ? 'upper' : 'lower';
const CAT = { upper: '상체', lower: '하체', cardio: '심폐' };

// 날짜마다 한 운동. 날짜가 없는 아주 예전 기록은 달력에 넣지 않는다
export function dayMap(fit) { const M = new Map(); for (const i of [...fit.log, ...fit.items]) if (i.d) M.set(i.d, [...(M.get(i.d) || []), i]); return M }
const dow = d => new Date(d + 'T00:00:00Z').getUTCDay();
export const monday = d => addDays(d, -((dow(d) + 6) % 7));
const week = (M, from) => [...Array(7)].map((_, k) => { const d = addDays(from, k); return { d, L: M.get(d) || [] } }), done = W => W.filter(x => x.L.length).length;
// 한 주에 며칠 했는지, 최근 네 주, 가장 오래 쉰 부위(이레 넘게 쉰 것만)
export function weekInfo(fit, now) {
  const M = dayMap(fit), from = monday(now), days = week(M, from), past = [3, 2, 1, 0].map(k => { const f = addDays(from, -7 * k); return { from: f, n: done(week(M, f)) } });
  const last = {}; for (const [d, L] of M) for (const i of L) { const c = catOf(i); if (!last[c] || last[c] < d) last[c] = d }
  const rest = Object.entries(last).map(([c, d]) => [c, Math.round((Date.parse(now) - Date.parse(d)) / 864e5)]).sort((a, b) => b[1] - a[1])[0];
  return { M, days, past, n: done(days), rest: rest && rest[1] >= 7 ? { cat: CAT[rest[0]], days: rest[1] } : null };
}
const md = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
const stamp = L => `${ico(PIC(L.at(-1)))}${L.length > 1 ? `<i class="more">+${L.length - 1}</i>` : ''}`;
export function weekCard() {
  const now = today(), { days, past, n, rest } = weekInfo(S.fit, now), left = WEEK_GOAL - n;
  const cell = ({ d, L }, k) => `<span class="${d === now ? 'now' : d > now ? 'nxt' : ''}"><small>${'월화수목금토일'[k]}</small>${L.length ? stamp(L) : '<u></u>'}<b>${+d.slice(8)}</b></span>`;
  const bar = (w, k) => `<div class="${k === 3 ? 'now' : w.n >= WEEK_GOAL ? 'full' : ''}"><small>${k === 3 ? '이번 주' : md(w.from) + '~'}</small><span>${[...Array(7)].map((_, q) => `<i${q < w.n ? ' class="on"' : ''}></i>`).join('')}</span><b>${w.n}일</b></div>`;
  return `<div class="card wk"><div class="wk-h"><h2>${n ? `이번 주 ${n}일 운동했어요` : '이번 주 운동을 시작해 볼까요?'}</h2><span class="pill">${left > 0 ? ['', '하루', '이틀', '사흘'][left] + ' 더!' : '목표 달성!'}</span></div><p class="sub">목표는 일주일에 ${WEEK_GOAL}일이에요.</p>
  <button type="button" class="wk-b" id="calGo" aria-label="한 달 달력 보기. 이번 주 ${n}일 운동했어요"><span class="wk7">${days.map(cell).join('')}</span><span class="wk-g">한 달 달력 보기${GO}</span></button>
  <h3>최근 4주</h3><div class="wk4">${past.map(bar).join('')}</div>${rest ? `<p class="note wk-r"><small>요즘 덜 한 운동</small><b>${josa(rest.cat, '을', '를')} ${rest.days}일째 쉬었어요</b></p>` : ''}</div>`;
}

/* 한 달 달력. cur: 보고 있는 달(YYYY-MM), sel: 고른 날 */
let cur = '', sel = '';
const shift = (m, n) => { const t = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + n; return `${t / 12 | 0}-${String(t % 12 + 1).padStart(2, '0')}` };
const lastDay = m => +addDays(shift(m, 1) + '-01', -1).slice(8);
const inMonth = (M, m) => [...M].filter(([d]) => d.startsWith(m)).sort((a, b) => a[0] < b[0] ? -1 : 1);
export function openCal() { cur = today().slice(0, 7); sel = ''; sheet('운동 달력', '<div id="calB" class="cal"></div>'); draw() }
function draw(focus) {
  const now = today(), M = dayMap(S.fit), L = inMonth(M, cur), prev = inMonth(M, shift(cur, -1)), first = [...M.keys()].sort()[0]?.slice(0, 7) || cur, top = now.slice(0, 7);
  if (!M.has(sel) || !sel.startsWith(cur)) sel = L.at(-1)?.[0] || '';
  const all = L.flatMap(x => x[1]), n = c => all.filter(i => catOf(i) === c).length, diff = L.length - prev.length, [y, m] = cur.split('-').map(Number);
  const nav = (id, t, off) => `<button type="button" class="gh-n" id="${id}" aria-label="${t}"${off ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  const cells = [...Array(dow(cur + '-01')).fill('<span></span>'), ...[...Array(lastDay(cur))].map((_, k) => { const d = `${cur}-${String(k + 1).padStart(2, '0')}`, x = M.get(d), c = d === now ? ' now' : ''; return x ? `<button type="button" class="d${c}" data-d="${d}" aria-pressed="${d === sel}" aria-label="${md(d)}, ${nameOf(x.at(-1))}${x.length > 1 ? ` 외 ${x.length - 1}개` : ''}"><small>${k + 1}</small>${stamp(x)}</button>` : `<span class="d${c}${d > now ? ' nxt' : ''}"><small>${k + 1}</small><u></u></span>` })];
  $('#calB').innerHTML = `<div class="gh-top">${nav('calP', '앞 달 보기', cur <= first)}<div><h3 id="calT" role="status">${y}년 ${m}월</h3><p class="sub">${L.length ? `${L.length}일 운동했어요${prev.length ? `, 지난달보다 ${diff ? `${Math.abs(diff)}일 ${diff > 0 ? '많아요' : '적어요'}` : '같아요'}`.replace('지난달보다 같아요', '지난달과 같아요') : ''}` : '이 달에는 기록이 없어요'}</p></div>${nav('calN', '다음 달 보기', cur >= top)}</div>
  <div class="cal7 cal-w" aria-hidden="true">${[...'일월화수목금토'].map(x => `<span>${x}</span>`).join('')}</div><div class="cal7">${cells.join('')}</div>
  <dl class="tri">${Object.entries(CAT).map(([k, t]) => `<div><dt>${t}</dt><dd>${n(k)}번</dd></div>`).join('')}</dl>
  ${sel ? `<h3 class="cal-d">${md(sel)}${sel === now ? ', 오늘' : ''}</h3><ul class="coach">${M.get(sel).map(i => `<li><div>${ico(PIC(i))}<span><b>${nameOf(i)}</b><small>${brief(i)}</small></span></div></li>`).join('')}</ul>` : ''}`;
  $('#calP').onclick = () => { cur = shift(cur, -1); draw('#calP') }; $('#calN').onclick = () => { cur = shift(cur, 1); draw('#calN') };
  for (const b of document.querySelectorAll('#calB [data-d]')) b.onclick = () => { sel = b.dataset.d; draw(`[data-d="${sel}"]`) };
  if (focus) ($(focus + ':not(:disabled)') || $('#calP:not(:disabled)') || $('#calN:not(:disabled)'))?.focus({ preventScroll: true });
}
