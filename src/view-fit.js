// '체력' 화면: 운동 기록 입력, 100명 중 순위, 일반/운동선수 비교
import * as C from './calc.js';
import { ico, ill, GO } from './img.js';
import { detail, ladder } from './fit-detail.js';
import { PIC, nameOf, brief, catOf, weekCard, weekInfo, openCal, WEEK_GOAL } from './calendar.js';
import { rankFit, score, past, isBest, changed, fitReady, addFit, undoFit } from './fit-score.js';
import { openMonth, recapBar, lastMonth } from './view-recap.js';
import { sheet, closeSheet } from './ui.js';
import { stepper, bindSteps, putStep } from './step.js';
import { $, n1, SEX, S, save, toast, josa, ageBand, num, field, choice, delBtn, onDel, onChoice, val, mark, sameFit, today, dateField, dateVal, bindDate, DATE } from './state.js';

let kind = 'lift', lastEx = 'bench', lastType = 'treadmill', refresh = () => {};
export const initFit = f => { refresh = f };
export { fitReady };

function describe(i, r) {
  if (i.k === 'lift') return [C.LIFTS[i.ex].name, `${n1(i.kg)}kg ${i.reps}회 ${i.sets}세트. 1회 최대 약 ${Math.round(r.rm)}kg, 비교 집단 중간 ${Math.round(r.avg)}kg`];
  if (i.k === 'pushup') return [S.me.sex === 'F' ? '무릎 대고 팔굽혀펴기' : '팔굽혀펴기', `쉬지 않고 ${i.reps}회, 일반인 중간 ${Math.round(r.avg)}회`];
  const p = [];
  if (i.km) p.push(`${n1(i.km, 2)}km`);
  p.push(`${n1(i.min)}분`);
  if (i.inc) p.push(`경사 ${n1(i.inc)}%`);
  if (i.watts) p.push(`${i.watts}W`); else p.push(`시속 ${n1(r.kmh)}km`);
  return [C.CARDIO[i.type], `${p.join(', ')}. 심폐 점수 ${n1(r.vo2)}, 비교 집단 중간 ${n1(r.avg)}`];
}

// 한 장 요약에 쓰는 값
export function fitCard() { if (!fitReady()) return null; const L = S.fit.items.map(i => [i, rankFit(i, S.fit.group)]), o = C.overall(L.map(x => x[1])); return o && { rank: o.rank, athlete: S.fit.group === 'athlete', rows: L.map(([i, r]) => { const [a, b] = describe(i, r); return [a, b.split(/\. |, (?:비교|일반)/)[0], r.rank] }) } }

function askProfile(el) {
  const m = S.me, young = m.age != null && m.age < 14;
  el.innerHTML = `<form class="card" id="fp" novalidate><div class="illrow"><div><h2>누구와 비교할까요?</h2><p class="sub">${young ? '체력 순위는 만 14세부터 볼 수 있어요.' : '같은 성별과 나이대 사람들과 비교하려면 세 가지가 필요해요.'}</p></div>${ico('people', 'huge')}</div><div class="grid" style="margin-top:12px"><div class="wide">${choice('pSex', [['M', '남성'], ['F', '여성']], m.sex, '성별')}</div>${field('pAge', '만 나이', '세', m.age)}${field('pKg', '체중', 'kg', m.kg)}</div><p class="err" id="pErr" role="alert"></p><button class="btn">다음</button></form>`;
  let sex = m.sex;
  onChoice('pSex', v => { sex = v });
  $('#fp').addEventListener('submit', e => {
    e.preventDefault();
    const a = num(val('pAge'), 14, 100), k = num(val('pKg'), 25, 300);
    mark('pAge', a == null); mark('pKg', k == null);
    if (a == null || k == null) { $('#pErr').textContent = a == null ? '나이는 14~100 사이로 넣어 주세요.' : '체중은 25~300 사이로 넣어 주세요.'; return }
    Object.assign(S.me, { sex, age: a, kg: k }); save(); refresh();
  });
}

