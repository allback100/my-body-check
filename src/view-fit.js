// '체력' 화면: 운동 기록 입력, 100명 중 순위, 일반/운동선수 비교
import * as C from './calc.js';
import { ico, ill } from './img.js';
import { detail } from './fit-detail.js';
import { sheet, closeSheet } from './ui.js';
import { $, n1, SEX, S, save, toast, josa, ageBand, num, field, choice, onChoice, val, mark, cleanFit, sameFit, today } from './state.js';

let kind = 'lift', lastEx = 'bench', lastType = 'treadmill', refresh = () => {};
export const initFit = f => { refresh = f };

function rankFit(i, group) {
  const m = S.me, b = { sex: m.sex, age: m.age, bw: m.kg, group };
  if (i.k === 'lift') return C.liftRank({ ...b, ex: i.ex, kg: i.kg, reps: i.reps, sets: i.sets, spare: C.SPARE.find(s => s[0] === i.spare)[2] });
  if (i.k === 'pushup') return C.pushupRank({ ...b, reps: i.reps });
  return C.cardioRank({ ...b, type: i.type, km: i.km, min: i.min, incline: i.inc, watts: i.watts, effort: C.EFFORT.find(s => s[0] === i.effort)[2] });
}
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
const CROWN = '<svg class="crown" viewBox="0 0 32 15" aria-hidden="true"><path d="M1 14 3 2l7 7 6-8 6 8 7-7 2 12z"/></svg>', PART = { upper: ['상체', 'muscle'], lower: ['하체', 'leg'], cardio: ['심폐', 'heart'] };
function podium(cats) {
  const L = [...cats].sort((x, y) => y.pct - x.pct), none = C.CATS.filter(([k]) => !cats.some(x => x.k === k)).map(([k]) => ({ k })), all = [...L, ...none];
  return `<ul class="podium">${[1, 0, 2].map(i => all[i]).map(x => { const [nm, pic] = PART[x.k];
    return x.rank ? `<li class="pd-${x.k}">${x === L[0] && L.length > 1 && x.rank < L[1].rank ? CROWN : ''}${ico(pic)}<div class="step" style="--h:${100 - x.rank}"><b>${x.rank}<small>등</small></b><span>${nm}</span><em>기록 ${x.n}개</em></div></li>`
      : `<li class="none">${ico(pic)}<button type="button" class="step" data-new="${x.k}" aria-label="${nm} 기록 넣기"><b>＋</b><span>${nm}</span><em>기록 넣기</em></button></li>` }).join('')}</ul>`;
}
/* 올라온 계단: 지난 등수들과 지금 등수(주황). 높을수록 앞선 등수 */
function stairs(i, now, g, max) {
  const L = [...past(i).slice(1 - max).map(x => rankFit(x, g).rank), now];
  return `<div class="stairs" role="img" aria-label="${L.length > 1 ? `지난 등수부터 ${L.map(r => r + '등').join(', ')}` : `${now}등`}">${L.map(r => `<span><b>${r}등</b><i style="--h:${100 - r}"></i></span>`).join('')}</div>`;
}
// 화면 맨 위의 큰 제목과 한 줄 설명
export function fitTitle() {
  const m = S.me, g = S.fit.group, o = fitReady() && C.overall(S.fit.items.map(i => rankFit(i, g)));
  return o ? [`100명 중 ${o.rank}등이에요`, `${ageBand(m.age)} ${SEX[m.sex]}${g === 'athlete' ? ' 운동선수' : ''} 100명과 견준 내 체력이에요.`] : ['내 체력은 몇 등일까요?', '드는 무게나 달린 시간 하나면 알 수 있어요.'];
}
export function renderFit() {
  const el = $('#p-fit'), m = S.me, g = S.fit.group;
  if (!fitReady()) return askProfile(el);
  const items = S.fit.items, res = items.map(i => rankFit(i, g)), o = C.overall(res);
  const people = `${ageBand(m.age)} ${SEX[m.sex]}${g === 'athlete' ? ' 운동선수' : ''}`;
  const grp = `<div class="set flat vs">${ico(g === 'general' ? 'people' : 'athletes', 'big')}<b>누구와 비교할까요?</b>${choice('gSel', [['general', '일반'], ['athlete', '운동선수']], g, '비교할 집단')}<p class="sub">${g === 'general' ? '체력 검사를 받은 일반 성인과 비교해요.' : '파워리프팅 대회 선수, 꾸준히 훈련하는 러너·사이클 선수와 비교해요. 국가대표만 모은 집단은 아니에요.'}</p></div>`;
  let h = '<div>';
  if (o) {
    const c = o.rank, other = C.overall(items.map(i => rankFit(i, g === 'general' ? 'athlete' : 'general'))), miss = C.CATS.filter(([k]) => !o.cats.some(x => x.k === k)).map(x => x[1]);
    h += `<div class="card rankc"><h2>내 체력 순위</h2><div class="rk">${ill('trophy')}<div><b class="rk-n">${c}<small>등</small></b><p class="sub">${people} 100명 중</p></div><span class="pill">${c < 100 ? `${100 - c}명보다 앞서요` : '이제 시작이에요'}</span></div>${podium(o.cats)}
    <p class="sub" style="margin-top:10px">${g === 'general' ? '운동선수와' : '일반인과'} 비교하면 ${other.rank}등이에요.</p>${tip(o, miss)}
    ${m.age < 20 ? '<p class="note">심폐 기준 자료가 20세부터라서 심폐는 20대와 비교했어요. 근력은 10대 기준이에요.</p>' : m.age >= 70 ? '<p class="note">이 나이대는 기준 자료의 사람 수가 적어서 오차가 커요.</p>' : ''}${grp}</div>`;
  } else h += `<div class="card"><div class="illrow"><div><h2>아직 기록이 없어요</h2><p class="sub">헬스장에서 드는 무게나 달린 시간을 하나만 넣어도 순위가 나와요.</p></div>${ico('dumbbell', 'huge')}</div><button type="button" class="btn" id="fAdd1">첫 운동 기록 넣기</button>${grp}</div>`;
  h += '</div><div>';
  if (o) {
    const order = items.map((_, n) => n).sort((x, y) => res[y].pct - res[x].pct || x - y);
    h += `<div class="card recs"><h2>기록별 순위${ico('cards')}</h2><p class="sub">${items.length > 1 ? '잘하는 순서예요. ' : ''}계단이 높을수록 앞선 등수예요.</p>${order.map((n, k) => { const i = items[n], r = res[n], [a, b] = describe(i, r), top = !k;
      return `<div class="rec${top ? ' best' : ''}">${top ? ill(PIC(i)) : `<span class="no">${ico(PIC(i))}<i>${k + 1}</i></span>`}<div class="rt">${top && items.length > 1 ? '<span class="pill">가장 잘해요</span>' : ''}<b>${a}</b>${top ? `<strong>${r.rank}<small>등</small></strong>` : ''}<p>${b.split(/\. |, (?:비교|일반)/)[0]}</p>${delta(i, g)}</div>${stairs(i, r.rank, g, top ? 5 : 3)}<details class="rec-d"><summary>자세히 보기</summary>${trend(i, g)}${detail(i, r, v => rankFit(v, g), m)}</details><button class="x" data-del="${n}" aria-label="${a} 기록 지우기">×</button></div>` }).join('')}${res.every(r => r.real) ? '' : '<p class="sub">직접 잰 자료가 없는 운동은 비슷한 운동에서 환산해서 오차가 더 커요. 자세히 보기에 적혀 있어요.</p>'}</div>`;
  }
  el.innerHTML = h + '</div>';
  onChoice('gSel', v => { S.fit.group = v; save(); renderFit() });
  $('#fAdd1')?.addEventListener('click', openFit);
  el.querySelectorAll('[data-new]').forEach(b => b.onclick = () => { const k = b.dataset.new; kind = k === 'cardio' ? 'cardio' : 'lift'; if (k === 'lower') lastEx = 'squat'; else if (k === 'upper') lastEx = 'bench'; openFit() });
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    // 최신 기록을 지우면 바로 앞 기록이 다시 순위에 쓰인다
    const [x] = items.splice(+b.dataset.del, 1), p = past(x).at(-1); if (p) { S.fit.log.splice(S.fit.log.lastIndexOf(p), 1); items.splice(+b.dataset.del, 0, p) }
    save(); renderFit(); toast(p ? '최신 기록을 지우고 이전 기록으로 되돌렸어요' : '기록을 지웠어요');
  });
}

