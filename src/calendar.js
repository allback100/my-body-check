// 운동 달력: 체력 화면 맨 위의 '이번 주'와, 누르면 열리는 창(한 달 달력, 지난 이력)
import * as C from './calc.js';
import { $, n1, S, today, addDays, josa, choice, onChoice, sameFit } from './state.js';
import { ico, GO } from './img.js';
import { sheet } from './ui.js';
import { openMonth, drawYear, resetYear } from './view-recap.js';

export const WEEK_GOAL = 3; // 일주일에 운동할 날 수
// 기록 옆에 붙는 그림, 이름, 짧은 설명
export const PIC = i => i.k === 'pushup' ? 'pushup' : i.k === 'lift' ? { push: 'pushdown', legpress45: 'lp45' }[i.ex] || i.ex : { treadmill: 'tread', bikein: 'spin', bikeout: 'bike' }[i.type] || i.type;
export const nameOf = i => i.k === 'lift' ? C.LIFTS[i.ex].name : i.k === 'pushup' ? '팔굽혀펴기' : C.CARDIO[i.type];
export const brief = i => i.k === 'lift' ? `${n1(i.kg)}kg ${i.reps}회 ${i.sets}세트` : i.k === 'pushup' ? `쉬지 않고 ${i.reps}회` : [i.km && `${n1(i.km, 2)}km`, `${n1(i.min)}분`, i.inc && `경사 ${n1(i.inc)}%`, i.watts && `${i.watts}W`].filter(Boolean).join(', ');
export const catOf = i => i.k === 'cardio' ? 'cardio' : i.k === 'pushup' || C.LIFTS[i.ex].g === 'up' ? 'upper' : 'lower';
const CAT = { upper: '상체', lower: '하체', cardio: '심폐' };

// 날짜마다 한 운동. 날짜가 없는 아주 예전 기록은 달력에 넣지 않는다
export function dayMap(fit) { const M = new Map(); for (const i of [...fit.log, ...fit.items]) if (i.d) { if (!M.has(i.d)) M.set(i.d, []); M.get(i.d).push(i) } return M }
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
// 그날 한 부위의 색. 둘 넘게 했으면 비스듬히 나눠 칠한다
const cats = L => Object.keys(CAT).filter(c => L.some(i => catOf(i) === c));
const paint = L => { const k = cats(L), n = k.length; return n > 1 ? `linear-gradient(135deg,${k.map((c, i) => `var(--c-${c}) ${Math.round(i / n * 100)}% ${Math.round((i + 1) / n * 100)}%`).join(',')})` : `var(--c-${k[0]})` };
/* 한 달 동안 어느 부위가 많고 모자랐는지. n: { upper, lower, cardio } 횟수. 세 번은 해야 말해 준다 */
export function balance(n) {
  const v = Object.values(n), hi = Math.max(...v), lo = Math.min(...v), of = x => Object.keys(CAT).filter(k => n[k] === x).map(k => CAT[k]).join('·');
  return v.reduce((a, b) => a + b) < 3 ? null : hi - lo < 2 ? { even: true } : { most: of(hi), least: of(lo) };
}
const stamp = L => `${ico(PIC(L.at(-1)))}${L.length > 1 ? `<i class="more">+${L.length - 1}</i>` : ''}`;
export function weekCard() {
  const now = today(), { days, past, n, rest } = weekInfo(S.fit, now), left = WEEK_GOAL - n, can = days.filter(x => x.d > now || (x.d === now && !x.L.length)).length; // can: 이번 주에 더 운동할 수 있는 날
  const cell = ({ d, L }, k) => `<span class="${d === now ? 'now' : d > now ? 'nxt' : ''}"><small>${'월화수목금토일'[k]}</small>${L.length ? stamp(L) : '<u></u>'}<b>${+d.slice(8)}</b></span>`;
  const bar = (w, k) => `<div class="${k === 3 ? 'now' : w.n >= WEEK_GOAL ? 'full' : ''}"><small>${k === 3 ? '이번 주' : md(w.from) + '~'}</small><span>${[...Array(7)].map((_, q) => `<i${q < w.n ? ' class="on"' : ''}></i>`).join('')}</span><b>${w.n}일</b></div>`;
  return `<div class="card wk"><div class="wk-h"><h2>${n ? `이번 주 ${n}일 운동했어요` : '이번 주 운동을 시작해 볼까요?'}</h2><span class="pill">${left > can ? `${n}/${WEEK_GOAL}일` : left > 0 ? ['', '하루', '이틀', '사흘'][left] + ' 더!' : '목표 달성!'}</span></div><p class="sub">목표는 일주일에 ${WEEK_GOAL}일이에요.</p>
  <button type="button" class="wk-b" id="calGo" aria-label="운동 달력 보기. 이번 주 ${n}일 운동했어요"><span class="wk7">${days.map(cell).join('')}</span><span class="wk-g">운동 달력 보기${GO}</span></button>
  <h3>최근 4주</h3><div class="wk4">${past.map(bar).join('')}</div>${rest ? `<p class="note wk-r"><small>요즘 덜 한 운동</small><b>${josa(rest.cat, '을', '를')} ${rest.days}일째 쉬었어요</b></p>` : ''}</div>`;
}