/* 체력 순위 시상대: 앞선 부위일수록 단이 높다. 가운데가 1위, 왼쪽이 2위. 기록이 없는 부위는 낮은 점선 단으로 두고, 누르면 기록 창이 열린다 */
const CROWN = '<svg class="crown" viewBox="0 0 32 15" aria-hidden="true"><path d="M1 14 3 2l7 7 6-8 6 8 7-7 2 12z"/></svg>', PART = { upper: ['상체', 'upper'], lower: ['하체', 'lower'], cardio: ['심폐', 'cardio'] };
function podium(cats) {
  const L = [...cats].sort((x, y) => y.pct - x.pct), none = C.CATS.filter(([k]) => !cats.some(x => x.k === k)).map(([k]) => ({ k })), all = [...L, ...none];
  return `<ul class="podium">${[1, 0, 2].map(i => all[i]).map(x => { const [nm, pic] = PART[x.k];
    return x.rank ? `<li class="pd-${x.k}">${x === L[0] && L.length > 1 && x.rank < L[1].rank ? CROWN : ''}${ico(pic)}<div class="step" style="--h:${100 - x.rank}"><b>${x.rank}<small>등</small></b><span>${nm}</span><em>기록 ${x.n}개</em></div></li>`
      : `<li class="none">${ico(pic)}<button type="button" class="step" data-new="${x.k}" aria-label="${nm} 기록 넣기"><b>＋</b><span>${nm}</span><em>기록 넣기</em></button></li>` }).join('')}</ul>`;
}
/* 등수 막대: 왼쪽 끝이 100등, 오른쪽 끝이 1등. 흐린 점은 지난 등수, 주황 점은 지금 등수 */
function rail(i, now, g) {
  const L = past(i).slice(-3).map(x => rankFit(x, g).rank), at = r => `${((100 - r) / 99 * 100).toFixed(1)}%`;
  return `<span class="rail" role="img" aria-label="${L.length ? `지난 등수 ${L.map(r => r + '등').join(', ')}, 지금 ${now}등` : `${now}등`}"><i class="on" style="width:${at(now)}"></i>${L.map(r => `<i class="was" style="left:${at(r)}"></i>`).join('')}<i class="me" style="left:${at(now)}"></i></span>`;
}
// 지난번보다 몇 등 움직였는지
function moved(i, now, g) {
  const p = past(i).at(-1); if (!p) return '<em class="mv">첫 기록</em>'; const d = rankFit(p, g).rank - now;
  return d ? `<em class="mv ${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}등</em>` : '<em class="mv">지난번과 같은 등수</em>';
}
// 화면 맨 위의 큰 제목과 한 줄 설명
export function fitTitle() {
  const m = S.me, g = S.fit.group, o = fitReady() && C.overall(S.fit.items.map(i => rankFit(i, g)));
  return o ? [`100명 중 약 ${o.rank}등이에요`, `${ageBand(m.age)} ${SEX[m.sex]}${g === 'athlete' ? ' 운동선수' : ''} 기준 자료로 어림한 등수예요.`] : ['내 체력은 몇 등일까요?', '드는 무게나 달린 시간 하나면 알 수 있어요.'];
}
export function renderFit() {
  const el = $('#p-fit'), m = S.me, g = S.fit.group;
  if (!fitReady()) return askProfile(el);
  const items = S.fit.items, res = items.map(i => rankFit(i, g)), o = C.overall(res);
  const people = `${ageBand(m.age)} ${SEX[m.sex]}${g === 'athlete' ? ' 운동선수' : ''}`;
  const grp = `<div class="set flat vs">${ico(g === 'general' ? 'gen' : 'ath', 'big')}<b>누구와 비교할까요?</b>${choice('gSel', [['general', '일반'], ['athlete', '운동선수']], g, '비교할 집단')}<p class="sub">${g === 'general' ? '체력 검사를 받은 일반 성인과 비교해요.' : '파워리프팅 대회 선수, 꾸준히 훈련하는 러너·사이클 선수와 비교해요. 국가대표만 모은 집단은 아니에요.'}</p></div>`;
  let h = '<div>';
  if (o) {
    h += recapBar();
    const c = o.rank, other = C.overall(items.map(i => rankFit(i, g === 'general' ? 'athlete' : 'general'))), miss = C.CATS.filter(([k]) => !o.cats.some(x => x.k === k)).map(x => x[1]);
    h += `<div class="card rankc"><h2>내 체력 순위</h2><div class="rk">${ill('trophy')}<div><b class="rk-n">${c}<small>등</small></b><p class="sub">${people} 100명 중</p></div><span class="pill">${c < 100 ? `${100 - c}명보다 앞서요` : '이제 시작이에요'}</span></div>${podium(o.cats)}
    <p class="sub" style="margin-top:10px">${g === 'general' ? '운동선수와' : '일반인과'} 비교하면 ${other.rank}등이에요.</p>${tip(o, miss)}
    ${m.age < 20 ? '<p class="note">심폐 기준 자료가 20세부터라서 심폐는 20대와 비교했어요. 근력은 10대 기준이에요.</p>' : m.age >= 70 ? '<p class="note">이 나이대는 기준 자료의 사람 수가 적어서 오차가 커요.</p>' : ''}${grp}</div>` + weekCard();
  } else h += `<div class="card"><div class="illrow"><div><h2>아직 기록이 없어요</h2><p class="sub">헬스장에서 드는 무게나 달린 시간을 하나만 넣어도 순위가 나와요.</p></div>${ico('dumbbell', 'huge')}</div><button type="button" class="btn" id="fAdd1">첫 운동 기록 넣기</button>${grp}</div>`;
  h += '</div><div>';
  if (o) {
    const order = items.map((_, n) => n).sort((x, y) => res[y].pct - res[x].pct || x - y);
    h += `<div class="card recs"><h2>기록별 순위${ico('cards')}</h2><p class="sub">${items.length > 1 ? '잘하는 순서예요. ' : ''}누르면 자세히 보거나 지울 수 있어요.</p>${order.map((n, k) => { const i = items[n], r = res[n], [a, b] = describe(i, r);
      return `<details class="rec"><summary>${ico(PIC(i))}<span class="rt"><span class="r1"><b>${a}</b>${!k && items.length > 1 ? '<span class="pill">가장 잘해요</span>' : ''}<strong>${r.rank}<small>등</small></strong></span>${rail(i, r.rank, g)}<span class="r2"><span>${b.split(/\. |, (?:비교|일반)/)[0]}</span>${moved(i, r.rank, g)}</span></span>${GO}</summary><div class="rd">${detail(i, r, v => rankFit(v, g), m)}${ago(i, g)}<div class="rd-x"><span>이 기록 지우기</span>${delBtn(n, a + ' 기록')}</div></div></details>` }).join('')}
      <p class="rkey"><span>100등</span><span><i class="was"></i>예전 <i class="me"></i>지금</span><span>1등</span></p>${res.every(r => r.real) ? '' : '<p class="sub">직접 잰 자료가 없는 운동은 비슷한 운동에서 환산해서 오차가 더 커요. 기록을 누르면 적혀 있어요.</p>'}</div>`;
  }
  el.innerHTML = h + '</div>';
  onChoice('gSel', v => { S.fit.group = v; save(); renderFit() });
  $('#fAdd1')?.addEventListener('click', openFit); $('#calGo')?.addEventListener('click', openCal);
  $('#rcGo')?.addEventListener('click', () => { S.recap = lastMonth(); save(); renderFit(); openMonth(S.recap) }); $('#rcX')?.addEventListener('click', () => { S.recap = lastMonth(); save(); renderFit() });
  el.querySelectorAll('[data-new]').forEach(b => b.onclick = () => { const k = b.dataset.new; kind = k === 'cardio' ? 'cardio' : 'lift'; if (k === 'lower') lastEx = 'squat'; else if (k === 'upper') lastEx = 'bench'; openForm() });
  onDel(el, k => {
    // 최신 기록을 지우면 바로 앞 기록이 다시 순위에 쓰인다
    const [x] = items.splice(k, 1), p = past(x).at(-1); if (p) { S.fit.log.splice(S.fit.log.lastIndexOf(p), 1); items.splice(k, 0, p) }
    save(); renderFit(); toast(p ? '최신 기록을 지우고 이전 기록으로 되돌렸어요' : '기록을 지웠어요');
  });
}