// 기록 옆에 붙는 그림
const PIC = i => i.k === 'pushup' ? 'pushup' : i.k === 'lift' ? { bench: 'bench', shoulder: 'shoulder', curl: 'dumbbell', legpress: 'press', legpress45: 'press', squat: 'squat', deadlift: 'plates' }[i.ex] || (C.LIFTS[i.ex].g === 'up' ? 'muscle' : 'leg') : { treadmill: 'tread', run: 'run', walk: 'walk', bikein: 'spin', bikeout: 'bike' }[i.type];
/* 운동별 지난 기록 */
const past = i => S.fit.log.filter(x => sameFit(x, i));
const score = (i, g) => { const r = rankFit(i, g); return i.k === 'lift' ? [r.rm, 'kg', '1회 최대'] : i.k === 'pushup' ? [i.reps, '회', '횟수'] : [r.vo2, '', '심폐 점수'] };
const day = d => d ? d.slice(2).replaceAll('-', '.') : '';
function delta(i, g) {
  const p = past(i).at(-1); if (!p) return i.d ? `<p class="dl">${day(i.d)} 기록</p>` : '';
  const [a, u] = score(p, g), [b] = score(i, g), v = b - a, best = Math.max(...past(i).map(x => score(x, g)[0]));
  return `<p class="dl ${v > .05 ? 'up' : v < -.05 ? 'down' : ''}">${Math.abs(v) < .05 ? '지난번과 같아요' : `지난번보다 ${n1(Math.abs(v))}${u || '점'} ${v > 0 ? '올랐어요' : '내려갔어요'}`}${b > best + .05 ? ' · 최고 기록!' : ''}</p>`;
}
// 지난 기록까지 이은 작은 꺾은선
function trend(i, g) {
  const L = [...past(i), i]; if (L.length < 2) return ''; const v = L.map(x => score(x, g)[0]), [, u, name] = score(i, g), lo = Math.min(...v), hi = Math.max(...v), W = 300, H = 74, X = k => 8 + k / (L.length - 1) * (W - 16), Y = q => H - 12 - (hi > lo ? (q - lo) / (hi - lo) : .5) * (H - 26);
  return `<div class="trend"><p class="sub">${name} 변화 (${L.length}번)</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${name} ${v.map(q => n1(q) + u).join(', ')}"><path d="M${v.map((q, k) => `${X(k).toFixed(1)} ${Y(q).toFixed(1)}`).join('L')}" fill="none" stroke="var(--navy)" stroke-width="2.5" stroke-linejoin="round"/>${v.map((q, k) => `<circle cx="${X(k)}" cy="${Y(q)}" r="${k === v.length - 1 ? 5.5 : 3.5}" fill="${k === v.length - 1 ? 'var(--me)' : 'var(--navy)'}" stroke="var(--card)" stroke-width="1.5"/>`).join('')}</svg><div class="tl-e"><span>${day(L[0].d) || '처음'} <b>${n1(v[0])}${u}</b></span><span>${day(i.d) || '지금'} <b>${n1(v.at(-1))}${u}</b></span></div></div>`;
}
// 무엇을 하면 순위가 가장 잘 오르는지
function tip(o, miss) {
  if (miss.length) return `<p class="note">${miss.join(', ')} 기록을 더하면 전체 순위가 더 정확해져요.</p>`;
  const w = o.cats.reduce((a, b) => b.rank > a.rank ? b : a), b = o.cats.reduce((a, b) => b.rank < a.rank ? b : a); if (w.rank - b.rank < 10) return '<p class="note">상체, 하체, 심폐가 고르게 좋아요. 지금처럼 이어 가세요.</p>';
  return `<p class="note"><b>${w.name}</b>이 가장 뒤처져 있어요(${w.rank}등). 이쪽을 먼저 올리면 전체 순위가 가장 빨리 올라요.</p>`;
}

