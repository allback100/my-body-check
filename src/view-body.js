// '내 몸' 화면: 3D 무대, 부위별 비교, 인바디 입력
import b64 from './data/body.b64.js';
import { loadBody, solveBody, smooth } from './mesh.js';
import { Stage } from './stage.js';
import { faceTone, faceStyle, faceMap, faceSheet, faceOld, facePic, finishing } from './face.js';
import { sheet, closeSheet } from './ui.js';
import { openBig, bigOpen, placeBig, redrawBig, partAt } from './view-big.js';
import * as C from './calc.js';
import { readSheet } from './ocr.js';
import { foundNames } from './sheet.js';
import { openMix } from './view-mix.js';
import { $, n1, SEX, S, save, ready, toast, josa, ageBand, num, LIM, SEGLIM, field, choice, onChoice, val, mark, today, DATE, putHist, syncMe, guessed, daysSince, addDays, adultName, dateField, dateVal, bindDate } from './state.js';
import { renderHist, bindHist, initHist } from './view-hist.js';
import { initWeight, openWeight } from './view-weight.js';
import { weekWt } from './weight.js';
import { climb } from './climb.js';
import { stepper, bindSteps, putStep } from './step.js';
import { ico, ill, bi, IMG, WHO, GO } from './img.js';
import { bodyCard } from './view-card.js';
import { parts, partCard, labels, lines, measure, farthest, cmpText } from './view-parts.js';

const PALS = {
  light: { '-2': '#1b64be', '-1': '#84b9f3', 0: '#c4ccd1', 1: '#f9b48d', 2: '#e0621f' },
  dark: { '-2': '#3b86e0', '-1': '#9cc7f5', 0: '#c4ccd1', 1: '#f9bd9b', 2: '#ee7230' },
};
let PAL = PALS.light;
const SAMPLE = { sex: 'M', age: 35, cm: 174, kg: 78, pbf: 24, smm: 33.1, seg: { lean: { la: 3.0, ra: 3.5, tr: 26.1, ll: 8.6, rl: 9.0 }, fat: { la: 1.3, ra: 1.2, tr: 10.4, ll: 2.7, rl: 2.6 } } };
let stage, B, mode = 'look', was = '', seg = null, refresh = () => {}, menu = 'sum', at = null, preview = null, editing = false, fmap = null, playing = 0;
export const stageOn = () => !!stage;
export const resizeStage = () => { layFacts(); laySegs(); stage?.size() };
const dot = d => d.replaceAll('-', '.');
const hasSeg = t => C.SEGS.some(([k]) => S.me.seg[t][k]), anySeg = () => hasSeg('lean') || hasSeg('fat');
const showMode = () => { for (const x of $('#paint').children) x.setAttribute('aria-pressed', x.dataset.v === mode) };

/* 몸 타임머신: 지난 기록 → 지금 → 목표를 한 줄로 늘어놓고, 고른 때의 몸을 3D 로 보여 준다 */
function moments() {
  if (!ready()) return [];
  // 인바디 뒤에 체중만 쟀으면 마지막 인바디도 지난 기록이다
  const past = (guessed() ? S.hist : S.hist.slice(0, -1)).map(({ d, ...m }) => ({ t: dot(d), m, past: true })), out = [...past, { t: '지금', m: S.me, now: true }];
  if (S.goal && S.me.age >= 19) out.push({ t: '목표', m: C.goalBody(S.me, S.goal), goal: true });
  return out;
}
const nowAt = L => L.findIndex(x => x.now);

const memo = new Map();
const solved = p => { const k = JSON.stringify(p); let P = memo.get(k); if (!P) { P = solveBody(B, p).P; memo.set(k, P); if (memo.size > 24) memo.delete(memo.keys().next().value) } return P };
// 내 몸과 같은 키 평균 몸(평균은 필요할 때만 계산)
function shapes(m, r, boost = 1) {
  const minor = m.age < 18, female = m.sex === 'F', top = m.cm / 10, e = r.expect;
  const me = { P: solved(C.bodyShape(m, r, boost)), minor, female, arms: Math.round(33 - 11 * smooth(24, 32, r.bmi)), top, style: faceStyle() };
  return [me, () => ({ P: solved({ sex: m.sex, age: m.age, cm: m.cm, kg: e.kg, fatPct: e.fat / e.kg * 100, muscleZ: 0 }), minor, female, avg: true, arms: 31, top })];
}
const shownBody = () => ready() ? S.me : { sex: trySex || S.me.sex, age: 35, ...((trySex || S.me.sex) === 'F' ? { cm: 161, kg: 57, pbf: 29 } : { cm: 174, kg: 72, pbf: 22 }) };

// 크게 보기 화면이 쓰는 값: 지금 보고 있는 때의 몸과 비교 결과
const seenNow = () => { const L = moments(), x = ready() && at != null && L[at]; return x && !x.now ? x : null };
const big = part => {
  if (!stage || !stage.bodies.length) return; stop();
  openBig({ B, stage: () => stage, mode: () => mode, setMode, redraw: () => { drawBody(); placeTags() }, cmp: cmpText, avg: () => { const m = seenNow()?.m || S.me; return shapes(m, C.body(m))[1]() },
    info: () => { if (!ready()) return null; const x = seenNow(), m = x?.m || S.me; return { m, r: C.body(m), title: x ? `${x.t}의 몸` : '' } } }, part);
};
export function drawBody(morph) {
  if (!stage) return;
  if (menu === 'part' && !bigOpen()) partMode();
  const { shown } = window.AppSettings.get(), known = ready(), L = moments();
  PAL = PALS[shown]; stage.theme(shown); stage.setTone(fmap?.tone || faceTone()); stage.setFace(fmap);
  const cur = known && at != null && L[at] && !L[at].now ? L[at] : null, goal = known && menu === 'goal' && preview && !bigOpen();
  // 변화 화면에서 막대가 '지금'에 있으면 처음 잰 몸과 지금 몸을 나란히 세운다
  const pair = known && !cur && !goal && menu === 'hist' && L.length > 1 && L[0].past && !$('#cmp').checked && !bigOpen();
  const m = cur && !goal ? cur.m : shownBody(), r = C.body(m), whole = mode === 'lean' ? r.lean : r.fatty;
  const colors = r => mode !== 'look' && known ? ['tr', 'la', 'ra', 'll', 'rl'].map(k => PAL[(r.seg[k][mode] || (mode === 'lean' ? r.lean : r.fatty)).level]).concat(0) : null;
  const paint = mode !== 'look' && known ? ['tr', 'la', 'ra', 'll', 'rl'].map(k => PAL[(r.seg[k][mode] || whole).level]).concat(0) : null;
  const [me, avg] = shapes(m, r, menu === 'part' && $('#boost').checked && !bigOpen() ? 3 : 1), list = [{ ...me, paint }];
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; let names = ['나'];
  if (goal) { const g = C.goalBody(S.me, preview), q = C.body(g); list.push({ ...shapes(g, q)[0], paint: colors(q) }); names = ['지금', '목표'] }
  else if (pair) { const f = L[0].m, q = C.body(f), d = m.kg - f.kg; list.unshift({ ...shapes(f, q)[0], paint: colors(q) }); names = [`${$('#stage').clientWidth < 21 * rem ? '처음' : L[0].t}\n${n1(f.kg)}kg`, `지금\n${n1(m.kg)}kg`, Math.abs(d) < .05 ? '체중 그대로' : `${d > 0 ? '+' : '−'}${n1(Math.abs(d))}kg`] }
  else if ($('#cmp').checked && !bigOpen()) { list.unshift({ ...avg(), paint: paint && [...Array(5).fill(PAL[0]), 0] }); names = ['평균', cur ? cur.t : '나'] }
  if (!bigOpen()) stage.pad = (goal ? [2.5, 1.8] : pair ? [6.6, 3.8] : !known ? [1.2, 3.8] : names[1] ? [5.3, 3.8] : [4.5, 3.8]).map(v => v * rem); // 위아래로 비워 둘 폭(px): 색칠 단추·이름표, 아래 보기 단추 자리
  stage.set(list, morph && !bigOpen());
  putTags(known ? (goal ? C.body(C.goalBody(S.me, preview)) : r) : null, me.top, names);
  stageCap(); facts(cur, m, r, goal || list.length > 1); segs(r, goal || list.length > 1);
  $('#stage').classList.toggle('two', list.length > 1); $('#bigGo').hidden = !!goal; redrawBig();
}
/* 몸 옆 숫자 카드. 자리를 먼저 떼어 놓고 3D 몸이 남은 자리에 맞춰 서므로 폭이 좁아도 몸을 가리지 않는다.
   side2: 양옆에 두 개씩, side1: 오른쪽에 한 줄로(접은 폰), under: 둘 다 좁으면 3D 아래로 */