/* 한 달 달력. cur: 보고 있는 달(YYYY-MM), sel: 고른 날 */
let cur = '', sel = '';
const shift = (m, n) => { const t = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + n; return `${t / 12 | 0}-${String(t % 12 + 1).padStart(2, '0')}` };
const lastDay = m => +addDays(shift(m, 1) + '-01', -1).slice(8);
const inMonth = (M, m) => [...M].filter(([d]) => d.startsWith(m)).sort((a, b) => a[0] < b[0] ? -1 : 1);
export function openCal() {
  cur = today().slice(0, 7); sel = ''; pick = ''; shown = PAGE; sheet('운동 달력', `${choice('calV', [['cal', '달력'], ['past', '지난 이력'], ['year', '한 해']], 'cal', '보는 방법')}<div id="calB" class="cal"></div>`); draw();
  resetYear();
  onChoice('calV', v => { hold(); v === 'past' ? drawPast() : v === 'year' ? drawYear(m => { cur = m; sel = ''; $('#calV [data-v=cal]').click(); $('#calV [data-v=cal]').focus({ preventScroll: true }) }) : draw() });
}

/* 지난 이력: 넣은 운동을 새것부터 달마다 묶는다. pick: 한 운동만 볼 때 그 운동의 번호, shown: 지금 보이는 줄 수 */
const PAGE = 40; let pick = '', shown = PAGE;
export function pastList(fit, only) {
  const L = [...fit.log, ...fit.items].filter(i => !only || sameFit(i, only)).reverse().sort((a, b) => (b.d || '').localeCompare(a.d || '')), G = [];
  for (const i of L) { const m = (i.d || '').slice(0, 7); if (G.at(-1)?.m !== m) G.push({ m, L: [], days: 0 }); const g = G.at(-1); if (i.d && g.L.at(-1)?.d !== i.d) g.days++; g.L.push(i) }
  return G;
}
export const kinds = fit => { const K = []; for (const i of [...fit.items, ...fit.log]) if (!K.some(k => sameFit(k, i))) K.push(i); return K };
// 줄 수가 달라져도 창 크기는 그대로 둬서 누르던 칸이 움직이지 않게 한다
const hold = () => { const e = document.querySelector('.sh-in'); e.style.minHeight = `min(${e.offsetHeight}px, calc(100% - 20px))` };
function drawPast(focus) {
  const K = kinds(S.fit), G = pastList(S.fit, K[pick]), all = G.reduce((a, g) => a + g.L.length, 0), days = G.reduce((a, g) => a + g.days, 0); let left = shown;
  const item = i => `<li><div>${ico(PIC(i))}<span><b>${nameOf(i)}</b><small>${brief(i)}</small></span>${i.d ? `<em>${+i.d.slice(8)}일 ${'일월화수목금토'[dow(i.d)]}</em>` : ''}</div></li>`;
  const part = g => { const L = g.L.slice(0, Math.max(0, left)); left -= g.L.length; return L.length ? `<h3 class="cal-d">${g.m ? `${+g.m.slice(0, 4)}년 ${+g.m.slice(5)}월` : '날짜가 없는 기록'}${g.m ? ` <small>${g.days}일</small>` : ''}</h3><ul class="coach">${L.map(item).join('')}</ul>` : '' };
  $('#calB').innerHTML = `${K.length > 1 ? `<label class="f past-f">운동 고르기<select id="pastK"><option value="">모든 운동</option>${K.map((k, n) => `<option value="${n}"${String(n) === pick ? ' selected' : ''}>${nameOf(k)}</option>`).join('')}</select></label>` : ''}
  <p class="sub" role="status">${days ? `지금까지 ${days}일, ` : ''}모두 ${all}번 기록했어요.</p>${G.map(part).join('')}${all > shown ? `<button type="button" class="btn2" id="pastM">더 보기 (${all - shown}개 남음)</button>` : ''}`;
  $('#pastK')?.addEventListener('change', e => { hold(); pick = e.target.value; shown = PAGE; drawPast('#pastK') });
  $('#pastM')?.addEventListener('click', () => { shown += PAGE; drawPast('#pastM') });
  if (focus) ($(focus) || $('#pastK') || $('#calV button:last-child')).focus({ preventScroll: true });
}
function draw(focus) {
  const now = today(), M = dayMap(S.fit), L = inMonth(M, cur), prev = inMonth(M, shift(cur, -1)), first = [...M.keys()].sort()[0]?.slice(0, 7) || cur, top = now.slice(0, 7);
  if (!M.has(sel) || !sel.startsWith(cur)) sel = L.at(-1)?.[0] || '';
  const all = L.flatMap(x => x[1]), n = c => all.filter(i => catOf(i) === c).length, diff = L.length - prev.length, bal = balance({ upper: n('upper'), lower: n('lower'), cardio: n('cardio') }), t = cur === top ? '이번 달은' : '이 달은', [y, m] = cur.split('-').map(Number);
  const nav = (id, t, off) => `<button type="button" class="gh-n" id="${id}" aria-label="${t}"${off ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  const cells = [...Array(dow(cur + '-01')).fill('<span></span>'), ...[...Array(lastDay(cur))].map((_, k) => { const d = `${cur}-${String(k + 1).padStart(2, '0')}`, x = M.get(d), c = d === now ? ' now' : ''; return x ? `<button type="button" class="d on${c}" style="--b:${paint(x)}" data-d="${d}" aria-pressed="${d === sel}" aria-label="${md(d)}, ${cats(x).map(c => CAT[c]).join('·')}, ${nameOf(x.at(-1))}${x.length > 1 ? ` 외 ${x.length - 1}개` : ''}"><small>${k + 1}</small>${stamp(x)}</button>` : `<span class="d${c}${d > now ? ' nxt' : ''}"><small>${k + 1}</small><u></u></span>` })];
  $('#calB').innerHTML = `<div class="gh-top">${nav('calP', '앞 달 보기', cur <= first)}<div><h3 id="calT" role="status">${y}년 ${m}월</h3><p class="sub">${L.length ? `${L.length}일 운동했어요${prev.length ? `, 지난달보다 ${diff ? `${Math.abs(diff)}일 ${diff > 0 ? '많아요' : '적어요'}` : '같아요'}`.replace('지난달보다 같아요', '지난달과 같아요') : ''}` : '이 달에는 기록이 없어요'}</p></div>${nav('calN', '다음 달 보기', cur >= top)}</div>
  <div class="cal7 cal-w" aria-hidden="true">${[...'일월화수목금토'].map(x => `<span>${x}</span>`).join('')}</div><div class="cal7">${cells.join('')}</div>
  ${L.length ? `<button type="button" class="btn2 full" id="calR">${m}월 돌아보기</button>` : ''}
  <dl class="tri kinds">${Object.entries(CAT).map(([k, w]) => `<div style="--b:var(--c-${k})"><dt>${w}</dt><dd>${n(k)}번</dd></div>`).join('')}</dl>${bal ? `<p class="fd-n cal-n"><small>${t} ${bal.even ? '세 부위를 비슷하게 했어요' : `${josa(bal.most, '이', '가')} 많아요`}</small><b>${cur === top ? bal.even ? '지금처럼 이어 가면 돼요' : `다음 운동은 ${josa(bal.least, '이', '가')} 좋아요` : bal.even ? '골고루 잘했어요' : `${josa(bal.least, '이', '가')} 모자랐어요`}</b></p>` : ''}
  ${sel ? `<h3 class="cal-d">${md(sel)}${sel === now ? ', 오늘' : ''}</h3><ul class="coach">${M.get(sel).map(i => `<li><div>${ico(PIC(i))}<span><b>${nameOf(i)}</b><small>${brief(i)}</small></span></div></li>`).join('')}</ul>` : ''}`;
  $('#calP').onclick = () => { cur = shift(cur, -1); draw('#calP') }; $('#calN').onclick = () => { cur = shift(cur, 1); draw('#calN') };
  if ($('#calR')) $('#calR').onclick = () => openMonth(cur);
  for (const b of document.querySelectorAll('#calB [data-d]')) b.onclick = () => { sel = b.dataset.d; draw(`[data-d="${sel}"]`) };
  if (focus) ($(focus + ':not(:disabled)') || $('#calP:not(:disabled)') || $('#calN:not(:disabled)'))?.focus({ preventScroll: true });
}