export function openFit() {
  allEx = false;
  sheet('운동 기록 넣기', `<form id="ff" novalidate>${choice('fKind', [['lift', '근력 기구'], ['cardio', '유산소'], ['pushup', '팔굽혀펴기']], kind, '운동 종류')}<div id="fFields"></div><p class="err" id="fErr" role="alert"></p><button class="btn">기록 넣기</button></form>`);
  onChoice('fKind', v => { kind = v; drawFields() }); drawFields(); $('#ff').addEventListener('submit', add);
}
function done(i, was) {
  const g = S.fit.group, r = rankFit(i, g), [nm] = describe(i, r);
  sheet('기록을 넣었어요', `<div class="done">${ico(PIC(i), 'huge')}<p class="fd-t"><b>${nm}</b> <span>${r.rank}등</span></p>${was ? delta(i, g) + trend(i, g) : ''}${detail(i, r, v => rankFit(v, g), S.me)}</div><div class="btns two"><button type="button" class="btn2" id="fMore">하나 더 넣기</button><button type="button" class="btn" id="fDone">확인</button></div>`);
  $('#fMore').onclick = openFit; $('#fDone').onclick = closeSheet;
}
export const fitReady = () => S.me.age != null && S.me.kg != null && S.me.age >= 14;

/* ---------- 기록 넣기 창: 그림으로 고르고 −, ＋ 로 숫자를 맞춘다 ---------- */
const FIRST = ['bench', 'squat', 'legpress', 'shoulder', 'curl', 'deadlift', 'lat'], SHOW = 7;
let spare = '1', effort = '2', allEx = false;
// 해 본 운동이 앞에 온다(최근에 한 것부터)
function exOrder() {
  const used = [...S.fit.log, ...S.fit.items].filter(i => i.k === 'lift').sort((a, b) => (b.d || '').localeCompare(a.d || '')).map(i => i.ex);
  return [...new Set([...used, ...FIRST, ...Object.keys(C.LIFTS)])];
}
const tile = (v, name, pic, on) => `<button type="button" class="tile" data-v="${v}" aria-pressed="${on}">${ico(pic)}<b>${name.replace(/ (\(.+\))/, ' <small>$1</small>')}</b></button>`;
function exTiles() {
  const L = exOrder(); if (L.indexOf(lastEx) >= SHOW) allEx = true; const show = allEx ? L : L.slice(0, SHOW);
  return show.map(k => tile(k, C.LIFTS[k].name, PIC({ k: 'lift', ex: k }), k === lastEx)).join('') + (allEx ? '' : `<button type="button" class="tile more" id="exMore"><i>＋</i><b>${L.length - SHOW}개 더</b></button>`);
}
// [한 번에 바뀌는 양, 가장 작은 값, 가장 큰 값, 빈칸에서 누르면 들어가는 값]
const STEP = { lkg: [2.5, 1, 600, 20], reps: [1, 1, 50, 10], sets: [1, 1, 20, 3], km: [.5, .2, 300, 3], min: [1, 1, 1000, 30], inc: [.5, 0, 30, 1], watts: [5, 10, 600, 100] };
const stepper = (id, label, unit, v, x = '') => `<div class="stp ${x}"><span id="${id}L">${label}</span><div><button type="button" data-by="-1" data-for="${id}" aria-label="${label} 줄이기">−</button><label class="in"><input id="${id}" inputmode="decimal" autocomplete="off" placeholder="0" value="${v ?? ''}" aria-labelledby="${id}L"><em>${unit}</em></label><button type="button" data-by="1" data-for="${id}" aria-label="${label} 늘리기">＋</button></div></div>`;
// 숫자 칸의 폭을 글자 수에 맞춰 숫자와 단위가 붙어 보이게 한다
const fitWidth = e => e.style.setProperty('--n', Math.max(1, e.value.length));
function put(id, v) { const e = $('#' + id); if (!e) return; e.value = v ?? ''; mark(id, false); fitWidth(e) }
function bump(b) {
  const id = b.dataset.for, up = +b.dataset.by, [by, lo, hi, from] = STEP[id], t = val(id), v = Number(t), top = kind === 'pushup' ? 200 : hi;
  // 20kg 까지는 1kg 씩 바꾼다
  const d = id === 'lkg' && (up > 0 ? v < 20 : v <= 20) ? 1 : by;
  put(id, t === '' || !Number.isFinite(v) ? from : C.clamp(Math.round((v + up * d) * 100) / 100, lo, top)); $('#' + id).dataset.own = 1;
}
function bindSteps(el) {
  let wait = 0, held = false; const stop = () => { clearTimeout(wait); clearInterval(wait) };
  el.querySelectorAll('.stp button').forEach(b => {
    b.onclick = () => { if (held) { held = false; return } bump(b) };
    b.onpointerdown = () => { held = false; stop(); wait = setTimeout(() => { held = true; wait = setInterval(() => b.isConnected ? bump(b) : stop(), 90) }, 450) }; // 길게 누르면 계속 바뀐다
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.oncontextmenu = e => e.preventDefault();
  });
  el.querySelectorAll('.stp input').forEach(e => { fitWidth(e); e.oninput = () => { e.dataset.own = 1; mark(e.id, false); fitWidth(e) } });
}
// 얼굴 네 개로 고르기. [값, 큰 말, 작은 말]
const FACES = ['M8 17q4-4 8 0', 'M8 16h8', 'M8 15q4 3 8 0', 'M7 14q5 6 10 0'];
const faces = (id, title, sub, L, on) => `<div class="q4"><b id="${id}T">${title}</b><p class="sub">${sub}</p><div class="faces" id="${id}" role="group" aria-labelledby="${id}T">${L.map(([v, t, d], k) => `<button type="button" data-v="${v}" aria-pressed="${v === on}"><svg class="f${k}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M8.6 10v.01M15.4 10v.01${FACES[k]}"/></svg><b>${t}</b>${d ? `<small>${d}</small>` : ''}</button>`).join('')}</div></div>`;
const LEFT = { 0: '없어요', 1: '조금', 3: '꽤', 5: '많이' };
const lastOf = i => S.fit.items.find(x => sameFit(x, i));

