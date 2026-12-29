// 3D 몸 크게 보기: 화면 가득 띄우고, 부위를 누르면 다가가 근육·지방·둘레를 보여 준다. 둘레는 3D 몸에 띠로 두른다
import { $, n1 } from './state.js';
import * as C from './calc.js';
import { lowerArms } from './mesh.js';
import { girths, GIRTH } from './girth.js';
import { rest } from './ui.js';

const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>', AR = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ORDER = ['ra', 'la', 'tr', 'rl', 'll'], PART = Object.fromEntries(C.SEGS.map(([k, n]) => [k, n])), PAIR = { ra: 'la', la: 'ra', rl: 'll', ll: 'rl' }, NAME = Object.fromEntries(GIRTH);
const ZOOMS = [['all', '전신'], ['up', '상체'], ['low', '하체'], ['face', '얼굴']], MODES = [['look', '모습'], ['lean', '근육'], ['fat', '지방'], ['girth', '둘레']];
let box = null, home = null, api = null, onKey, onPop, ro, from = null, zoom = 'all', part = null, tape = false, seen = false, dots = [], labs = [];
export const bigOpen = () => !!box;

/* 둘레: 한 번 잰 몸은 기억해 둔다 */
const memo = new WeakMap();
const measure = (P, side, only) => { let m = memo.get(P); if (!m) memo.set(P, m = {}); const k = side + (only || ''); return m[k] ??= girths(api.B, P, side, only) };
const mine = () => api.stage().bodies.at(-1), avgP = () => { const a = api.avg(); return a.low ??= lowerArms(api.B, a.P.slice(), a.arms) };
const cm = g => g ? `${Math.round(g.cm)}cm` : '';
const vs = (a, b) => { const d = Math.round(a.cm - b.cm); return d ? `${Math.abs(d)}cm ${d > 0 ? '커요' : '작아요'}` : '비슷해요' };

