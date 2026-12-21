// '변화 기록': 인바디를 잴 때마다 저장한 값을 날짜순 그래프와 표로 보여 준다
import { $, n1, S, save, toast, choice, onChoice, today } from './state.js';
import { ico, ill } from './img.js';

const MET = {
  kg: ['체중', 'kg', x => x.kg],
  pbf: ['체지방률', '%', x => x.pbf],
  smm: ['골격근량', 'kg', x => x.smm],
  fat: ['체지방량', 'kg', x => x.kg * x.pbf / 100],
};
let metric = 'kg', onUse = () => {};
const short = d => { const [y, m, dd] = d.split('-'); return `${+m}.${+dd}` };
const full = d => { const [y, m, dd] = d.split('-'); return `${y}년 ${+m}월 ${+dd}일` };
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;

export function initHist(use) { onUse = use }

// 지난번과 비교한 한 줄 요약
function change(a, b) {
  const out = [], word = (v, up, down) => v > 0 ? up : down;
  const one = (k, unit, d = 1) => { const f = MET[k][2], va = f(a), vb = f(b); if (va == null || vb == null) return; const v = vb - va; if (Math.abs(v) < .05) out.push(`${MET[k][0]} 그대로`); else out.push(`${MET[k][0]} ${n1(Math.abs(v), d)}${unit} ${word(v, '늘었어요', '줄었어요')}`) };
  one('kg', 'kg'); one('smm', 'kg'); one('pbf', '%p'); one('fat', 'kg');
  return out;
}

export function renderHist() {
  const H = S.hist; if (!H.length) return '';
  const last = H.at(-1), prev = H.at(-2);
  if (!(metric in MET) || (metric === 'smm' && H.filter(x => x.smm != null).length < 2)) metric = 'kg';
  const opts = Object.entries(MET).filter(([k]) => k !== 'smm' || H.filter(x => x.smm != null).length >= 2).map(([k, v]) => [k, v[0]]);
  let h = `<div class="card" id="histCard"><h2>변화 기록${ico('chart')}</h2>`;
  if (prev) h += `<p class="sub">${full(prev.d)}과 ${full(last.d)} 비교 (${Math.round(days(prev.d, last.d))}일 사이)</p><ul class="chg">${change(prev, last).map(t => `<li>${t}</li>`).join('')}</ul>
    <div style="margin-top:10px">${choice('hMet', opts, metric, '그래프 항목').replace('class="choice"', `class="choice n${opts.length}"`)}</div><div class="chart" id="hChart"></div>`;
  else h += `<div class="illrow"><div><p class="sub">기록이 1개예요. 다음에 인바디를 재고 아래에 '잰 날짜'와 함께 넣으면, 지난번보다 얼마나 변했는지 그래프로 보여 드려요.</p></div>${ill('graph')}</div>`;
  if (H.length > 1 && (!S.bk || (Date.parse(today()) - Date.parse(S.bk)) / 864e5 > 30)) h += `<div class="note">${ico('sync')}${S.bk ? '마지막 백업이 30일도 더 지났어요.' : '아직 백업 파일이 없어요.'} 폰을 바꾸거나 앱을 지우면 기록이 사라져요.<div class="btns"><button class="btn2" id="hBk">설정에서 백업하기</button></div></div>`;
  h += `<ul class="hlist" aria-label="잰 날짜별 기록">${H.map((x, i) => `<li class="hrow"><span class="hd">${short(x.d)}<small>${x.d.slice(0, 4)}</small></span><span class="hvals"><span>체중 <b>${n1(x.kg)}</b>kg</span><span>체지방률 <b>${n1(x.pbf)}</b>%</span>${x.smm != null ? `<span>골격근 <b>${n1(x.smm)}</b>kg</span>` : ''}</span><span class="hb"><button class="btn2" data-use="${i}" aria-label="${full(x.d)} 값으로 보기">보기</button><button class="btn2 danger" data-hdel="${i}" aria-label="${full(x.d)} 기록 지우기">지우기</button></span></li>`).reverse().join('')}</ul></div>`;
  return h;
}

// renderHist 를 넣은 뒤 버튼과 그래프를 붙인다
export function bindHist() {
  const card = $('#histCard'); if (!card) return;
  if ($('#hMet')) onChoice('hMet', v => { metric = v; histChart() });
  let sure = -1, tm = 0;
  card.querySelectorAll('[data-hdel]').forEach(b => b.onclick = () => {
    const i = +b.dataset.hdel;
    if (sure !== i) { sure = i; b.textContent = '한 번 더'; clearTimeout(tm); tm = setTimeout(() => { sure = -1; b.textContent = '지우기' }, 4000); return }
    S.hist.splice(i, 1); save(); onUse(null); toast('그날 기록을 지웠어요');
  });
  card.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { const x = S.hist[+b.dataset.use]; const { d, ...m } = x; onUse(m, d) });
  $('#hBk')?.addEventListener('click', () => { document.querySelector('.tabs button[data-p="info"]').click() });
  histChart();
}