function drawFields() {
  const el = $('#fFields'); $('#fErr').textContent = ''; spare = '1'; effort = '2';
  if (kind === 'lift') {
    el.innerHTML = `<div class="tiles" id="ex" role="group" aria-label="기구">${exTiles()}</div><p class="sub ex-h" id="exHint"></p><div class="stps">${stepper('lkg', '무게', 'kg', '', 'wide')}${stepper('reps', '횟수', '회', '')}${stepper('sets', '세트', '세트', '3')}</div>${faces('spare', '힘이 얼마나 남았나요?', '다 하고 나서 몇 번 더 할 수 있었을지 골라 주세요. 10번 하고 2번 더 할 수 있었다면 <i>‘조금’이에요.</i>', C.SPARE.map(([v, t]) => [v, LEFT[v], t]), spare)}`;
    // 고른 운동의 지난 기록을 채운다. 직접 넣은 숫자는 그대로 둔다
    const pick = () => {
      const t = C.LIFTS[lastEx].hint, p = lastOf({ k: 'lift', ex: lastEx }), free = id => !$('#' + id).dataset.own;
      $('#exHint').innerHTML = [p && `지난번 ${n1(p.kg)}kg ${p.reps}회 ${p.sets}세트`, t].filter(Boolean).map(x => `<span>${x}</span>`).join(''); $('#exHint').hidden = !p && !t;
      if (free('lkg')) put('lkg', p?.kg); if (free('reps')) put('reps', p?.reps); if (free('sets')) put('sets', p?.sets ?? 3);
    };
    const tap = () => { onChoice('ex', v => { if (!v) return; lastEx = v; pick() }); if ($('#exMore')) $('#exMore').onclick = e => { e.stopPropagation(); allEx = true; $('#ex').innerHTML = exTiles(); $('#ex').children[SHOW].focus() } };
    tap(); bindSteps(el); pick(); onChoice('spare', v => { spare = v });
  } else if (kind === 'pushup') {
    const p = lastOf({ k: 'pushup' });
    el.innerHTML = `<div class="exr" style="margin:12px 0">${ico('pushup', 'big')}<p class="sub">쉬지 않고 한 번에 할 수 있는 최대 횟수를 넣으세요.${S.me.sex === 'F' ? ' 여성 기준 자료는 무릎을 대고 하는 자세예요.' : ''}</p></div>${p ? `<p class="sub ex-h"><span>지난번 ${p.reps}회</span></p>` : ''}<div class="stps">${stepper('reps', '횟수', '회', p?.reps, 'wide')}</div>`;
    bindSteps(el);
  } else {
    const bike = lastType.startsWith('bike'), indoor = lastType === 'bikein', slope = lastType === 'treadmill' || lastType === 'walk', p = lastOf({ k: 'cardio', type: lastType });
    el.innerHTML = `<div class="tiles t5" id="ctype" role="group" aria-label="종류">${Object.entries(C.CARDIO).map(([k, t]) => tile(k, t, PIC({ k: 'cardio', type: k }), k === lastType)).join('')}</div>${p ? `<p class="sub ex-h"><span>지난번 ${p.km ? `${n1(p.km, 2)}km ` : ''}${n1(p.min)}분</span></p>` : ''}<div class="stps">${stepper('km', indoor ? '표시된 거리 (선택)' : '거리', 'km', p?.km, 'wide')}${stepper('min', '걸린 시간', '분', p?.min, 'wide')}${slope ? stepper('inc', '경사 (선택)', '%', p?.inc || '', 'wide') : ''}${bike ? stepper('watts', indoor ? '평균 파워' : '평균 파워 (선택)', 'W', p?.watts, 'wide') : ''}</div>${bike ? `<p class="sub">${indoor ? '기구마다 거리 계산이 달라서 파워(W)를 넣으면 훨씬 정확해요.' : '파워를 모르면 평지, 바람 없는 날로 보고 계산해요.'}</p>` : ''}${faces('eff', '얼마나 힘들었나요?', '끝났을 때 느낌으로 골라 주세요.', C.EFFORT, effort).replace(/<small>[^<]*<\/small>/g, '')}`;
    onChoice('ctype', v => { if (v === lastType) return; lastType = v; drawFields(); $(`#ctype [data-v=${v}]`).focus() }); bindSteps(el); onChoice('eff', v => { effort = v });
  }
}

class Invalid extends Error {}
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
  // 같은 운동은 최신 기록 하나만 순위에 쓰고, 이전 것은 지난 기록으로 옮긴다
  const items = S.fit.items, j = items.findIndex(i => sameFit(i, o)), was = j >= 0 ? items.splice(j, 1)[0] : null, now = cleanFit({ ...o, d: today() });
  if (was && was.d !== now.d) S.fit.log.push(was);
  items.unshift(now); save(); renderFit(); done(now, was);
}