// a: { B, stage(), info() → {m, r, title}|null(입력 전), avg(), mode(), setMode(v), redraw() }
export function openBig(a, at) {
  if (box) return; api = a; from = document.activeElement; zoom = 'all'; part = null; tape = false;
  const st = api.stage(), el = st.el, ready = !!api.info();
  home = document.createComment('stage'); el.before(home);
  box = document.createElement('div'); box.className = 'zoom3'; box.id = 'big'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'bigT');
  box.innerHTML = `<div class="big-a" id="bigA"><svg id="bigS" aria-hidden="true"></svg><div id="bigD"></div></div>
  <div class="big-top"><button type="button" class="mix-x" id="bigX" aria-label="닫기">${X}</button><h2 id="bigT"></h2><button type="button" class="big-all" id="bigAll" hidden>전체 보기</button></div>
  <div class="big-c" id="bigC"><p class="big-h" id="bigH"></p><div id="bigI" hidden></div>
    <div class="big-z" id="bigZr"><button type="button" class="mix-x" id="bigR" aria-label="옆으로 돌리기">${AR('M4.5 12a7.5 7.5 0 1 0 2.6-5.7M4.5 4.5v4h4')}</button><button type="button" class="mix-x" id="bigM" aria-label="작게">${AR('M6 12h12')}</button><input type="range" id="bigZ" min="100" max="400" step="5" value="100" aria-label="확대"><button type="button" class="mix-x" id="bigP" aria-label="크게">${AR('M6 12h12M12 6v12')}</button></div>
    <div class="seg" id="bigW" role="group" aria-label="볼 곳">${ZOOMS.map(([k, t]) => `<button type="button" data-v="${k}">${t}</button>`).join('')}</div>
    ${ready ? `<div class="seg" id="bigK" role="group" aria-label="색칠 방식">${MODES.map(([k, t]) => `<button type="button" data-v="${k}">${t}</button>`).join('')}</div>` : ''}</div>`;
  document.body.append(box); $('#bigA').prepend(el); rest(true); document.documentElement.classList.add('mixing');
  st.roam(true); st.onmove = () => { $('#bigZ').value = Math.round(st.zoom * 100) };
  const zoomTo = v => { st.zoom = C.clamp(v, 1, 4); st.onmove(); st.dirty = true };
  $('#bigZ').oninput = e => zoomTo(e.target.value / 100); $('#bigP').onclick = () => zoomTo(st.zoom * 1.3); $('#bigM').onclick = () => zoomTo(st.zoom / 1.3);
  $('#bigR').onclick = () => st.view(st.toYaw + Math.PI / 4);
  $('#bigX').onclick = () => close(true);
  $('#bigW').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v) { part = null; zoom = v; aim(); draw() } };
  $('#bigK')?.addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (!v) return; tape = v === 'girth'; api.setMode(tape ? 'look' : v); draw();
    if (tape && (zoom === 'face' || (zoom !== 'all' && !$('#bigW').offsetWidth))) { zoom = 'all'; aim(); draw() } }); // 얼굴에는 띠가 없고, 낮은 화면에서는 볼 곳 단추가 접혀 돌아갈 길이 없다
  $('#bigD').onclick = e => { const v = e.target.closest('button')?.dataset.part; if (v) go(v) };
  $('#bigI').onclick = e => { const b = e.target.closest('button'); if (b?.dataset.step) go(ORDER[(ORDER.indexOf(part) + +b.dataset.step + 5) % 5], b.dataset.step) };
  $('#bigAll').onclick = () => { part = null; zoom = 'all'; aim(); draw(); $('#bigW button').focus({ preventScroll: true }) };
  onKey = e => { if (e.key === 'Escape') close(true) }; addEventListener('keydown', onKey);
  history.pushState({ big: 1 }, ''); onPop = () => close(false); addEventListener('popstate', onPop); // 휴대폰 뒤로 가기로 닫히게
  ro = new ResizeObserver(fit); ro.observe($('#bigC')); ro.observe(box);
  dots = ORDER.map(k => { const b = document.createElement('button'); b.type = 'button'; b.className = 'big-dot'; b.dataset.part = k; b.innerHTML = '<i></i><b></b>'; $('#bigD').append(b); return b });
  labs = GIRTH.map(([k, t]) => { const d = document.createElement('div'); d.className = 'big-lab'; d.dataset.k = k; d.innerHTML = `<small>${t}</small><b></b>`; d.hidden = true; $('#bigD').append(d); return d });
  st.view(.3); api.redraw(); if (at && at !== 'face') part = at; else if (at) zoom = 'face'; aim(true); draw(); fit(); $('#bigX').focus({ preventScroll: true });
}
function close(byUser) {
  if (!box) return; const st = api.stage(), el = st.el;
  removeEventListener('keydown', onKey); removeEventListener('popstate', onPop); ro.disconnect();
  home.before(el); home.remove(); box.remove(); box = home = null; dots = labs = [];
  st.roam(false); st.onmove = null; st.size(); rest(false); document.documentElement.classList.remove('mixing');
  if (byUser && history.state?.big) history.back();
  api.redraw(); (from?.isConnected && from !== document.body ? from : $('#bigGo')).focus({ preventScroll: true });
}