/* 운동별 지난 기록 */
const day = d => d ? d.slice(2).replaceAll('-', '.') : '';
// 지난번과 견준 칸: 얼마나 올랐는지, 최고 기록인지, 지난 기록을 이은 선
function ago(i, g) {
  const p = past(i).at(-1); if (!p) return i.d ? `<p class="dl">${day(i.d)}에 처음 넣은 기록이에요</p>` : '';
  const [a, u, name] = score(p, g), [b] = score(i, g), v = b - a;
  return `<div class="ago"><p class="dl ${v > .05 ? 'up' : v < -.05 ? 'down' : ''}"><span>지난번보다</span> <b>${Math.abs(v) < .05 ? '그대로예요' : `${n1(Math.abs(v))}${u} ${v > 0 ? '올랐어요' : '내려갔어요'}`}</b></p><p class="sub">${name} ${n1(a)}${u} → ${n1(b)}${u}${isBest(i, g) ? ', <b>최고 기록!</b>' : ''}</p>${trend(i, g)}</div>`;
}
// 지난 기록까지 이은 작은 꺾은선
function trend(i, g) {
  const L = [...past(i), i].slice(-30); if (L.length < 2) return ''; const v = L.map(x => score(x, g)[0]), [, u, name] = score(i, g), lo = Math.min(...v), hi = Math.max(...v), W = 300, H = 74, X = k => 8 + k / (L.length - 1) * (W - 16), Y = q => H - 12 - (hi > lo ? (q - lo) / (hi - lo) : .5) * (H - 26);
  return `<div class="trend"><p class="sub">${name} 변화 (${L.length}번)</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${name} ${v.map(q => n1(q) + u).join(', ')}"><path d="M${v.map((q, k) => `${X(k).toFixed(1)} ${Y(q).toFixed(1)}`).join('L')}" fill="none" stroke="var(--navy)" stroke-width="2.5" stroke-linejoin="round"/>${v.map((q, k) => `<circle cx="${X(k)}" cy="${Y(q)}" r="${k === v.length - 1 ? 5.5 : 3.5}" fill="${k === v.length - 1 ? 'var(--me)' : 'var(--navy)'}" stroke="var(--card)" stroke-width="1.5"/>`).join('')}</svg><div class="tl-e"><span>${day(L[0].d) || '처음'} <b>${n1(v[0])}${u}</b></span><span>${day(i.d) || '지금'} <b>${n1(v.at(-1))}${u}</b></span></div></div>`;
}
// 무엇을 하면 순위가 가장 잘 오르는지
function tip(o, miss) {
  if (miss.length) return `<p class="note">${miss.join(', ')} 기록을 더하면 전체 순위가 더 정확해져요.</p>`;
  const w = o.cats.reduce((a, b) => b.rank > a.rank ? b : a), b = o.cats.reduce((a, b) => b.rank < a.rank ? b : a); if (w.rank - b.rank < 10) return '<p class="note">상체, 하체, 심폐가 고르게 좋아요. 지금처럼 이어 가세요.</p>';
  return `<p class="note">세 가지 중 <b>${w.name}</b> 순위가 가장 낮아요(${w.rank}등). 다음에는 이쪽도 기록해 보세요.</p>`;
}