function facts(cur, m, r, off) {
  const el = $('#facts'); if (bigOpen()) return;
  if (!ready() || off || mode !== 'look' || stage?.toFz) { el.hidden = true; el.textContent = ''; return layFacts() }
  const L = moments(), i = cur ? L.indexOf(cur) : nowAt(L), p = L[i - 1]?.m, est = !cur && guessed(), kid = m.age < 19, fat = x => x.kg * x.pbf / 100;
  const gap = (v, good) => p == null ? '' : Math.abs(v) < .05 ? '<em class="df">그대로</em>' : `<em class="df${good ? v * good > 0 ? ' up' : ' down' : ''}">${v > 0 ? '▲' : '▼'} ${n1(Math.abs(v))}</em>`;
  const card = (t, v, u, more, rank) => `<div><dt>${t}${rank ? ` <i>${rank}등</i>` : ''}</dt><dd><b>${v}<small>${u}</small></b>${more}</dd></div>`, b = [[18.5, 'low'], [23, 'ok'], [25, 'mid'], [1e9, 'high']].find(z => r.bmi < z[0])[1];
  el.innerHTML = card('체중', n1(m.kg), 'kg', p ? gap(m.kg - p.kg) : '') + card('BMI', n1(r.bmi), '', kid ? '' : `<em class="df b-${b}">${bmiText(r.bmi)}</em>`)
    + card('제지방', n1(r.ffm), 'kg', est ? '<em class="df">어림값</em>' : p ? gap(r.ffm - (p.kg - fat(p)), 1) : '', r.lean.rank) + card('지방', n1(r.fat), 'kg', est ? '<em class="df">어림값</em>' : p ? gap(r.fat - fat(p), -1) : '', r.fatty.rank);
  el.hidden = false; layFacts();
}
/* 부위별: 몸 양옆에 다섯 부위의 kg 을 적고 선으로 잇는다. 누르면 그 부위 설명이 바뀐다. 좁은 화면이나 둘을 견줄 때는 3D 아래로 */
function segs(r, off) {
  const el = $('#segs'); if (bigOpen()) return;
  if (menu !== 'part' || !ready() || mode === 'look' || !hasSeg(mode) || stage?.toFz) { el.hidden = true; el.textContent = ''; $('#segL').textContent = ''; return laySegs() }
  if (!r.seg[seg]?.[mode]) seg = farthest(r, mode);
  el.innerHTML = labels(r, mode, seg); el.dataset.off = off ? 1 : ''; el.hidden = false; laySegs();
}
// 이름표 줄이 닿을 자리: 색칠 이름표용 자리(몸 옆)에서 팔과 허벅지 위로 옮긴다
const PIN = { la: [-1.3, .2, .3], ra: [1.3, .2, .3], ll: [-1.6, 1.3, .6], rl: [1.6, 1.3, .6], tr: [0, 0, 0] };
function laySegs() {
  const el = $('#segs'), box = $('#stage'); if (!stage || bigOpen() || el.hidden) return;
  if (el.parentNode !== box) box.insertBefore(el, $('#views'));
  const W = box.clientWidth, H = box.clientHeight, top = $('#paint').offsetTop + $('#paint').offsetHeight + 8, room = $('#views').offsetTop - top - 4, need = Math.min(W * .62, (H - stage.pad[0] - stage.pad[1]) * .38);
  el.style.cssText = `top:${top}px;height:${room}px`;
  for (const c of el.dataset.off ? [] : ['side', 'side slim']) {
    el.className = 'segs ' + c; const B = [...el.children], w = Math.max(...B.map(x => x.offsetWidth)) + 17;
    if (W - w * 2 >= need * .85 && Math.max(...B.map(x => x.offsetHeight)) * 3 + 12 <= room) { stage.side = [w, w]; measure(el); stage.dirty = true; return }
  }
  el.className = 'segs under'; el.style.cssText = ''; box.after(el); stage.side = [0, 0]; stage.dirty = true;
}
// 부위별 메뉴에서는 모습 대신 근육이나 지방을 색으로 보여 준다
function partMode() { if (mode === 'look' && anySeg()) { mode = hasSeg('lean') ? 'lean' : 'fat'; showMode() } }
function pickSeg(k) { seg = k; for (const b of $('#segs').children) b.setAttribute('aria-pressed', b.dataset.seg === k); measure($('#segs')); stage && (stage.dirty = true); partOut() }
// 고른 부위 설명만 다시 쓴다
function partOut() { const el = $('#pDet'); if (!el) return; const r = C.body(S.me), m = mode === 'look' ? hasSeg('lean') ? 'lean' : 'fat' : mode; if (!r.seg[seg]?.[m]) seg = farthest(r, m); el.outerHTML = partCard(r, seg, m); $('#pDet [data-add]')?.addEventListener('click', openSegs) }
const openSegs = () => { openForm(); const f = $('#bSegs'); if (f) { f.open = true; f.scrollIntoView({ block: 'start' }) } };
function layFacts() {
  const el = $('#facts'), box = $('#stage'); if (!stage || bigOpen()) return;
  if (el.hidden) { stage.side = [0, 0]; stage.dirty = true; return }
  if (el.parentNode !== box) box.insertBefore(el, $('#views'));
  const W = box.clientWidth, H = box.clientHeight, top = $('#paint').offsetTop + $('#paint').offsetHeight + 8, foot = H - $('#views').offsetTop + 4, need = Math.min(W * .62, (H - stage.pad[0] - stage.pad[1]) * .38); // need: 몸이 제 크기로 설 때의 폭
  el.style.top = top + 'px';
  const width = c => { el.className = 'facts ' + c; return Math.max(...[...el.children].map(x => x.offsetWidth)) + 14 };
  let w = width('side2');
  if (W - w * 2 >= need && el.offsetHeight <= H - top - foot) stage.side = [w, w];
  else {
    w = width('side1'); if (el.offsetHeight > H - top - foot) w = width('side1 slim');
    if (W - w >= need * .8 && el.offsetHeight <= H - top - foot) stage.side = [0, w];
    else { el.className = 'facts under'; el.style.top = ''; box.after(el); stage.side = [0, 0] }
  }
  stage.dirty = true;
}
export function stageCap() { const t = !ready() ? '입력 전이라 평균 체형이에요' : finishing() ? '얼굴을 더 또렷하게 다듬는 중이에요' : ''; $('#stageCap').textContent = t; $('#vHint').hidden = !!t || !!stage?.toFz }
export async function loadFace(zoom) { const f = S.face; let m = null; try { m = await faceMap() } catch { /* 얼굴 없이 보여 준다 */ } if (S.face !== f) return; fmap = m; // 기다리는 사이 다른 사람으로 바뀌었으면 버린다
  if (zoom && stage) { if (menu === 'goal') menuTo('sum'); stage.view(0); look(true) } drawBody() }
// 얼굴 가까이 보기
function look(on) { const was = !!stage?.toFz; stage?.face(on); $('#vFace').hidden = !on; $('#vTurn').hidden = !!on; if (was !== !!on && stage?.bodies.length) drawBody(); else stageCap() }

function timeline() {
  const L = moments(), box = $('#time'); stop();
  if (L.length < 2 || menu !== 'hist') { box.hidden = true; box.textContent = ''; at = null; return }
  if (at == null || !L[at]) at = nowAt(L);
  box.hidden = false;
  box.innerHTML = `<button type="button" class="tl-play" id="tlPlay" aria-label="처음부터 변하는 모습 보기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button><div class="tl-m"><p id="tlT" role="status"></p><input type="range" id="tlR" min="0" max="${L.length - 1}" step="1" value="${at}" aria-label="몸 타임머신. 지난 기록부터 ${S.goal ? '목표' : '지금'}까지"><div class="tl-e"><span>${L[0].t}</span><span>${L.at(-1).t}</span></div></div>`;
  $('#tlR').oninput = e => { stop(); go(+e.target.value) }; $('#tlPlay').onclick = play; label();
}
function label() {
  const L = moments(), x = L[at], n = S.me, el = $('#tlT'); if (!x || !el) return;
  const d = x.m.kg - n.kg, f = x.m.pbf - n.pbf, sg = v => `${v > 0 ? '+' : '−'}${n1(Math.abs(v))}`;
  el.innerHTML = `<b>${x.now ? '지금' : x.t}</b> ${n1(x.m.kg)}kg · ${n1(x.m.pbf)}%${x.now ? '' : ` <span>지금과 ${Math.abs(d) < .05 ? '체중 같음' : sg(d) + 'kg'}${Math.abs(f) < .05 ? '' : ', ' + sg(f) + '%p'}</span>`}`;
  $('#tlR').setAttribute('aria-valuetext', el.textContent);
}
function go(i) { if (i === at) return; at = i; $('#tlR').value = i; label(); drawBody(true) }
function stop() { clearTimeout(playing); playing = 0 }
function play() { const L = moments(); stop(); look(false); go(0); const step = () => { if (at >= L.length - 1 || !$('#tlR')) return stop(); go(at + 1); playing = setTimeout(step, 1000) }; playing = setTimeout(step, 900) }
const showAt = i => { at = i; menuTo('hist'); scrollTo({ top: 0, behavior: 'smooth' }) };