// 위 제목과 아래 단추가 가리지 않는 자리에 몸이 오게 한다
function fit() {
  if (!box) return; const st = api.stage(), A = $('#bigA').getBoundingClientRect(), c = $('#bigC').getBoundingClientRect(), side = c.left >= A.right - 1;
  const gap = part ? 0 : 34; st.pad = [$('.big-top').offsetHeight + gap, side ? gap : A.bottom - c.top + (part ? 0 : 14)]; st.size();
}
function go(k, step) { part = k; zoom = null; seen = true; aim(); draw(); fit(); if (step) $(`#bigI [data-step="${step}"]`)?.focus() }
// 고른 부위로 카메라를 옮긴다
function aim(now) {
  const st = api.stage(), b = mine(), j = b.jo; if (!part && zoom === null) zoom = 'all';
  st.zoom = 1; st.py = 0;
  const frame = (L, up, dn, w) => { const y1 = Math.max(...L.map(p => p[1])) + up, y0 = Math.max(-.2, Math.min(...L.map(p => p[1])) - dn), x = L.map(p => p[0]); return { x: (Math.max(...x) + Math.min(...x)) / 2, y: (y1 + y0) / 2, z: L.reduce((a, p) => a + p[2], 0) / L.length, h: (y1 - y0) / 2, w: (Math.max(...x) - Math.min(...x)) / 2 + w } };
  let s = null, yaw = part || zoom !== 'all' ? null : .3;
  if (part === 'la' || part === 'ra') { const q = part[0]; s = frame([j[q + 's'], j[q + 'e'], j[q + 'h']], .9, 1.3, 1.5); yaw = q === 'r' ? .85 : -.85 }
  else if (part === 'll' || part === 'rl') { const q = part[0]; s = frame([j[q + 'p'], j[q + 'k'], j[q + 'a']], .7, 1.1, 1.7); yaw = q === 'r' ? .6 : -.6 }
  else if (part === 'tr') { s = frame([j.n, j.lp, j.rp], .5, .6, 2); s.x = 0; yaw = .35 }
  else if (zoom === 'up') s = { x: 0, y: (b.top + j.lp[1]) / 2, z: 0, h: (b.top - j.lp[1]) / 2 + .2, w: 3.2 };
  else if (zoom === 'low') s = { x: 0, y: (j.lp[1] + .6) / 2, z: 0, h: j.lp[1] / 2 + .7, w: 2.8 };
  else if (zoom === 'face') { s = { x: 0, y: b.eyeY - .15, z: b.mid, h: 1.75, w: 1.5 }; yaw = 0 }
  st.aim(s, now); if (yaw !== null) st.view(yaw); $('#bigZ').value = 100; st.dirty = true;
}