/* 넣기: 해 본 운동이 있으면 '지난번 그대로'부터, 없으면 바로 숫자 넣는 창 */
export const openFit = () => S.fit.items.length ? openQuick() : openForm();
// day: 처음에 골라 둘 날짜. 지난 날 운동을 이어서 넣을 때 쓴다
function openForm(day = today()) {
  allEx = false; opened = today(); const Y = +opened.slice(0, 4);
  sheet('운동 기록 넣기', `<form id="ff" novalidate>${choice('fKind', [['lift', '근력 기구'], ['cardio', '유산소'], ['pushup', '팔굽혀펴기']], kind, '운동 종류')}<div id="fFields"></div><details class="fold" id="fWhen"${day === opened ? '' : ' open'}><summary><span><small>운동한 날</small><b id="fDayT"></b></span>${GO}</summary><div class="grid">${dateField('fDay', '운동한 날', day, { minY: Y - 10, maxY: Y, x: 'wide' })}</div></details><div class="stick"><p class="err" id="fErr" role="alert"></p><small id="fSum"></small><button class="btn">기록 넣기</button></div></form>`);
  onChoice('fKind', v => { kind = v; drawFields() }); drawFields(); bindDate('fDay'); for (const t of ['input', 'change', 'focusout']) $('#fWhen').addEventListener(t, () => { if (t !== 'focusout') { opened = sure = ''; $('#fErr').textContent = '' } setTimeout(() => $('#fDay') && sum()) });  $('#ff').addEventListener('submit', add);
}
// 기록 하나를 넣는다. 같은 운동은 최신 기록 하나만 순위에 쓰고, 이전 것은 지난 기록으로 옮긴다
function put(o, d = today()) { const r = addFit(S.fit, o, d, d < today()), saved = save(); renderFit(); return { ...r, saved } }
function undo(r) { if (undoFit(S.fit, r)) { save(); renderFit() } }
/* 지난번 그대로 넣기: 해 본 운동을 최근 것부터 늘어놓고, 한 번 눌러 오늘 기록으로 넣는다. 이름을 누르면 숫자를 바꿔 넣는다 */
function openQuick() {
  const t0 = today(), rows = [...S.fit.items].sort((a, b) => (a.d === t0) - (b.d === t0) || (b.d || '').localeCompare(a.d || '')).map(i => ({ i, put: null }));
  sheet('운동 기록 넣기', `<div class="quick"><h3>지난번 그대로 넣기</h3><p class="sub">무게나 횟수, 날짜가 다르면 운동 이름을 눌러 바꿔요.</p><ul id="qL"></ul><p class="fd-n" role="status" id="qN"></p><div class="stick"><div class="btns two"><button type="button" class="btn2" id="qNew">다른 운동</button><button type="button" class="btn" id="qDone">다 했어요</button></div></div></div>`);
  const draw = () => { const now = today(); // 창을 열어 둔 채 자정이 지날 수 있다
    $('#qL').innerHTML = rows.map(({ i, put }, n) => `<li${put ? ' class="on"' : ''}><button type="button" class="qk" data-edit="${n}" aria-label="${nameOf(i)}, ${brief(i)}. 숫자 바꿔 넣기">${ico(PIC(i))}<span><b>${nameOf(i)}</b><small>${brief(i)}</small></span></button>${put ? `<button type="button" class="btn2" data-undo="${n}" aria-label="${nameOf(i)} 넣은 것 되돌리기">되돌리기</button>` : i.d === now ? '<em>오늘 넣음</em>' : `<button type="button" class="btn sm" data-same="${n}" aria-label="${nameOf(i)} 지난번 그대로 넣기">그대로 ＋</button>`}</li>`).join('');
    const n = weekInfo(S.fit, now).M.get(now)?.length; $('#qN').innerHTML = `<small>오늘 넣은 운동</small><b>${n ? n + '개' : '아직 없어요'}</b>`;
  };
  draw();
  $('#qL').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const { edit, same, undo: back } = b.dataset;
    if (edit) { const { i } = rows[edit]; kind = i.k; if (i.ex) lastEx = i.ex; if (i.type) lastType = i.type; return openForm() }
    if (same) rows[same].put = put(rows[same].i); else { undo(rows[back].put); rows[back].put = null }
    draw(); $(`[data-${same ? 'undo' : 'same'}="${same || back}"]`).focus({ preventScroll: true });
  };
  $('#qNew').onclick = () => openForm(); $('#qDone').onclick = () => S.fit.items.some(i => i.d === today()) ? sheet('오늘 운동 모음', `${dayBox()}<div class="stick"><div class="btns two"><button type="button" class="btn2" id="fMore">더 넣기</button><button type="button" class="btn" id="fDone">확인</button></div></div>`) && ends() : closeSheet();
}
const ends = () => { $('#fMore').onclick = openFit; $('#fDone').onclick = closeSheet };
/* 오늘 한 운동을 모두 모으고, 이번 주 목표를 얼마나 채웠는지 동그라미로 보여 준다 */
function dayBox() {
  const now = today(), g = S.fit.group, W = weekInfo(S.fit, now), L = W.M.get(now) || [], w = W.n, left = WEEK_GOAL - w, n = c => L.filter(i => catOf(i) === c).length;
  const tag = (i, r) => { if (!S.fit.items.includes(i)) return ''; const p = past(i).at(-1), d = p && rankFit(p, g).rank - r; return !p ? '첫 기록' : isBest(i, g) ? '최고 기록' : d > 0 ? `▲ ${d}등` : '' };
  return `<div class="day3"><span class="ring" role="img" aria-label="이번 주 ${w}일, 목표 ${WEEK_GOAL}일"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41"/><circle class="on" cx="50" cy="50" r="41" pathLength="100" stroke-dasharray="${Math.min(100, w / WEEK_GOAL * 100)} 100"/></svg><b>${w}<small>/${WEEK_GOAL}일</small></b></span><div><small>${+now.slice(5, 7)}월 ${+now.slice(8)}일 ${'일월화수목금토'[new Date(now + 'T00:00:00Z').getUTCDay()]}요일</small><b>${left > 0 ? `이번 주 목표까지 ${['', '하루', '이틀', '사흘'][left] || left + '일'} 남았어요` : '이번 주 목표를 채웠어요!'}</b></div></div>
  <div class="cal"><ul class="coach">${L.map(i => { const r = rankFit(i, g).rank, t = tag(i, r); return `<li><div>${ico(PIC(i))}<span><b>${nameOf(i)}</b><small>${brief(i)}, ${r}등</small></span>${t ? `<em class="df">${t}</em>` : ''}</div></li>` }).join('')}</ul></div>
  <dl class="tri">${[['upper', '상체'], ['lower', '하체'], ['cardio', '심폐']].map(([k, t]) => `<div><dt>${t}</dt><dd>${n(k)}번</dd></div>`).join('')}</dl>`;
}
/* 기록을 넣은 뒤: 무엇이 나아졌는지 크게, 등수, 다음 목표, 오늘 한 운동 */
function done({ now: i, saved, fixed }) {
  const g = S.fit.group, r = rankFit(i, g), nm = nameOf(i), p = past(i).at(-1), c = p && changed(p, i, g), best = isBest(i, g), was = p && rankFit(p, g).rank, big = (v, u) => `${v}<i>${u}</i>`, f = v => rankFit(v, g);
  const first = i.k === 'lift' ? big(n1(i.kg), 'kg') : i.k === 'pushup' ? big(i.reps, '회') : i.km ? big(n1(i.km, 2), 'km') : big(n1(i.min), '분');
  sheet(saved ? '기록을 넣었어요' : '저장되지 않았어요', `<div class="done"><div class="win${best ? ' best' : ''}">${best ? ill('trophy') : ico(PIC(i), 'huge')}<b>${nm} ${best ? '최고 기록!' : p ? c ? c.up ? '올랐어요' : '잘했어요' : '꾸준해요' : '첫 기록!'}</b><strong>${c ? `${big(c.from, c.unit)} <em aria-label="에서">→</em> ${big(c.to, c.unit)}` : first}</strong><small>${c ? (c.name ? `${c.name}. ` : '') + c.text : p ? brief(p) === brief(i) ? '지난번과 같은 기록이에요' : '지난번과 점수가 같아요' : '다음부터는 지난번과 견줘 드려요'}</small></div>
  <div class="rk2">${p ? `<div><small>지난번</small><b>${was}등</b></div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>` : ''}<div class="on"><small>${p ? '지금' : '100명 중'}</small><b id="fRank">${r.rank}등</b></div></div>
  ${ladder(i, r, f, S.me)}<details class="fold" id="fAll"><summary><span><b>자세히 보기</b><small>평균·상위 기록과 비교${p ? ', 지난 기록' : ''}</small></span>${GO}</summary>${detail(i, r, f, S.me)}${p ? ago(i, g) : ''}</details></div>
  ${!fixed && p && p.d === i.d ? `<p class="sub">오늘 앞서 넣은 기록(${brief(p)})도 남겨 두었어요.</p><button type="button" class="lnk" id="fFix">잘못 넣은 것이면 앞 기록 지우기</button>` : ''}<h3 class="day-h">오늘 운동 모음</h3>${dayBox()}<div class="stick"><div class="btns two"><button type="button" class="btn2" id="fMore">더 넣기</button><button type="button" class="btn" id="fDone">확인</button></div></div>`); ends();
  $('#fFix')?.addEventListener('click', () => { S.fit.log.splice(S.fit.log.lastIndexOf(p), 1); const ok = save(); renderFit(); done({ now: i, saved: ok, fixed: true }) });
}

