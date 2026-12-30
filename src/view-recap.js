// 돌아보기 화면: 한 달 요약 창과, 운동 달력 안의 '한 해'
import { $, n1, S, today, josa, kidName } from './state.js';
import { ico } from './img.js';
import { sheet } from './ui.js';
import { PIC, nameOf, brief } from './calendar.js';
import { fitReady, rankFit, score, changed } from './fit-score.js';
import { recapMonth, recapYear } from './recap.js';
import { monthCard } from './view-card.js';

const g = () => S.fit.group, rate = i => score(i, g())[0], mon = d => +d.slice(5, 7), CAT = { upper: '상체', lower: '하체', cardio: '심폐' };
const mAgo = (d, now) => { const y = now.slice(0, 4) - d.slice(0, 4); return `${!y ? '' : y === 1 ? (now.slice(0, 4) === today().slice(0, 4) ? '작년 ' : '전해 ') : `${d.slice(0, 4)}년 `}${mon(d)}월` }; // 해가 다르면 밝힌다
const step = ({ i, p }) => { const c = changed(p, i, g()); return c ? `${mAgo(p.d, i.d)} ${c.from}${c.unit} → ${c.to}${c.unit}` : brief(i) };
const ago = m => m <= 0 ? '지난번' : m % 12 ? m < 12 ? `${m}개월 전` : `${m / 12 | 0}년 ${m % 12}개월 전` : `${m / 12}년 전`;
// 한 달 요약의 칸들. [그림, 이름, 큰 값, 설명, 색]
function tiles(R) {
  const T = [], up = R.grew, b = R.body, d = R.days - R.before;
  T.push(up ? ['trophy', '가장 크게 는 운동', nameOf(up.i), step(up), 'butter'] : ['trophy', '가장 자주 한 운동', nameOf(R.often.i), `한 달에 ${R.often.n}번 했어요`, 'butter']);
  T.push(['run', '운동한 날', `${R.days}일`, !R.before ? '지난달에는 기록이 없어요' : d ? `지난달보다 ${Math.abs(d)}일 ${d > 0 ? '더 했어요' : '적어요'}` : '지난달과 같아요', 'sky']);
  if (b) { const v = b.was ? b.now.kg - b.was.kg : 0; T.push(['goal', '내 몸', `${n1(b.now.kg)}kg`, !b.was ? `체지방률 ${n1(b.now.pbf)}%` : Math.abs(v) < .05 ? '지난번과 같아요' : `${b.was.d.startsWith(R.m) ? '지난번' : mAgo(b.was.d, R.m)}보다 ${n1(Math.abs(v))}kg ${v > 0 ? '늘었어요' : '줄었어요'}`, 'lilac']) }
  else if (S.hist.length) T.push(['inbody', '내 몸', '안 쟀어요', '한 달에 한 번 재면 좋아요', 'lilac']);
  for (const { at, i, p } of R.kid.slice(0, 3)) { const v = p ? i.cm - p.cm : 0; T.push(['measure', `${kidName(S.kids[at], at)} 키`, `${n1(i.cm)}cm`, !p ? '처음 잰 키예요' : Math.abs(v) <= .04 ? '지난번과 비슷해요' : `${ago(i.m - p.m)}보다 ${n1(Math.abs(v))}cm ${v > 0 ? '컸어요' : '작아요'}`, 'pink']) }
  return T;
}
export function openMonth(m) {
  const R = recapMonth(S, m, fitReady() ? rate : null); if (!R.days) return; const T = tiles(R), k = R.least, now = m === today().slice(0, 7), t = now ? '이번 달' : '이 달';
  sheet(`${mon(m)}월 돌아보기`, `<p class="sub">${now ? '이번 달 지금까지' : `${m.slice(0, 4)}년 ${mon(m)}월 한 달 동안`} 이만큼 했어요.</p><div class="tiles4">${T.map(([p, a, b, c, bg]) => `<div style="--c:var(--p-${bg})">${ico(p)}<small>${a}</small><b>${b}</b><small>${c}</small></div>`).join('')}</div>
  <div class="cal"><h3 class="cal-d">${now ? '이번 달에 더 해 볼 것' : '다음 달에 해 볼 것'}</h3><ul class="coach"><li><div>${ico(k || 'trophy')}<span><b>${k ? `${josa(CAT[k], '을', '를')} 한 번 더` : '지금처럼 이어 가기'}</b><small>${k ? `${t} ${CAT[k]} 운동은 ${R.n[k] ? `${R.n[k]}번으로 가장 적었어요` : '한 번도 안 했어요'}` : '상체, 하체, 심폐를 고르게 했어요'}</small></span></div></li></ul></div>
  <button type="button" class="btn2 full" id="mCard">그림으로 저장하기</button>`);
  $('#mCard').onclick = () => monthCard(m, T.map(x => x.slice(1, 4)), R.rows.map(x => [nameOf(x.i), brief(x.i), `${x.n}번`]));
}
// 달이 바뀌고 첫 이레 동안, 지난달 돌아보기를 알려 준다
export const lastMonth = () => { const [y, m] = today().split('-').map(Number); return m > 1 ? `${y}-${String(m - 1).padStart(2, '0')}` : `${y - 1}-12` };
export function recapBar() {
  const m = lastMonth(); if (+today().slice(8) > 7 || S.recap >= m || !recapMonth(S, m).days) return '';
  return `<div class="rem" role="status"><p><b>${mon(m)}월 돌아보기</b>가 나왔어요</p><button type="button" class="chip" id="rcGo">보기</button><button type="button" class="pen" id="rcX" aria-label="${mon(m)}월 돌아보기 알림 닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
}

/* 한 해: 동그라미 하나가 운동한 하루. 달을 누르면 go(달) */
let year = '';
export const resetYear = () => { year = today().slice(0, 4) };
export function drawYear(go, focus) {
  const el = $('#calB'), now = today(), ds = [...S.fit.log, ...S.fit.items].map(i => i.d).filter(Boolean).sort(), first = ds[0]?.slice(0, 4) || year, ok = fitReady(), R = recapYear(S, year, ok ? rate : null, ok ? i => rankFit(i, g()).rank : null);
  const nav = (id, t, off) => `<button type="button" class="gh-n" id="${id}" aria-label="${t}"${off ? ' disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`, md = d => `${mon(d)}월 ${+d.slice(8)}일`;
  const col = (n, k) => { const m = `${year}-${String(k + 1).padStart(2, '0')}`, soon = m > now.slice(0, 7), dots = `<i>${'<u></u>'.repeat(n)}</i><b>${soon ? '' : n}</b><small>${k + 1}월</small>`; return n ? `<button type="button" data-m="${m}" class="${m === now.slice(0, 7) ? 'now' : ''}" aria-label="${k + 1}월 ${n}일, 달력 보기">${dots}</button>` : `<span class="${soon ? 'soon' : ''}">${dots}</span>` };
  const row = (p, t, s) => `<li><div>${ico(p)}<span><b>${t}</b><small>${s}</small></span></div></li>`, b = R.best, u = R.grew;
  el.innerHTML = `<div class="gh-top">${nav('yrP', '앞 해 보기', year <= first)}<div><h3 id="yrT" role="status">${year}년</h3><p class="yr-n">${R.total ? `<b>${R.total}<small>일</small></b> 운동했어요` : '운동 기록이 없어요'}</p></div>${nav('yrN', '다음 해 보기', year >= now.slice(0, 4))}</div>
  <div class="yr d${R.max > 20 ? 3 : R.max > 10 ? 2 : 1}">${R.months.map(col).join('')}</div>${R.total ? `<p class="sub">동그라미 하나가 하루예요. 달을 누르면 그달 달력이 나와요.</p>
  <h3 class="cal-d">${year === now.slice(0, 4) ? '올해' : `${year}년에`} 가장 잘한 것</h3><ul class="coach">${b ? row(PIC(b.i), nameOf(b.i), `${brief(b.i)}. ${md(b.i.d)}, 100명 중 ${b.rank}등`) : ''}${u ? row('trophy', `가장 크게 는 운동은 ${nameOf(u.i)}`, step(u)) : ''}${row('muscle', `${R.top}월에 가장 자주 했어요`, `${R.max}일 운동했어요`)}</ul>` : ''}`;
  $('#yrP').onclick = () => { year = String(year - 1); drawYear(go, '#yrP') }; $('#yrN').onclick = () => { year = String(+year + 1); drawYear(go, '#yrN') };
  for (const x of el.querySelectorAll('[data-m]')) x.onclick = () => go(x.dataset.m);
  if (focus) ($(focus + ':not(:disabled)') || $('#yrP:not(:disabled)') || $('#yrN:not(:disabled)'))?.focus({ preventScroll: true });
}