/* 아래쪽 단추와 설명 */
const tile = (o, t, cls) => `<div class="${cls}"><small>${t}</small>${o ? `<b>${n1(o.kg, 2)}kg</b><span>${api.cmp(o)}</span><span>100명 중 ${o.rank}등</span>` : '<span>아직 값이 없어요</span>'}</div>`;
function card(x) {
  const top = `<div class="big-ih"><button type="button" class="mix-x" data-step="-1" aria-label="이전 부위">${AR('M14.5 6l-6 6 6 6')}</button><h3 role="status">${PART[part]}</h3><button type="button" class="mix-x" data-step="1" aria-label="다음 부위">${AR('M9.5 6l6 6-6 6')}</button></div>`;
  if (!x) return `${top}<p class="sub">인바디 숫자를 넣으면 이 부위의 근육과 지방이 나와요.</p>`;
  const s = x.r.seg[part], o = PAIR[part] && x.r.seg[PAIR[part]], arm = part[1] === 'a', only = part === 'tr' ? ['chest', 'waist', 'hip'] : arm ? ['arm'] : ['thigh', 'calf'], g = measure(mine().P, part === 'tr' ? 'l' : part[0], only);
  let t = ''; if (s.lean && o?.lean) { const d = s.lean.kg - o.lean.kg; t = Math.abs(d) < .05 ? `${PART[PAIR[part]]}와 근육이 같아요.` : `${PART[PAIR[part]]}보다 근육이 ${n1(Math.abs(d), 2)}kg ${d > 0 ? '많아요' : '적어요'}.` }
  return `${top}${s.lean || s.fat ? `<div class="big-g">${tile(s.lean, '근육', 'mint')}${tile(s.fat, '지방', 'peach')}</div>` : '<p class="sub">인바디 결과지의 부위별 값을 넣으면 근육과 지방이 나와요.</p>'}<p class="big-t">${t ? `<b>${t}</b> ` : ''}${arm ? `팔뚝 둘레는 ${cm(g.arm)}` : `둘레는 ${only.filter(k => g[k]).map(k => `${NAME[k]} ${cm(g[k])}`).join(', ')}`}쯤이에요.</p>`;
}
function tapeCard() {
  const a = measure(mine().P, 'l'), b = measure(avgP(), 'l');
  return `<h3>같은 키 평균보다</h3><dl class="big-tp">${GIRTH.filter(([k]) => a[k] && b[k]).map(([k, t]) => `<div><dt>${t}</dt><dd>${vs(a[k], b[k])}</dd></div>`).join('')}</dl><p class="sub">3D 몸에서 잰 추정값이에요. 줄자와 다를 수 있어요.</p>`;
}
function draw() {
  if (!box) return; const x = api.info(), on = tape && !part, I = $('#bigI'), H = $('#bigH');
  $('#bigT').textContent = x?.title || '크게 보기';
  $('#bigT').classList.toggle('off', !!part); $('#bigAll').hidden = !part;
  H.hidden = seen || !!part || on; H.textContent = '점을 누르면 그 부위로 다가가요';
  box.classList.toggle('tape', on); I.hidden = !part && !on; I.className = 'big-i'; I.innerHTML = part ? card(x) : on ? tapeCard() : '';
  $('#bigZr').hidden = on; $('#bigW').hidden = !!part; if ($('#bigK')) $('#bigK').hidden = !!part;
  for (const b of $('#bigW').children) b.setAttribute('aria-pressed', b.dataset.v === zoom);
  for (const b of $('#bigK')?.children || []) b.setAttribute('aria-pressed', b.dataset.v === (tape ? 'girth' : api.mode()));
  const m = api.mode();
  for (const b of dots) { const o = x && m !== 'look' && x.r.seg[b.dataset.part][m]; b.lastChild.textContent = PART[b.dataset.part] + (o ? ` ${C.LEVEL_TEXT[o.level]}` : ''); b.setAttribute('aria-label', b.lastChild.textContent + ' 자세히') }
  if (on) { const g = measure(mine().P, 'l'); for (const l of labs) l.lastChild.textContent = cm(g[l.dataset.k]) }
  api.stage().dirty = true;
}
export const redrawBig = () => { if (box) { draw(); fit() } };