/* ---------- 기록 넣기 창: 그림으로 고르고 −, ＋ 로 숫자를 맞춘다 ---------- */
const FIRST = ['bench', 'squat', 'legpress', 'shoulder', 'curl', 'deadlift', 'lat'], SHOW = 4;
let spare = '1', effort = '2', allEx = false;
// 해 본 운동이 앞에 온다(최근에 한 것부터)
function exOrder() {
  const used = [...S.fit.log, ...S.fit.items].filter(i => i.k === 'lift').sort((a, b) => (b.d || '').localeCompare(a.d || '')).map(i => i.ex);
  return [...new Set([...used, ...FIRST, ...Object.keys(C.LIFTS)])];
}
const tile = (v, name, pic, on) => `<button type="button" class="tile" data-v="${v}" aria-pressed="${on}">${ico(pic)}<b>${name.replace(/ (\(.+\))/, ' <small>$1</small>')}</b></button>`;
// 처음에는 넷만 보여 준다. 고른 운동이 넷 안에 없으면 마지막 자리에 넣는다
function exTiles() {
  const L = exOrder(), few = L.slice(0, SHOW), show = allEx ? L : few.includes(lastEx) ? few : [...few.slice(0, -1), lastEx];
  return show.map(k => tile(k, C.LIFTS[k].name, PIC({ k: 'lift', ex: k }), k === lastEx)).join('');
}
// [한 번에 바뀌는 양, 가장 작은 값, 가장 큰 값, 빈칸에서 누르면 들어가는 값]
const STEP = { lkg: [2.5, 1, 600, 20], reps: [1, 1, 50, 10], sets: [1, 1, 20, 3], km: [.5, .2, 300, 3], min: [1, 1, 1000, 30], inc: [.5, 0, 30, 1], watts: [5, 10, 600, 100] };
// 20kg 까지는 1kg 씩 바꾼다
const rule = (id, up, v) => { const [by, lo, hi, from] = STEP[id]; return [id === 'lkg' && (up > 0 ? v < 20 : v <= 20) ? 1 : by, lo, id === 'reps' && kind === 'pushup' ? 200 : hi, from] };
// 얼굴 네 개로 고르기. [값, 큰 말, 작은 말]
const FACES = ['M8 17q4-4 8 0', 'M8 16h8', 'M8 15q4 3 8 0', 'M7 14q5 6 10 0'];
const faces = (id, title, sub, L, on) => `<div class="q4"><b id="${id}T">${title}</b>${sub ? `<p class="sub">${sub}</p>` : ''}<div class="faces" id="${id}" role="group" aria-labelledby="${id}T">${L.map(([v, t, d], k) => `<button type="button" data-v="${v}" aria-pressed="${v === on}"><svg class="f${k}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M8.6 10v.01M15.4 10v.01${FACES[k]}"/></svg><b>${t}</b>${d ? `<small>${d}</small>` : ''}</button>`).join('')}</div></div>`;
const LEFT = { 0: '못 해요', 1: '1~2번', 3: '3~4번', 5: '5번 이상' };
const lastOf = i => S.fit.items.find(x => sameFit(x, i));