let tagList = [];
function putTags(r, H, names) {
  const count = Math.min(2, names.length); // 셋째 이름은 두 몸 사이의 차이라 몸 수에 넣지 않는다
  const box = $('#tags'); box.textContent = ''; $('#vHint').style.visibility = ''; tagList = [];
  const add = (text, pos, body, title, mid) => { const e = document.createElement('span'); e.className = mid ? 'tag mid' : title ? 'tag ttl' : 'tag'; e.textContent = text; e.style.left = '50%'; e.style.opacity = 0; box.append(e); tagList.push({ e, pos, body, title, mid }) };
  if (count > 1) { add(names[0], [0, H + .1, 0], 0, 1); add(names[1], [0, H + .1, 0], 1, 1); if (names[2]) add(names[2], [0, H * .93, 0], 0, 1, 1) }
  if (mode !== 'look' && r && !(menu === 'part' && !bigOpen())) for (const [k, name] of C.SEGS) { const o = r.seg[k][mode]; if (o) add(`${name} ${C.LEVEL_TEXT[o.level]}`, stage.bodies[count - 1].at[k], count - 1) }
  stage.dirty = true;
}
function placeTags() {
  const W = stage.el.clientWidth, box = [];
  for (const t of tagList) {
    const q = stage.anchor(...t.pos, t.body); if (!q) continue;
    // 바뀐 무게는 두 사람 머리 사이에. 좁아서 얼굴을 가리면 맨 아래 도움말 자리에 둔다
    if (t.mid) { const x = stage.anchor(...t.pos, 1)[0], low = Math.abs(x - q[0]) < t.e.offsetWidth + 44 * (stage.el.clientHeight - stage.pad[0] - stage.pad[1]) / 290, v = $('#views'); q[0] = (q[0] + x) / 2; if (low) { q[0] = W / 2; q[1] = v.offsetTop + v.offsetHeight / 2 } $('#vHint').style.visibility = low ? 'hidden' : '' }
    const half = t.e.offsetWidth / 2 + 4;
    t.e.style.left = C.clamp(q[0], half, W - half) + 'px'; t.e.style.top = q[1] + 'px';
    const on = !(stage.fz > .5) && (t.title || q[2] > -2.8); t.e.style.opacity = on ? 1 : 0; // 몸 뒤로 돌아간 부위 이름은 숨긴다
    if (on && !t.title) box.push({ e: t.e, x: C.clamp(q[0], half, W - half), y: q[1], w: half * 2 - 4, h: t.e.offsetHeight + 2 });
  }
  // 글자가 커서 이름표가 겹치면 아래 것을 내린다
  box.sort((a, b) => a.y - b.y).forEach((b, i) => { for (const a of box.slice(0, i)) if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && b.y - a.y < (a.h + b.h) / 2) { b.y = a.y + (a.h + b.h) / 2; b.e.style.top = b.y + 'px' } });
}

const segRows = (r, m) => `<div class="rows">${C.SEGS.filter(([k]) => r.seg[k][m]).map(([k, name]) => {
  const o = r.seg[k][m], w = C.clamp((o.ratio - 1) / (m === 'lean' ? .4 : 1) * 50, -50, 50);
  return `<div class="row"><div class="row-h"><b>${name}</b><span>${cmpText(o)}</span></div><div class="bar"><i style="left:${w < 0 ? 50 + w : 50}%;width:${Math.max(Math.abs(w), .8)}%;background:${PAL[o.level]}"></i></div><small><span>내 ${n1(o.kg, 2)}kg, 평균 ${n1(o.avg, 2)}kg</span><span>${C.LEVEL_TEXT[o.level]}, 많은 순 ${o.rank}등</span></small></div>`;
}).join('')}</div>`;
const legend = () => `<div class="legend">${[-2, -1, 0, 1, 2].map(l => `<span><i style="background:${PAL[l]}"></i>${C.LEVEL_TEXT[l]}</span>`).join('')}</div>`;

function headline(r) {
  const L = Math.sign(r.lean.level), F = Math.sign(r.fatty.level);
  return {
    '1,1': '근육도 많고 지방도 많은 몸이에요', '1,0': '근육이 많고 지방은 보통인 몸이에요', '1,-1': '근육이 많고 지방은 적은 몸이에요',
    '0,1': '근육은 보통이고 지방이 많은 몸이에요', '0,0': '근육도 지방도 보통인 몸이에요', '0,-1': '근육은 보통이고 지방이 적은 몸이에요',
    '-1,1': '근육이 적고 지방이 많은 몸이에요', '-1,0': '근육이 적고 지방은 보통인 몸이에요', '-1,-1': '근육도 지방도 적은 몸이에요',
  }[`${L},${F}`];
}
const bmiText = b => b < 18.5 ? '저체중' : b < 23 ? '정상' : b < 25 ? '비만 전 단계' : '비만';