export function histChart() {
  const el = $('#hChart'); if (!el) return;
  const f = MET[metric][2], unit = MET[metric][1], pts = S.hist.map(x => ({ d: x.d, t: Date.parse(x.d), v: f(x) })).filter(p => p.v != null);
  if (pts.length < 2) { el.innerHTML = '<p class="sub">이 항목은 기록이 2개 이상 있어야 그래프로 보여요.</p>'; return }
  const fk = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, W = Math.max(240, Math.min(560, el.clientWidth || 340)), Ht = 200 * Math.max(1, fk * .9), L = 38 * fk, R = 16 * fk, T = 14 * fk, D = 24 * fk;
  let a = pts[0].t, b = pts.at(-1).t; if (b - a < 864e5 * 7) { a -= 864e5 * 3; b += 864e5 * 3 }
  let y0 = Math.min(...pts.map(p => p.v)), y1 = Math.max(...pts.map(p => p.v)); const span = Math.max(y1 - y0, metric === 'pbf' ? 2 : 1); const mid = (y0 + y1) / 2; y0 = mid - span * .65; y1 = mid + span * .65;
  const X = t => L + (t - a) / (b - a) * (W - L - R), Y = v => T + (y1 - v) / (y1 - y0) * (Ht - T - D);
  const st = [.2, .5, 1, 2, 5, 10, 20].find(s => (y1 - y0) / s <= 4) || 20; let g = '';
  for (let v = Math.ceil(y0 / st) * st; v <= y1; v += st) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${n1(v)}</text>`;
  // 날짜 눈금: 겹치지 않게 처음, 끝, 그리고 사이에 몇 개만
  const room = Math.max(2, Math.floor((W - L - R) / (52 * fk))), step = Math.max(1, Math.ceil((pts.length - 1) / (room - 1)));
  const ticks = pts.filter((p, i) => i === 0 || i === pts.length - 1 || (i % step === 0 && i < pts.length - 1 - step / 2));
  for (const p of ticks) g += `<text x="${X(p.t)}" y="${Ht - 6}" text-anchor="${p === pts[0] ? 'start' : p === pts.at(-1) ? 'end' : 'middle'}">${short(p.d)}</text>`;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join('');
  const lp = pts.at(-1);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="${MET[metric][0]} 변화 그래프. 표는 아래에 있어요."><g>${g}</g>
  <path d="${line}" fill="none" stroke="var(--navy)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  ${pts.map(p => `<circle cx="${X(p.t)}" cy="${Y(p.v)}" r="4.5" fill="var(--navy)" stroke="var(--card)" stroke-width="2"/>`).join('')}
  <text class="hv" x="${X(lp.t) - 8}" y="${pts.at(-2).v > lp.v ? Math.min(Y(lp.v) + 20 * fk, Ht - D - 4) : Math.max(T + 8, Y(lp.v) - 10)}" text-anchor="end">${n1(lp.v)}${unit}</text>
  <g id="hTip" visibility="hidden"><line id="hTipL" y1="${T}" y2="${Ht - D}" stroke="var(--ink2)" stroke-dasharray="3 3"/><circle id="hTipC" r="6" fill="var(--me)" stroke="var(--card)" stroke-width="2"/></g></svg><div class="tip" id="hTipT" hidden></div>`;
  // 손가락이나 마우스로 가장 가까운 날짜의 값을 보여 준다
  const svg = el.querySelector('svg'), tip = $('#hTipT');
  const show = e => {
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width; let best = pts[0];
    for (const p of pts) if (Math.abs(X(p.t) - x) < Math.abs(X(best.t) - x)) best = p;
    const cx = X(best.t), cy = Y(best.v);
    $('#hTip').setAttribute('visibility', 'visible'); $('#hTipL').setAttribute('x1', cx); $('#hTipL').setAttribute('x2', cx); $('#hTipC').setAttribute('cx', cx); $('#hTipC').setAttribute('cy', cy);
    tip.hidden = false; tip.innerHTML = `<b>${n1(best.v)}${unit}</b> ${full(best.d)}`;
    const left = cx / W * r.width; tip.style.left = Math.min(Math.max(left, tip.offsetWidth / 2 + 2), r.width - tip.offsetWidth / 2 - 2) + 'px'; tip.style.top = cy / Ht * r.height - 8 + 'px';
  };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', () => { $('#hTip').setAttribute('visibility', 'hidden'); tip.hidden = true });
}