function drawFields() {
  const el = $('#fFields'); $('#fErr').textContent = ''; sure = ''; spare = '1'; effort = '2';
  if (kind === 'lift') {
    el.innerHTML = `<div class="ex-t"><b>${S.fit.items.some(i => i.k === 'lift') ? '자주 하는 운동' : '운동 고르기'}</b><button type="button" class="lnk" id="exMore">전체 보기</button></div><div class="tiles few" id="ex" role="group" aria-label="기구">${exTiles()}</div><p class="sub ex-h" id="exHint"></p><div class="stps">${stepper('lkg', '무게', 'kg', '', 'line')}${stepper('reps', '횟수', '회', '', 'line')}${stepper('sets', '세트', '세트', '3', 'line')}</div>${faces('spare', '몇 번 더 할 수 있었나요?', '', C.SPARE.map(([v]) => [v, LEFT[v]]), spare)}`;
    let own = false; // 남은 횟수를 직접 골랐는지
    // 고른 운동의 지난 기록을 채운다. 직접 넣은 숫자는 그대로 둔다
    const pick = () => {
      const t = C.LIFTS[lastEx].hint, p = lastOf({ k: 'lift', ex: lastEx }), free = id => !$('#' + id).dataset.own;
      $('#exHint').innerHTML = [p && `지난번 ${n1(p.kg)}kg ${p.reps}회 ${p.sets}세트`, t].filter(Boolean).map(x => `<span>${x}</span>`).join(''); $('#exHint').hidden = !p && !t;
      if (free('lkg')) putStep('lkg', p?.kg); if (free('reps')) putStep('reps', p?.reps); if (free('sets')) putStep('sets', p?.sets ?? 3); sum();
      if (!own) { spare = p?.spare ?? '1'; for (const b of $('#spare').children) b.setAttribute('aria-pressed', b.dataset.v === spare) }
    };
    onChoice('ex', v => { if (!v) return; lastEx = v; pick() });
    $('#exMore').onclick = e => { allEx = true; e.currentTarget.remove(); $('#ex').classList.remove('few'); $('#ex').innerHTML = exTiles(); $('#ex [aria-pressed=true]').focus({ preventScroll: true }) };
    bindSteps(el, rule, sum); pick(); onChoice('spare', v => { spare = v; own = true });
  } else if (kind === 'pushup') {
    const p = lastOf({ k: 'pushup' });
    el.innerHTML = `<div class="exr" style="margin:12px 0">${ico('pushup', 'big')}<p class="sub">쉬지 않고 한 번에 할 수 있는 최대 횟수를 넣으세요.${S.me.sex === 'F' ? ' 여성 기준 자료는 무릎을 대고 하는 자세예요.' : ''}</p></div>${p ? `<p class="sub ex-h"><span>지난번 ${p.reps}회</span></p>` : ''}<div class="stps">${stepper('reps', '횟수', '회', p?.reps, 'line')}</div>`;
    bindSteps(el, rule, sum);
  } else {
    const bike = lastType.startsWith('bike'), indoor = lastType === 'bikein', slope = lastType === 'treadmill' || lastType === 'walk', p = lastOf({ k: 'cardio', type: lastType }); effort = p?.effort ?? '2';
    el.innerHTML = `<div class="tiles t5" id="ctype" role="group" aria-label="종류">${Object.entries(C.CARDIO).map(([k, t]) => tile(k, t, PIC({ k: 'cardio', type: k }), k === lastType)).join('')}</div>${p ? `<p class="sub ex-h"><span>지난번 ${p.km ? `${n1(p.km, 2)}km ` : ''}${n1(p.min)}분</span></p>` : ''}<div class="stps">${stepper('km', indoor ? '표시된 거리 (선택)' : '거리', 'km', p?.km, 'line')}${stepper('min', '걸린 시간', '분', p?.min, 'line')}${slope ? stepper('inc', '경사 (선택)', '%', p?.inc || '', 'line') : ''}${bike ? stepper('watts', indoor ? '평균 파워' : '평균 파워 (선택)', 'W', p?.watts, 'line') : ''}</div>${bike ? `<p class="sub">${indoor ? '기구마다 거리 계산이 달라서 파워(W)를 넣으면 훨씬 정확해요.' : '파워를 모르면 평지, 바람 없는 날로 보고 계산해요.'}</p>` : ''}${faces('eff', '얼마나 힘들었나요?', '끝났을 때 느낌으로 골라 주세요.', C.EFFORT, effort).replace(/<small>[^<]*<\/small>/g, '')}`;
    onChoice('ctype', v => { if (v === lastType) return; lastType = v; drawFields(); $(`#ctype [data-v=${v}]`).focus() }); bindSteps(el, rule, sum); onChoice('eff', v => { effort = v });
  }
  sum();
}
// 단추 위에 지금 넣을 내용을 한 줄로 적는다
function sum() {
  const v = (id, u) => $('#' + id) && val(id) !== '' ? val(id) + u : '', t = kind === 'lift' ? [v('lkg', 'kg'), v('reps', '회'), v('sets', '세트')] : kind === 'pushup' ? [v('reps', '회')] : [v('km', 'km'), v('min', '분')];
  const d = $('#fDay') ? dayOf() : today(); if ($('#fDayT')) $('#fDayT').textContent = !DATE.test(d) ? '날짜를 골라 주세요' : d === today() ? `오늘, ${dayText(d)}` : dayText(d);
  $('#fSum').textContent = [DATE.test(d) && d !== today() && dayText(d), nameOf({ k: kind, ex: lastEx, type: lastType }), ...t].filter(Boolean).join(' ') + (kind === 'lift' && +val('reps') > 30 ? '. 등수는 30회까지만 계산해요' : '');
}