const XI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const MENU = [['sum', '요약'], ['part', '부위별'], ['hist', '변화'], ['goal', '목표']];
export function renderBody() {
  remind($('#remB'));
  const has = ready();
  $('#p-body').classList.toggle('empty', !has); $('#p-body').classList.toggle('goal', has && menu === 'goal' && S.me.age >= 19); $('#bMenu').hidden = !has;
  const goal = has && menu === 'goal' && S.me.age >= 19; if (menu === 'goal' && !S.goal) editing = true;
  $('#p-body').classList.toggle('edit', goal && editing); $('#bodyOut').after($('#opts'));
  $('#boostL').hidden = menu !== 'part' || !anySeg(); if (has && menu === 'part') partMode(); $('#paint [data-v=look]').hidden = has && menu === 'part' && anySeg();
  if (!has) { $('#bodyOut').innerHTML = ''; timeline(); return }
  $('#bodyForm').textContent = '';
  PAL = PALS[window.AppSettings.get().shown];
  for (const b of $('#bMenu').children) b.setAttribute('aria-pressed', b.dataset.v === menu);
  timeline();
  const m = S.me, r = C.body(m), el = $('#bodyOut');
  if (menu === 'sum') { const T = talk(m, r); el.innerHTML = (T.length ? lead(T[0]) : '') + summary(m, r) + coach(T.slice(1)); el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => coachGo(b.dataset.go)); $('#bCard').onclick = bodyCard; }
  else if (menu === 'part') partView(r, el)
  else if (menu === 'hist') { el.innerHTML = renderHist(); bindHist() }
  else goalView(m, r);
}
// 화면 맨 위의 큰 제목과 한 줄 설명
export const bodyTitle = () => ready() ? [headline(C.body(S.me)), `${S.adult ? `${adultName()}님의 몸이에요. ` : ''}${ageBand(S.me.age)} ${SEX[S.me.sex]} 기준으로 어림했어요. 등수는 많은 순이에요.`] : ['내 몸을 3D로 만나요', '편한 방법을 하나 골라 주세요.'];
export function menuTo(v) {
  const old = menu; menu = v; if (v === 'part' && old !== v) was = mode; else if (old === 'part' && v !== old) { mode = was || 'look'; showMode() } if (v !== 'goal') preview = null; if (v !== 'hist') at = null; editing = false; if (v === 'goal') { mode = 'look'; showMode(); look(false) }
  renderBody(); if ((v === 'goal') !== (old === 'goal')) requestAnimationFrame(resizeStage); if (v === 'goal' || v === 'part' || ['goal', 'part', 'hist'].includes(old) || at !== null) drawBody(true);
}
/* 몸 지도: 위로 갈수록 근육이, 오른쪽으로 갈수록 지방이 많다. 발이 선 곳이 내 자리다 */
const ZONES = [['tl', '탄탄한 편', '근육 많고 지방 적어요'], ['tr', '큰 편', '둘 다 많아요'], ['bl', '마른 편', '둘 다 적어요'], ['br', '지방 많은 편', '근육 적고 지방 많아요']];
const standing = m => WHO[m.age >= 19 ? m.sex === 'M' ? 'dad' : 'mom' : `k${m.sex === 'M' ? 'm' : 'f'}${m.age < 13 ? 11 : m.age < 16 ? 14 : 17}`];
function bodyMap(m, r) {
  // 머리가 지도 위로 나가지 않게 위쪽은 28%, 나머지는 46%까지만 쓴다
  const F = (r.fatty.pct - 50) / 50, L = (r.lean.pct - 50) / 50, x = 50 + F * 46, y = 50 - L * (L > 0 ? 28 : 46);
  // 사람이 글자를 가릴 자리면 그 줄의 글자를 반대쪽으로 비킨다
  const cls = `${y < 35.5 ? ' up' : y > 85.5 ? ' down' : ''}${x > 63 ? ' left' : ''}`;
  return `<div class="bmap" role="img" aria-label="몸 지도: 근육은 많은 순 ${r.lean.rank}등, 지방은 많은 순 ${r.fatty.rank}등"><span class="bm-y"><b>근육 적음</b><b>근육 많음</b></span>
  <div class="bm${cls}">${ZONES.map(([k, t, d]) => `<div class="z ${k}"><b>${t}</b><small>${d}</small></div>`).join('')}<i class="bm-mid"></i><span class="bm-me" style="left:clamp(1.1rem,${x.toFixed(1)}%,calc(100% - 1.1rem));top:${y.toFixed(1)}%"><img src="${standing(m)}" alt=""><b>나</b></span></div>
  <span class="bm-x"><b>지방 적음</b><b>지방 많음</b></span></div>`;
}
/* 무지개 바늘: 표준 안인지 색으로 알려 준다. zones: [끝나는 값, 색] */
function meter(name, v, text, from, zones, label, note) {
  const to = zones.at(-1)[0], ang = q => C.clamp((q - from) / (to - from), 0, 1) * Math.PI, at = (a, d) => `${(80 - d * Math.cos(a)).toFixed(1)} ${(78 - d * Math.sin(a)).toFixed(1)}`;
  let s = from; const hit = zones.find(z => v < z[0]) || zones.at(-1);
  const arcs = zones.map(([e, c]) => { const p = `<path class="g-${c}" d="M${at(ang(s) + .025, 60)}A60 60 0 0 1 ${at(ang(e) - .025, 60)}"/>`; s = e; return p }).join('');
  return `<div class="meter"><svg viewBox="0 0 160 90" aria-hidden="true">${arcs}<path class="nd" d="M80 78L${at(C.clamp(ang(v), .06, Math.PI - .06), 49)}"/><circle class="nc" cx="80" cy="78" r="8"/><circle class="nh" cx="80" cy="78" r="3"/></svg><span class="mt">${name}</span><b>${text}</b><em class="g-${hit[1]}">${label}</em><small>${note}</small></div>`;
}
/* 성적표 한 줄: 적음·보통·많음 세 칸 위에 지금 자리를 찍는다. lo~hi 가 보통, from~to 가 그림의 양 끝 */
function lane(name, text, v, [from, lo, hi, to], word, note) {
  const at = v < lo ? (v - from) / (lo - from) : v <= hi ? 1 + (v - lo) / (hi - lo) : 2 + (v - hi) / (to - hi), k = v < lo ? 0 : v <= hi ? 1 : 2;
  return `<div class="lane"><p><b>${name}</b><em class="l${k}">${word || ['적음', '보통', '많음'][k]}</em><strong>${text}</strong></p><div role="img" aria-label="${word || ['적음', '보통', '많음'][k]}"><i></i><i></i><i></i><u style="left:${(C.clamp(at / 3, .03, .97) * 100).toFixed(1)}%"></u></div><small>${note}</small></div>`;
}
function report(m, r) {
  const kid = m.age < 19, [lo, hi] = m.sex === 'M' ? [10, 20] : [18, 28], w = (n, x) => lane(n, n1(x.kg) + 'kg', x.pct, [0, 25, 75, 100], '', `많은 순 ${x.rank}등, 같은 키 평균 ${n1(x.avg)}kg`), mean = m.sex === 'M' ? 43.5 : 38, d = r.smmPct - mean;
  return `<div class="lanes"><p class="lane-h" aria-hidden="true"><span>적음</span><span>보통</span><span>많음</span></p>${w('제지방', r.lean)}${w('지방', r.fatty)}${kid ? '' : lane('체지방률', n1(m.pbf) + '%', m.pbf, [lo - 10, lo, hi, hi + 20], '', `인바디 표준 ${lo}~${hi}%`) + lane('BMI', n1(r.bmi), r.bmi, [15, 18.5, 23 - 1e-9, 35], bmiText(r.bmi), '정상 18.5~23 (대한비만학회)')}
  ${r.smmPct ? `<div class="lane"><p><b>골격근 비율</b><strong>${n1(r.smmPct)}%</strong></p><small>체중 중 골격근이에요. 18~39세 평균 ${n1(mean)}%${Math.abs(d) < .05 ? '와 같아요' : `보다 ${n1(Math.abs(d))}%p ${d > 0 ? '많아요' : '적어요'}`}</small></div>` : ''}<p class="sub">제지방은 체중에서 지방을 뺀 무게예요. 근육에 뼈와 물까지 들어 있어서 결과지의 골격근량보다 커요.</p></div>`;
}
function summary(m, r) {
  const kid = m.age < 19, [lo, hi] = m.sex === 'M' ? [10, 20] : [18, 28];
  return `<div class="card seat"><h2>100명 중 내 자리${ico('balance')}</h2><p class="sub">한국 ${ageBand(m.age)} ${SEX[m.sex]} 기준 자료로 어림했어요. 가운데 네모 안이면 보통이에요.</p>${guessNote()}
  ${bodyMap(m, r)}
  ${kid ? `<div class="fact"><span>체질량지수(BMI)</span><b>${n1(r.bmi)}</b><small>아이 성장 탭에서 순위를 볼 수 있어요</small></div><div class="fact"><span>체지방률</span><b>${n1(m.pbf)}%</b><small>아이는 성인 표준과 달라요</small></div>`
    : `<div class="meters">${meter('체질량지수(BMI)', r.bmi, n1(r.bmi), 15, [[18.5, 'low'], [23, 'ok'], [25, 'mid'], [35, 'high']], bmiText(r.bmi), '정상 18.5~23 (대한비만학회)')}${meter('체지방률', m.pbf, n1(m.pbf) + '%', lo - 10, [[lo, 'low'], [hi + 1e-9, 'ok'], [hi + 20, 'high']], m.pbf < lo ? '표준보다 적어요' : m.pbf <= hi ? '표준이에요' : '표준보다 많아요', `인바디 표준 ${lo}~${hi}%`)}</div>`}
  <details class="fold solo" id="bRep"><summary>${ico('ruler')}<span><b>자세한 숫자</b><small>제지방·지방 등수, 평균, 기준</small></span>${GO}</summary>${report(m, r)}</details>
  ${S.demo ? '<span id="bCard" hidden></span>' : `<button type="button" class="btn2 full" id="bCard">${bi('export')}한 장으로 저장하기</button>`}</div>`;
}
// 체중만 새로 쟀을 때: 무엇이 어림값인지 밝힌다
const md = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`, guessNote = () => { const g = guessed(); return g ? `<p class="note">체중은 ${md(g.d)}, 체지방률은 ${md(g.of)} 인바디 값이에요. 그래서 근육과 지방은 어림값이에요.</p>` : '' };
function partView(r, el) {
  if (!r.hasLean && !r.hasFat) { el.innerHTML = `<div class="card"><div class="illrow"><div><h2>팔·다리·몸통도 견줘 보세요</h2><p class="sub">인바디 결과지의 부위별 근육분석, 부위별 체지방분석에 적힌 kg 값을 넣으면 어디가 많고 적은지 알려 드려요.</p></div>${ico('look', 'huge')}</div><button type="button" class="btn" id="segAdd">부위별 값 넣기</button></div>`; $('#segAdd').onclick = openSegs; return }
  const m = mode === 'look' ? 'lean' : mode; if (!r.seg[seg]?.[m]) seg = farthest(r, m);
  el.innerHTML = partCard(r, seg, m) + parts(r, segRows, legend); $('#pDet').after($('#opts')); $('#pDet [data-add]')?.addEventListener('click', openSegs);
}

/* 다시 재기 알림: 마지막으로 잰 지 30일이 지나면 3D 위에 보여 준다 */
function remind(el) {
  const l = S.hist.at(-1), n = l ? daysSince(l.d) : 0; if (S.demo || n < 30 || S.later > today()) { el.textContent = ''; return }
  el.innerHTML = `<div class="rem" role="status"><p>인바디 잰 지 <b>${n}일</b> 지났어요</p><button type="button" class="chip" id="rNow">새로 넣기</button><button type="button" class="pen" id="rLater" aria-label="2주 뒤에 다시 알리기">${XI}</button></div>`;
  $('#rNow').onclick = openForm; $('#rLater').onclick = () => { S.later = addDays(today(), 14); save(); renderBody(); toast('2주 뒤에 다시 알려 드릴게요') };
}
/* 오늘의 한마디: 지금 값에서 가장 쓸모 있는 것 셋만 골라 해당 화면으로 보낸다. 첫째는 맨 위에 크게, 나머지는 아래에 */
function talk(m, r) {
  const T = [], est = guessed(), a = est ? null : S.hist.at(-2), grown = m.age >= 19;
  if (S.goal && grown) {
    const p = progress(m), { df, dl } = goalNums(m, S.goal), go = [];
    if (df < -.15) go.push(['지방을', n1(-df), '줄이']); if (dl > .15) go.push(['제지방을', n1(dl), '늘리']);
    T.push([p >= 100 ? '목표에 닿았어요!' : go.length ? go.map(([w, v, d], i) => `${w} ${v}kg ${d}${i < go.length - 1 ? '고' : '면'}`).join(' ') + ' 목표에 닿아요' : `목표까지 ${p}% 왔어요`, p >= 100 ? '새 목표를 정해 볼까요?' : `${n1(m.kg)}kg → ${n1(S.goal.kg)}kg, 체지방률 ${n1(m.pbf)}% → ${n1(S.goal.pbf)}%`, 'goal', p]);
  }
  if (a) { const f = m.kg * m.pbf / 100 - a.kg * a.pbf / 100, l = (m.kg - a.kg) - f, w = v => `${n1(Math.abs(v))}kg ${v > 0 ? '늘고' : '줄고'}`, e = v => `${n1(Math.abs(v))}kg ${v > 0 ? '늘었어요' : '줄었어요'}`; T.push([f < -.05 && l >= -.05 ? '좋은 변화예요' : f > .05 && l < -.05 ? '제지방이 줄고 지방이 늘었어요' : '지난번과 비교하면', `지방 ${w(f)}, 제지방 ${e(l)}.`, 'hist']) }
  if (S.wt.length) { const w = weekWt(S, today()); if (w.odd) T.push(['최근 체중 기록을 확인해 주세요', `일주일 새 ${n1(w.odd[0])}kg과 ${n1(w.odd[1])}kg이 함께 있어요. 잘못 넣은 값이 있으면 지워 주세요.`, 'hist']); else if (w.diff != null) T.push([Math.abs(w.diff) < .05 ? '이번 주 체중은 지난주와 같아요' : `이번 주 체중이 ${n1(Math.abs(w.diff))}kg ${w.diff > 0 ? '늘었어요' : '줄었어요'}`, `최근 7일 동안 ${w.n}번 잰 평균이 ${n1(w.avg)}kg이에요. 하루 값보다 평균을 보는 게 정확해요.`, 'hist']) }
  const b = r.balance.find(x => x.state === 'clear'); if (b) T.push([`${b.side}${b.part}에 근육이 몰려 있어요`, `좌우 차이가 ${n1(Math.abs(b.diff))}%예요. 부위별 화면에서 확인해 보세요.`, 'part']);
  if (!S.goal && grown) T.push(['목표 몸을 3D로 미리 볼까요?', '체중과 체지방률을 정하면 지금 몸과 나란히 보여 드려요.', 'goal']);
  if (!r.hasLean) T.push(['팔다리 근육도 비교할 수 있어요', '인바디 결과지의 부위별 값을 넣어 보세요.', 'form']);
  if (!S.face) T.push(['3D 몸에 내 얼굴을 입혀 보세요', '사진 한 장이면 돼요.', 'face']);
  else if (faceOld()) T.splice(1, 0, ['얼굴 사진을 한 번 다시 골라 주세요', '더 선명하고 닮은 얼굴로 바꿔 드려요.', 'face']);
  return T.slice(0, 3);
}
const lead = ([t, d, g, p]) => `<button type="button" class="lead1" data-go="${g}"><small>오늘의 한마디</small><b>${t}</b>${p != null && p < 100 ? `<i class="pg"><i style="width:${Math.max(3, Math.min(100, p))}%"></i></i><span class="ld-e"><span>처음 ${n1(S.goal.from.kg)}kg</span><em>${p}% 왔어요</em><span>목표 ${n1(S.goal.kg)}kg</span></span>` : `<span class="ld-d">${d}</span>`}${GO}</button>`;
const coach = T => T.length ? `<div class="card"><h2>이것도 해 보세요</h2><ul class="coach">${T.map(([t, d, g]) => `<li><button type="button" data-go="${g}">${ico({ goal: 'goal', hist: 'folder', part: 'look', form: 'inbody', face: 'face' }[g])}<span><b>${t}</b><small>${d}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></li>`).join('')}</ul></div>` : '';
const coachGo = g => g === 'form' ? openSegs() : g === 'face' ? faceSheet() : (menuTo(g), $('#bMenu').scrollIntoView({ block: 'start', behavior: 'smooth' }));

/* 목표 몸 */
const progress = m => C.progress(S.goal, m);
function goalView(m, r) {
  const el = $('#bodyOut');
  if (m.age < 19) { el.innerHTML = `<div class="card"><h2>목표 몸${ico('goal')}</h2><p class="note">만 19세가 되기 전에는 키와 근육이 계속 자라서 목표 체중을 정하지 않는 게 좋아요. 또래와의 비교는 아이 성장 화면에서 볼 수 있어요.</p></div>`; return }
  if (S.goal && !editing) return pathView(m, el);
  const e = r.expect, kg0 = Math.round(m.kg * 2) / 2, lo = Math.max(30, Math.floor(m.kg * .6)), hi = Math.min(LIM.kg[1], Math.ceil(m.kg * 1.35)), plo = m.sex === 'M' ? 5 : 12, phi = Math.min(LIM.pbf[1], Math.max(40, Math.ceil(m.pbf) + 5));
  preview ??= S.goal ? { kg: S.goal.kg, pbf: S.goal.pbf } : { kg: kg0, pbf: Math.round(m.pbf * 2) / 2 };
  el.innerHTML = `<div class="card"><h2>목표 몸 미리 보기${ico('before')}</h2><p class="sub">막대를 움직이면 위쪽 3D에서 지금 몸과 목표 몸을 나란히 보여 드려요.</p>
  <div class="chips" id="gPre"><button type="button" data-v="fat">지방만 3kg 빼기</button><button type="button" data-v="mus">근육 2kg 늘리기</button><button type="button" data-v="avg">같은 키 평균</button></div>
  <label class="gsl"><span>목표 체중 <b id="gKgT"></b></span><input type="range" id="gKgR" min="${lo}" max="${hi}" step=".5"></label>
  <label class="gsl"><span>목표 체지방률 <b id="gPbT"></b></span><input type="range" id="gPbR" min="${plo}" max="${phi}" step=".5"></label>
  <div id="gOut" role="status"></div><button type="button" class="btn" id="gSave">이 목표로 정하기</button>${S.goal ? '<button type="button" class="btn2 danger full" id="gDel">목표 지우기</button>' : ''}</div>`;
  const K = $('#gKgR'), F = $('#gPbR'); let tm = 0;
  const show = now => {
    K.value = preview.kg; F.value = preview.pbf; preview = { kg: +K.value, pbf: +F.value };
    $('#gKgT').textContent = n1(preview.kg) + 'kg'; $('#gPbT').textContent = n1(preview.pbf) + '%'; $('#gOut').innerHTML = goalText(m, r, preview);
    clearTimeout(tm); tm = setTimeout(() => menu === 'goal' && drawBody(true), now ? 0 : 140);
  };
  K.oninput = F.oninput = () => { preview = { kg: +K.value, pbf: +F.value }; show() };
  $('#gPre').onclick = ev => { const v = ev.target.closest('button')?.dataset.v; if (!v) return; const f = m.kg * m.pbf / 100, l = m.kg - f, [a, b] = v === 'fat' ? [l, Math.max(m.kg * plo / 100, f - 3)] : v === 'mus' ? [l + 2, f] : [e.ffm, e.fat]; preview = { kg: Math.round((a + b) * 2) / 2, pbf: Math.round(b / (a + b) * 200) / 2 }; show(true) };
  $('#gSave').onclick = () => { S.goal = { ...preview, from: { d: today(), kg: m.kg, pbf: m.pbf } }; editing = false; save(); renderBody(); drawBody(); toast('목표를 정했어요. 산꼭대기까지 같이 가요'); $('#bMenu').scrollIntoView({ block: 'start' }) };
  let sure = 0; $('#gDel')?.addEventListener('click', e => { if (!sure) { sure = 1; e.target.textContent = '한 번 더 누르면 지워요'; return } S.goal = null; preview = null; at = null; editing = true; save(); renderBody(); drawBody(); toast('목표를 지웠어요') });
  show(true);
}
/* 목표로 가는 산길. 숫자 고치기는 '목표 바꾸기'를 눌렀을 때만 연다 */
function pathView(m, el) {
  const g = S.goal, p = progress(m), q = goalNums(m, g), cell = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`, amt = (v, a, b) => Math.abs(v) < .15 ? cell(a, '그대로') : cell(v < 0 ? b[0] : b[1], n1(Math.abs(v)) + 'kg');
  const a = g.from, f = x => x.kg * x.pbf / 100, mv = (t, v) => cell(t, Math.abs(v) < .05 ? '그대로' : `${v > 0 ? '▲' : '▼'} ${n1(Math.abs(v))}kg`), done = p >= 100;
  preview = { kg: g.kg, pbf: g.pbf };
  el.innerHTML = `<div class="card way"><p class="way-t">${done ? '<b>도착</b> 목표에 닿았어요!' : `목표까지 <b>${p}<small>%</small></b> 왔어요`}</p><div class="chart" id="gWay"></div>
  <dl class="tri">${done ? mv('체중', m.kg - a.kg) + mv('지방', f(m) - f(a)) + mv('제지방', m.kg - f(m) - a.kg + f(a)) : amt(q.df, '지방', ['뺄 지방', '늘릴 지방']) + amt(q.dl, '제지방', ['줄 제지방', '늘릴 제지방']) + cell('남은 시간', q.time || '어림 못 해요')}</dl>
  <p class="sub">${done ? `체중 ${n1(a.kg)} → ${n1(m.kg)}kg, 체지방률 ${n1(a.pbf)} → ${n1(m.pbf)}%. 처음 목표를 정한 날부터 이만큼 바뀌었어요.` : `체중 ${n1(m.kg)} → ${n1(g.kg)}kg, 체지방률 ${n1(m.pbf)} → ${n1(g.pbf)}%. 시간은 어림한 값이라 사람마다 달라요.`}</p>${guessNote()}${(done ? [] : q.warn).map(x => `<p class="note warn">${x}</p>`).join('')}
  <button type="button" class="btn2" id="gEdit">${done ? '새 목표 정하기' : '목표 바꾸기'}</button></div>`;
  drawWay(); $('#gEdit').onclick = () => { editing = true; preview = { kg: g.kg, pbf: g.pbf }; renderBody(); resizeStage(); drawBody(); $('#bMenu').scrollIntoView({ block: 'start' }) };
}
export function drawWay() { const el = $('#gWay'); if (el && S.goal) climb(el, { from: S.goal.from, now: S.me, goal: S.goal, p: progress(S.me), who: standing(S.me) }) }
// 목표까지 남은 양, 걸리는 시간, 조심할 점
function goalNums(m, g) {
  const f0 = m.kg * m.pbf / 100, f1 = g.kg * g.pbf / 100, df = f1 - f0, dl = (g.kg - f1) - (m.kg - f0), q = C.body(C.goalBody(m, g)), bmi = q.bmi, W = [];
  // 지방은 한 주에 0.45~0.9kg(미국 질병통제예방센터 권고), 근육은 한 달에 0.25~0.5kg 로 어림
  const wk = Math.max(df < -.15 ? -df / .9 : 0, dl > .15 ? dl / .5 * 4.3 : 0), wk2 = Math.max(df < -.15 ? -df / .45 : 0, dl > .15 ? dl / .25 * 4.3 : 0), t = w => w < 9 ? `${Math.max(1, Math.round(w))}주` : `${Math.round(w / 4.3)}개월`;
  if (bmi < 18.5) W.push('이 체중은 저체중이에요(BMI 18.5 아래). 목표 체중을 조금 올려 주세요.');
  if (g.pbf < (m.sex === 'M' ? 8 : 16)) W.push('체지방률이 아주 낮은 목표예요. 건강을 해칠 수 있어요.');
  if (dl > 8) W.push('근육을 이만큼 늘리려면 몇 년이 걸릴 수 있어요.');
  if (dl < -1.5) W.push(`이 목표대로면 근육 같은 무게가 ${n1(-dl)}kg 줄어요. 체지방률을 더 낮추거나 체중을 올려 보세요.`);
  return { df, dl, q, bmi, warn: W, time: wk ? t(wk) === t(wk2) ? t(wk) : (t(wk) + '~' + t(wk2)).replace(/^(약 )?(\d+)(\D+)~(약 )?(\d+)\3$/, '$1$2~$5$3') : '' };
}
function goalText(m, r, g) {
  const { df, dl, q, bmi, warn, time } = goalNums(m, g), say = (v, n) => Math.abs(v) < .15 ? `${n} 그대로` : `${n} <b>${n1(Math.abs(v))}kg ${v < 0 ? '빼기' : '늘리기'}</b>`, none = Math.abs(df) < .15 && Math.abs(dl) < .15;
  return none ? '<p class="note">지금 몸과 같아요. 막대를 움직여 보세요.</p>' : `<ul class="gsum"><li>${say(df, '지방')}</li><li>${say(dl, '제지방(지방을 뺀 무게)')}</li>${time ? `<li>걸리는 시간 <b>${time}</b></li>` : ''}</ul>
  <dl class="stats"><div><dt>체지방량 등수</dt><dd><b>${r.fatty.rank} → ${q.fatty.rank}등</b><small>많은 사람부터 센 등수</small></dd></div><div><dt>BMI</dt><dd><b>${n1(r.bmi)} → ${n1(bmi)}</b><small>${bmiText(bmi)}</small></dd></div></dl>${warn.map(x => `<p class="note warn">${x}</p>`).join('')}<p class="sub" style="margin-top:10px">시간은 지방 주 0.45~0.9kg, 근육 달 0.25~0.5kg으로 어림한 값이에요. 사람마다 많이 달라요.</p>`;
}