/* 그릴 때마다: 부위 점과 둘레 띠를 몸을 따라 옮긴다 */
export function placeBig() {
  if (!box) return; const st = api.stage(), n = st.bodies.length - 1, b = st.bodies[n], W = st.el.clientWidth, Hh = st.el.clientHeight, [pt, pb] = st.pad, on = tape && !part, show = zoom === 'all' && !on && !part, mid = st.anchor(0, b.top / 2, 0, n)[0], j = b.jo;
  const spot = { ra: j.re, la: j.le, tr: [0, j.lp[1] + (j.n[1] - j.lp[1]) * .74, 0], rl: j.rp.map((v, i) => v + (j.rk[i] - v) * .75), ll: j.lp.map((v, i) => v + (j.lk[i] - v) * .75) };
  for (const e of dots) {
    const k = e.dataset.part, q = st.anchor(...spot[k], n), ok = show && (k === 'tr' || q[2] > -1.1) && q[1] > pt - 30 && q[1] < Hh - pb; e.hidden = !ok; if (!ok) continue;
    const left = k !== 'tr' && q[0] < mid - 6; e.classList.toggle('l', left); const w = e.offsetWidth, x = left ? q[0] - w + 22 : q[0] - 22;
    e.style.left = C.clamp(x, 4, Math.max(4, W - w - 4)) + 'px'; e.style.top = q[1] + 'px';
  }
  // 화면이 아주 낮으면 몸통 이름이 팔 이름과 겹친다. 그때는 몸통은 점만 둔다
  if (show) { const y = k => parseFloat(dots[ORDER.indexOf(k)].style.top), t = dots[2]; t.classList.toggle('mute', Math.min(...['ra', 'la'].map(k => dots[ORDER.indexOf(k)].hidden ? 99 : Math.abs(y(k) - y('tr')))) < t.lastChild.offsetHeight + 2) }
  const S = $('#bigS'); if (!on) { if (S.firstChild) S.textContent = ''; for (const l of labs) l.hidden = true; return }
  const g = measure(b.P, 'l'), lim = st.anchor(...j.lk, n)[0] >= st.anchor(...j.rk, n)[0] ? 1 : -1, rows = []; let h = '';
  for (const l of labs) {
    const k = l.dataset.k, sd = ['arm', 'thigh', 'calf'].includes(k) ? lim : -lim, q = g[k]?.pts.map(p => st.anchor(...p, n)); l.hidden = !q; if (!q) continue;
    const e = q.reduce((a, p) => sd * p[0] > sd * a[0] ? p : a), z = q.reduce((a, p) => a + p[2], 0) / q.length; if (e[1] < pt - 24 || e[1] > Hh - pb) { l.hidden = true; continue }
    let d = ''; q.forEach((p, i) => { const r = q[(i + 1) % q.length]; if ((p[2] + r[2]) / 2 >= z) d += `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${r[0].toFixed(1)} ${r[1].toFixed(1)}` });
    rows.push({ l, sd, e, d, w: l.offsetWidth, t: l.offsetHeight + 5, y: e[1] });
  }
  // 이름표끼리 겹치지 않게 위에서 아래로 밀고, 아래 단추에 닿으면 다시 위로 올린다
  for (const sd of [1, -1]) {
    const L = rows.filter(r => r.sd === sd); L.forEach((r, i) => { if (i) r.y = Math.max(r.y, L[i - 1].y + r.t) });
    for (let i = L.length - 1, m = Hh - pb + 8; i >= 0; m = L[i].y - L[i].t / 2, i--) L[i].y = Math.min(L[i].y, m - L[i].t / 2);
    for (const { l, e, d, w, y } of L) {
      const x = sd < 0 ? 8 : W - w - 8; l.style.left = x + 'px'; l.style.top = y + 'px';
      h += `<path class="a" d="${d}"/><path class="b" d="${d}"/><path class="c" d="M${e[0].toFixed(1)} ${e[1].toFixed(1)}L${(sd < 0 ? x + w : x).toFixed(1)} ${y.toFixed(1)}"/>`;
    }
  }
  S.innerHTML = h;
}

/* 화면에서 누른 자리가 몸의 어디인지. 몸 밖이면 null */
export function partAt(st, x, y) {
  const n = st.bodies.length - 1, b = st.bodies[n], j = b.jo, p = q => st.anchor(...q, n), u = Math.abs(p([0, 1, 0])[1] - p([0, 0, 0])[1]) || 1;
  const near = (a, c) => { const A = p(a), B = p(c), dx = B[0] - A[0], dy = B[1] - A[1], t = C.clamp(((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - A[0] - dx * t, y - A[1] - dy * t) / u };
  const L = [['ra', Math.min(near(j.rs, j.re), near(j.re, j.rh)), .75], ['la', Math.min(near(j.ls, j.le), near(j.le, j.lh)), .75], ['rl', Math.min(near(j.rp, j.rk), near(j.rk, j.ra)), 1], ['ll', Math.min(near(j.lp, j.lk), near(j.lk, j.la)), 1], ['tr', near([0, j.n[1] - .8, 0], [0, j.lp[1] + .5, 0]), 1.8], ['face', near([0, b.eyeY + .6, 0], [0, b.eyeY - .8, 0]), 1.2]].map(([k, d, w]) => [k, d / w]).sort((a, c) => a[1] - c[1])[0];
  return L[1] < 1.25 ? L[0] : null;
}