class Invalid extends Error {}
let opened = ''; // 입력 창을 연 날. 날짜를 직접 고르면 비운다. 창을 열어 둔 채 자정이 지나도 손대지 않은 날짜는 '오늘'로 넣는다
const dayOf = () => { const d = dateVal('fDay'); return d && d === opened ? today() : d };
const dayText = d => `${d.slice(0, 4) === today().slice(0, 4) ? '' : d.slice(0, 4) + '년 '}${+d.slice(5, 7)}월 ${+d.slice(8)}일 ${'일월화수목금토'[new Date(d + 'T00:00:00Z').getUTCDay()]}요일`;
let sure = ''; // 아주 높은 기록은 한 번 더 확인받는다(숫자를 잘못 눌렀을 때를 막는다)
function add(e) {
  e.preventDefault();
  document.querySelectorAll('#fFields .bad').forEach(x => x.classList.remove('bad'));
  const fail = (id, t) => { mark(id, true); $('#fErr').textContent = t; $('#' + id).focus(); throw new Invalid() };
  const need = (id, a, b, label, opt) => { const t = val(id); if (opt && t === '') return null; const v = num(t, a, b); return v ?? fail(id, `${josa(label, '은', '는')} ${a}~${b} 사이로 넣어 주세요.`) };
  let o;
  try {
    if (kind === 'lift') o = { k: 'lift', ex: lastEx, kg: need('lkg', 1, 600, '무게'), reps: need('reps', 1, 50, '횟수'), sets: need('sets', 1, 20, '세트'), spare };
    else if (kind === 'pushup') o = { k: 'pushup', reps: need('reps', 0, 200, '횟수') };
    else {
      const t = lastType, indoor = t === 'bikein';
      o = { k: 'cardio', type: t, km: need('km', .2, 300, '거리', indoor), min: need('min', 1, 1000, '시간'), effort };
      if ($('#inc')) o.inc = need('inc', 0, 30, '경사', true) || 0;
      if ($('#watts')) o.watts = need('watts', 10, 600, '파워', true);
      if (indoor && !o.km && !o.watts) fail('watts', '파워나 거리 중 하나는 넣어 주세요.');
      const v = o.km && o.km / o.min * 60, max = { treadmill: 25, run: 25, walk: 9, bikein: 60, bikeout: 60 }[t];
      if (v && (v > max || v < 1.5)) fail(v > max ? 'km' : 'min', `시속 ${n1(v)}km로 계산돼요. 거리와 시간을 다시 확인해 주세요.`);
    }
  } catch (x) { if (x instanceof Invalid) return; throw x }
  const day = dayOf(); if (!DATE.test(day) || day > today() || day < '2000-01-01') { $('#fWhen').open = true; mark('fDay', true); $('#fErr').textContent = '운동한 날을 오늘이나 그 전 날짜로 골라 주세요.'; $('#fDay').focus(); return }
  const key = JSON.stringify(o); if (sure !== key && rankFit(o, kind === 'pushup' ? 'general' : S.fit.group).z >= 3) { sure = key; $('#fErr').textContent = `${brief(o)}, 아주 높은 기록이에요. 맞으면 한 번 더 눌러 주세요.`; return }
  sure = ''; const r = put(o, day); if (day === today()) done(r); else doneLate(r);
}
/* 지난 날짜로 넣은 뒤: 어느 날에 들어갔는지 알리고, 잘못 넣었으면 바로 뺄 수 있게 한다 */
function doneLate(r) {
  const { now: i, late, saved } = r;
  sheet(saved ? '지난 날 기록을 넣었어요' : '저장되지 않았어요', `<div class="done"><div class="win">${ico(PIC(i), 'huge')}<b>${dayText(i.d)}</b><strong>${nameOf(i)}</strong><small>${brief(i)}</small></div></div><p class="sub">${late ? '더 최근 기록이 있어서 지금 등수는 그대로예요. ' : ''}운동 달력에서 그날을 누르면 볼 수 있어요.</p><button type="button" class="lnk" id="fBack">잘못 넣었으면 빼기</button><div class="stick"><div class="btns two"><button type="button" class="btn2" id="fMore">이날 더 넣기</button><button type="button" class="btn" id="fDone">확인</button></div></div>`); ends();
  $('#fMore').onclick = () => openForm(i.d); $('#fBack').onclick = () => { undo(r); closeSheet(); toast('방금 넣은 기록을 뺐어요') };
}