/* 처음 켰을 때: 결과지 사진, 직접 넣기, 예시 가운데 편한 방법부터 고른다 */
export function formBody() {
  const el = $('#bodyForm'); if (ready()) { el.textContent = ''; return } if (el.firstChild) return;
  const way = (id, pic, t, d, x = '') => `<button type="button" class="way1${x}" id="${id}">${ico(pic)}<span><b>${t}</b><small>${d}</small></span>${GO}</button>`;
  el.innerHTML = `<div class="ways">${way('goPhoto', 'scan', '결과지 사진으로', '인바디 종이를 찍으면 숫자를 읽어요', ' hot')}${way('goNum', 'inbody', '숫자 직접 넣기', '키, 체중, 체지방률이면 돼요')}${way('bSample', 'look', '예시로 둘러보기', '내 기록에는 남지 않아요')}</div><p class="sub ways-n">사진과 숫자는 이 기기 밖으로 나가지 않아요.</p>`;
  $('#goPhoto').onclick = () => { openForm(true); $('#bFile').click() }; $('#goNum').onclick = () => openForm();
  $('#bSample').onclick = () => { S.mine = S.me; S.me = structuredClone(SAMPLE); S.demo = true; save(); refresh(); toast('예시 몸이에요. ‘＋’를 눌러 내 값을 넣어 보세요'); scrollTo({ top: 0, behavior: 'smooth' }) };
}

/* 값 넣기 창. 처음 넣을 때는 세 걸음으로 나눠 묻고, 사진으로 채우거나 다시 잴 때는 한 장에 모두 보여 준다 */
let draft = {}, trySex = ''; // draft: 처음 넣다가 창을 닫아도 쓰던 숫자를 잊지 않는다. trySex: 창이 열린 동안만 3D에 보여 줄 성별
const STEPS = [['누구의 몸을 볼까요?', '세 번만 답하면 3D로 보여 드려요.', '다음은 체중과 체지방률이에요'], ['체중과 체지방률은요?', '인바디 결과지에 있는 숫자예요.', '다음은 안 넣어도 되는 것들이에요'], ['더 알면 넣어 주세요', '몰라도 괜찮아요. 바로 내 몸을 볼 수 있어요.', '']];
export function openForm(all) {
  const has = ready(), real = has && !S.demo, steps = !real && all !== true;
  sheet(real ? (S.hist.at(-1)?.d === today() ? '오늘 인바디 고치기' : '인바디 새로 넣기') : '인바디 정보 입력', '<div id="bodyFormS"></div>', { onClose: () => { if (trySex) { trySex = ''; drawBody() } } }); const el = $('#bodyFormS');
  // 오늘 넣은 기록이 있으면 고치는 것으로 보고 채워 둔다. 새로 잰 것이면 나이·키만 두고, 지난 값은 흐리게 보여 준다
  const none = { lean: {}, fat: {} }, fix = real && S.hist.at(-1)?.d === today(), m = fix ? S.me : real ? { sex: S.me.sex, age: S.me.age, cm: S.me.cm, seg: none } : { ...draft, sex: draft.sex || (S.mine || S.me).sex, seg: none }, was = v => real && !fix && v != null ? `지난번 ${n1(v, 2)}` : '';
  // 체중·체지방률·골격근량은 지난 값에서 시작해 −, ＋ 로 고친다. 오늘 인바디를 고칠 때는 체중만 따로 넣은 값이 아니라 인바디 값을 보여 준다
  const known = m.age != null && m.cm != null, prior = fix ? S.hist.at(-1) : S.me, first = real ? prior : m, line1 = steps ? 'line' : '';
  const kg = stepper('kg', '체중', 'kg', first.kg, line1 || 'wide', ''), pbf = stepper('pbf', '체지방률', '%', first.pbf, line1, ''), smm = stepper('smm', steps ? '골격근량' : '골격근량 (선택)', 'kg', first.smm, line1, ''), stps = (...L) => `<div class="stpw"><div class="stps">${L.join('')}</div></div>`;
  const when = `<details class="fold" id="bWhen"><summary><span><small>인바디를 잰 날</small><b id="bDayT"></b></span>${GO}</summary><div class="grid">${dateField('bDay', '인바디를 잰 날', today(), { minY: new Date().getFullYear() - 10, maxY: new Date().getFullYear(), x: 'wide' })}</div></details>`;
  const parts = `<details class="fold" id="bSegs"${Object.keys(m.seg.lean).length + Object.keys(m.seg.fat).length ? ' open' : ''}><summary><span><small>안 넣어도 돼요</small><b>팔·몸통·다리 값 넣기</b></span>${GO}</summary><p class="sub">부위별 근육분석, 부위별 체지방분석에서 kg으로 적힌 값이에요.</p>
  <div class="segtable"><span></span><span class="h">근육</span><span class="h">지방</span>${C.SEGS.map(([k, n]) => `<b>${n}</b>${['lean', 'fat'].map(t => `<div class="in u"><input id="${t}-${k}" inputmode="decimal" autocomplete="off" aria-label="${n} ${t === 'lean' ? '근육' : '지방'} kg" value="${m.seg[t][k] ?? ''}" placeholder="${was(S.me.seg[t][k]).slice(4)}"><em>kg</em></div>`).join('')}`).join('')}</div></details>`;
  const person = (v, p, t) => [v, `${ill(p)}<b>${t}</b>`];
  el.innerHTML = steps ? `<form class="card" id="fb" novalidate><div class="stepb" id="sBar"><i></i><i></i><i></i></div><h3 id="sT" tabindex="-1"></h3><p class="sub" id="sS"></p>
    <div class="st1"><div class="sex2">${choice('bSex', [person('M', 'hellom', '남성'), person('F', 'hellof', '여성')], m.sex, '성별')}</div>${stps(stepper('age', '만 나이', '세', m.age, 'line'), stepper('cm', '키', 'cm', m.cm, 'line'))}<button type="button" class="lnk" id="bPhoto">결과지 사진으로 채우기</button></div>
    <div class="st1">${stps(kg, pbf)}</div><div class="st1">${stps(smm)}${when}${parts}</div>
    <div class="stick"><p class="err" id="bErr" role="alert"></p><small id="sN"></small><div class="btns two"><button type="button" class="btn2" id="sB">이전</button><button class="btn" id="sG"></button></div></div></form>`
  : `<form class="card" id="fb" novalidate><div class="photo"><button type="button" class="btn2 cam" id="bPhoto">${bi('scan')}결과지 사진으로 채우기</button>${real ? '<button type="button" class="lnk" id="bOnly">체중만 쟀다면 여기를 눌러요</button>' : ''}<input type="file" id="bFile" accept="image/*" hidden>
  <p class="sub">사진은 이 기기 안에서만 읽고 어디로도 보내지 않아요. 처음 한 번은 글자 인식 자료(약 5MB)를 받아요.</p><div id="bOcr" role="status" aria-live="polite"></div></div>
  <details class="fold who" id="bWho"${known ? '' : ' open'}><summary><img src="${S.face && known ? facePic() : IMG[m.sex === 'F' ? 'hellof' : 'hellom']}" class="${S.face && known ? 'my' : ''}" id="bAva" alt=""><span><b id="bWhoT"></b><small>${known ? '지난번과 같으면 그대로 두세요' : '처음 한 번만 넣으면 돼요'}</small></span>${GO}</summary>
  <div class="grid"><div class="wide"><span class="lab">성별</span>${choice('bSex', [['M', '남성'], ['F', '여성']], m.sex, '성별')}</div>${field('age', '만 나이', '세', m.age)}${field('cm', '키', 'cm', m.cm)}</div></details>
  ${stps(kg, pbf, smm)}${when}${parts}<div class="stick"><p class="err" id="bErr" role="alert"></p><button class="btn">${real ? '저장하기' : '내 몸 보기'}</button></div></form>`;
  bindDate('bDay');
  // 숫자 아래에 지난번과의 차이를, 접힌 줄에 지금 고른 값을 적는다
  const cap = id => { const e = $('#' + id + 'C'), v = num(val(id), 0, 999), p = prior[id], u = id === 'pbf' ? '%p' : 'kg'; if (!e) return; e.className = ''; if (!real || p == null) { e.textContent = id === 'smm' ? '몰라도 돼요' : '결과지의 숫자'; return }
    const d = v == null ? 0 : v - p; e.textContent = v == null ? `지난번 ${n1(p, 2)}` : Math.abs(d) < .005 ? fix ? '오늘 넣은 값' : '지난번과 같아요' : `${fix ? '처음' : '지난번'}보다 ${d > 0 ? '▲' : '▼'} ${n1(Math.abs(d), 2)}${u}`; e.className = Math.abs(d) < .005 ? '' : 'on' };
  const line = () => { const a = val('age'), c = val('cm'); const w = $('#bWhoT'); if (w) w.textContent = a || c ? `${[a && a + '세', SEX[sex]].filter(Boolean).join(' ')}${c ? `, ${c}cm` : ''}` : '나이와 키'; const d = dateVal('bDay'); $('#bDayT').textContent = !d ? '날짜를 골라 주세요' : d === today() ? `오늘, ${+d.slice(5, 7)}월 ${+d.slice(8)}일` : `${d.slice(0, 4)}년 ${+d.slice(5, 7)}월 ${+d.slice(8)}일` };
  let sex = m.sex, sure = false, over = '', at1 = 0; const G1 = [['age', 'cm'], ['kg', 'pbf'], []];
  // 걸음 옮기기
  const toStep = (n, focus = true) => { at1 = n; el.querySelectorAll('.st1').forEach((x, i) => { x.hidden = i !== n }); $('#sBar').innerHTML = STEPS.map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join(''); $('#sT').textContent = STEPS[n][0]; $('#sT').setAttribute('aria-label', `세 걸음 중 ${n + 1}. ${STEPS[n][0]}`); $('#sS').textContent = STEPS[n][1]; $('#sN').textContent = STEPS[n][2]; $('#sB').hidden = !n; $('#sB').parentNode.classList.toggle('one', !n); $('#sG').textContent = n < 2 ? '다음' : '내 몸 보기'; $('#bErr').textContent = ''; if (focus) { $('#shB').scrollTop = 0; $('#sT').focus({ preventScroll: true }) } };
  bindSteps(el, id => ({ kg: [.1, 15, 300, sex === 'F' ? 57 : 72], pbf: [.1, 3, 65, sex === 'F' ? 29 : 22], smm: [.1, 4, 80, sex === 'F' ? 21 : 32], age: [1, 10, 100, 35], cm: [1, 100, 230, sex === 'F' ? 161 : 174] })[id], cap); ['kg', 'pbf', 'smm'].forEach(cap); line();
  for (const id of ['bWho', 'bWhen'].filter(id => $('#' + id))) for (const t of ['input', 'change', 'click', 'focusout']) $('#' + id).addEventListener(t, () => setTimeout(() => $('#bDayT') && line()));
  onChoice('bSex', v => { sex = v; for (const x of el.querySelectorAll('#bAva:not(.my)')) x.src = IMG[v === 'F' ? 'hellof' : 'hellom']; if (!real) draft.sex = v; if (!ready()) { trySex = v; drawBody() } });
  if (!ready() && sex !== S.me.sex) { trySex = sex; drawBody() } // 쓰다 만 성별로 다시 열었을 때
  const top = () => scrollTo({ top: 0, behavior: 'smooth' });
  if (steps) { toStep(0, false); $('#bPhoto').onclick = () => { openForm(true); $('#bFile').click() }; $('#sB').onclick = () => toStep(at1 - 1); $('#fb').addEventListener('input', () => { Object.assign(draft, Object.fromEntries(['age', 'cm', 'kg', 'pbf', 'smm'].map(k => [k, val(k) || null]))) }) }
  else $('#bPhoto').onclick = () => $('#bFile').click(); $('#bOnly')?.addEventListener('click', openWeight);
  if ($('#bFile')) $('#bFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) fromPhoto(f) };
  $('#fb').addEventListener('submit', e => {
    e.preventDefault();
    const o = { sex, seg: { lean: {}, fat: {} } }, bad = [], mid = steps && at1 < 2; // mid: 아직 다음 걸음이 남았다
    for (const k in LIM) {
      if (mid && !G1[at1].includes(k)) continue;
      const t = val(k), [a, b, label] = LIM[k], v = num(t, a, b), wrong = k === 'smm' ? t !== '' && v == null : v == null;
      o[k] = v; mark(k, wrong);
      if (wrong) bad.push([k, `${josa(label, '은', '는')} ${a}~${b} 사이로 넣어 주세요.`]);
    }
    for (const t of ['lean', 'fat']) for (const [k, n, p] of C.SEGS) {
      const id = `${t}-${k}`, x = val(id), [a, b] = SEGLIM[t][p], v = num(x, a, b), wrong = x !== '' && v == null;
      mark(id, wrong);
      if (wrong) bad.push([id, `${n} ${t === 'lean' ? '근육은' : '지방은'} ${a}~${b}kg 사이로 넣어 주세요.`]); else if (v != null) o.seg[t][k] = v;
    }
    const day = dateVal('bDay');
    if (!mid && (!DATE.test(day) || day > today() || day < '2000-01-01')) bad.push(['bDay', '잰 날짜를 오늘이나 그 전 날짜로 골라 주세요.']);
    if (!mid && !bad.length) {
      const fat = o.kg * o.pbf / 100, sum = t => Object.values(o.seg[t]).reduce((a, b) => a + b, 0), bmi = o.kg / (o.cm / 100) ** 2;
      if (bmi < 10 || bmi > 75) bad.push(['kg', '키와 체중이 서로 맞지 않아요. 두 값을 다시 확인해 주세요.']);
      else if (sum('lean') > o.kg - fat + 1.5) bad.push(['lean-tr', '부위별 근육을 더한 값이 체중에서 지방을 뺀 값보다 커요. 결과지를 다시 확인해 주세요.']);
      else if (sum('fat') > fat + 1.5) bad.push(['fat-tr', '부위별 지방을 더한 값이 전체 체지방보다 커요. 결과지를 다시 확인해 주세요.']);
      else if (o.smm != null && o.smm > o.kg - fat) bad.push(['smm', '골격근량이 체중에서 지방을 뺀 값보다 커요.']);
    }
    if (mid && !bad.length) return toStep(at1 + 1);
    if (bad.length) { over = '';
      if (steps) { const n = [...el.querySelectorAll('.st1')].findIndex(x => x.querySelector('#' + bad[0][0])); if (n !== at1) toStep(n, false) }
      $('#bErr').textContent = bad[0][0] === 'age' && num(val('age'), 0, 9) != null ? '내 몸 분석은 만 10세부터 할 수 있어요. 더 어린 아이는 아이 성장 탭을 이용해 주세요.' : bad[0][1];
      mark(bad[0][0], true); const e = $('#' + bad[0][0]), f = e.closest('details'); if (f) f.open = true; e.focus(); return;
    }
    // 지난 값을 고치지 않고 저장하면 실수일 수 있어 한 번 더 묻는다
    if (real && !fix && !sure && ['kg', 'pbf', 'smm'].every(k => o[k] === prior[k]) && !Object.keys(o.seg.lean).length && !Object.keys(o.seg.fat).length) { sure = true; $('#bErr').textContent = '지난번과 숫자가 모두 같아요. 맞으면 저장하기를 한 번 더 눌러 주세요.'; return }
    // 저장하면 없어지는 기록(그날의 인바디나 체중만 넣은 값)이 있으면 먼저 알린다. 값을 고치면 다시 묻는다
    const had = S.hist.find(x => x.d === day), old = fix && day === today() ? null : had, w = had?.kg !== o.kg && S.wt.find(x => x.d === day && x.kg !== o.kg), key = JSON.stringify([day, o]);
    if ((old || w) && over !== key) { over = key; $('#bErr').textContent = `${day.replaceAll('-', '.')}에 넣은 ${[old && `기록(${n1(old.kg)}kg, ${n1(old.pbf)}%)`, w && `체중 ${n1(w.kg)}kg`].filter(Boolean).join('과 따로 넣은 ')}이 이미 있어요. 한 번 더 누르면 지금 넣은 값으로 바꿔요.`; return }
    putHist(day, o);
    // 지난 날짜 기록을 넣을 때는 지금 보고 있는 최신 값을 그대로 둔다
    const newest = S.hist.at(-1).d === day;
    syncMe();
    at = preview = null; draft = {}; closeSheet(); save(); refresh(true); toast(newest ? '3D 몸과 비교 결과를 새로 만들었어요' : `${day.replaceAll('-', '.')} 기록을 변화 기록에 넣었어요`); top();
  });
}

// 색칠 방식 바꾸기(모습·근육·지방)
function setMode(v) {
  if (v === mode && bigOpen()) return; mode = v; showMode();
  if (!bigOpen()) look(false); drawBody(); if (menu === 'part') partOut();
  if (mode !== 'look' && menu !== 'part' && !hasSeg(mode)) toast('부위별 값이 없어서 몸 전체 기준으로 칠했어요');
}

export function initBody(onSave) {
  refresh = onSave;
  $('#bMenu').innerHTML = MENU.map(([k, t]) => `<button type="button" data-v="${k}">${t}</button>`).join('');
  $('#bMenu').onclick = e => { const b = e.target.closest('button'); if (b) menuTo(b.dataset.v) };
  $('#vFace').onclick = () => look(false);
  initHist(d => { if (d) return showAt(S.hist.findIndex(x => x.d === d)); const l = S.hist.at(-1); if (l) syncMe(); at = null; save(); refresh() });
  initWeight(list => { if (list) return renderBody(); at = null; refresh(true) });
  $('#vTurn').onclick = () => stage?.view(stage.toYaw + Math.PI / 2);
  $('#paint').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v !== 'look' && !ready()) { toast('인바디 정보를 먼저 입력해 주세요'); $('#bodyForm').scrollIntoView({ behavior: 'smooth' }); return }
    setMode(b.dataset.v);
  };
  $('#bigGo').onclick = () => big();
  $('#cmp').onchange = () => drawBody();
  $('#mixOpen').onclick = () => { if (!stage) { toast('3D 몸을 준비하는 중이에요. 잠시 뒤에 눌러 주세요'); return } $('#mixFile').click() };
  $('#mixFile').onchange = e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const m = shownBody(), r = C.body(m), [me, avg] = shapes(m, r);
    openMix(f, B, ready() ? [me, avg()] : [me], $('#mixOpen'));
    if (!ready()) toast('입력 전이라 평균 체형으로 겹쳐 보여요');
  };
  $('#boost').onchange = e => { drawBody(); if (e.target.checked && !(ready() && (hasSeg('lean') || hasSeg('fat')))) toast('부위별 값을 넣으면 차이가 보여요') };
  // 화면이 먼저 뜬 다음 3D 를 준비한다
  setTimeout(async () => {
    try {
      // 등록한 얼굴은 몸을 준비하는 동안 뒤에서 다듬어, 처음부터 내 얼굴로 보이게 한다(오래 걸리면 몸 먼저 보여 준다)
      const f0 = S.face, mine = f0 ? faceMap().catch(() => null) : null;
      [B, fmap] = await Promise.all([loadBody(b64), mine && Promise.race([mine, new Promise(ok => setTimeout(ok, 2500, null))])]);
      stage = new Stage($('#stage'), B); stage.ondraw = () => { placeTags(); placeBig(); if (!bigOpen()) lines($('#segs'), $('#segL'), k => { const b = stage.bodies.length - 1; if (b < 0) return null; const q = stage.bodies[b].at[k], v = PIN[k]; return stage.anchor(q[0] + v[0], q[1] + v[1], q[2] + v[2], b) }) };
      $('#segs').onclick = e => { const k = e.target.closest('button')?.dataset.seg; if (k) pickSeg(k) };
      stage.ontap = (x, y) => { if (bigOpen() || $('#p-body').classList.contains('goal')) return; const p = partAt(stage, x, y); if (p) big(p) }; $('#bigGo').hidden = false;
      $('#stageLoad').remove(); drawBody(); if (S.face !== f0 || (mine && !fmap)) await loadFace();
    }
    catch (e) { console.error(e); stage = null; $('#stageLoad').textContent = '이 기기에서는 3D를 열 수 없어요. 아래 비교 결과는 그대로 볼 수 있어요.' }
  }, 30);
}
// 저장된 값을 모두 지웠을 때 색칠 방식도 처음으로
export function resetMode() { draft = {}; mode = 'look'; was = ''; seg = null; menu = 'sum'; at = preview = fmap = null; editing = false; $('#cmp').checked = $('#boost').checked = false; showMode() }

/* 결과지 사진으로 입력칸 채우기. 계산은 사용자가 확인하고 버튼을 눌렀을 때만 한다 */
async function fromPhoto(file) {
  const box = $('#bOcr'), btn = $('#bPhoto');
  btn.disabled = true;
  box.innerHTML = '<div class="note ocrbox"><span id="bOcrT">사진을 준비하는 중</span><div class="prog"><i id="bOcrP"></i></div></div>';
  let r;
  try {
    r = await readSheet(file, (t, p) => { if (!box.isConnected) return; const a = $('#bOcrT'), b = $('#bOcrP'); if (a) a.textContent = `${t} ${Math.round(p * 100)}%`; if (b) b.style.width = `${Math.round(p * 100)}%` });
  } catch (err) {
    box.innerHTML = `<p class="err">${err.message === 'load' ? '글자 인식 프로그램을 받지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.' : '사진을 열지 못했어요. 다른 사진으로 해 주세요.'}</p>`;
    btn.disabled = false; return;
  }
  if (!box.isConnected) return; // 읽는 사이 창을 닫았으면 새로 연 창(다른 사람일 수 있다)에 넣지 않는다
  btn.disabled = false;
  const names = foundNames(r);
  if (!names.length) { box.innerHTML = '<p class="note warn">값을 찾지 못했어요. 결과지가 화면에 꽉 차게, 그림자 없이 밝고 반듯하게 다시 찍어 주세요. 아래에 직접 넣어도 돼요.</p>'; return }
  $('#fb').querySelectorAll('.got').forEach(x => x.classList.remove('got'));
  // 앞 사진에서 읽은 부위별 값은 지운다(직접 고친 값은 둔다). 그러지 않으면 두 결과지가 섞인다
  for (const e of $('#fb').querySelectorAll('.segtable input')) { if (e.dataset.auto && e.value === e.dataset.auto) e.value = ''; delete e.dataset.auto }
  const put = (id, v) => { const e = $('#' + id); if (!e) return; if (e.closest('.stp')) { putStep(id, String(v)); e.dispatchEvent(new Event('input')); delete e.dataset.own } else e.dataset.auto = e.value = String(v); mark(id, false); e.closest('.in')?.classList.add('got'); const f = e.closest('details'); if (f) f.open = true };
  for (const k of ['age', 'cm', 'kg', 'pbf', 'smm']) if (r[k] != null) put(k, r[k]);
  for (const t of ['lean', 'fat']) for (const k in r.seg[t]) put(`${t}-${k}`, r.seg[t][k]);
  if (r.sex) $(`#bSex [data-v="${r.sex}"]`)?.click();
  $('#age').dispatchEvent(new Event('input', { bubbles: true }));
  // 미리 채워 둔 지난 값이 이번 값인 줄 알고 저장되지 않게, 사진에서 못 찾은 칸은 비운다(직접 고친 값은 둔다)
  const gone = ['kg', 'pbf', 'smm'].filter(k => { const e = $('#' + k); if (r[k] != null || e.dataset.own || !e.value) return false; putStep(k, ''); e.dispatchEvent(new Event('input')); delete e.dataset.own; return true });
  const miss = [['age', '나이'], ['cm', '키'], ['kg', '체중'], ['pbf', '체지방률'], ['smm', '골격근량']].filter(([k]) => r[k] == null && !val(k) && (k !== 'smm' || gone.includes(k))).map(x => x[1]);
  box.innerHTML = `<div class="note">사진에서 ${josa(names.join(', '), '을', '를')} 찾아 넣었어요. 색이 칠해진 칸이 결과지와 같은지 꼭 확인한 뒤 아래 버튼을 눌러 주세요.${miss.length ? ` <b>${josa(miss.join(', '), '은', '는')}</b> 찾지 못했어요. 직접 넣어 주세요.` : ''}</div>`;
}
