// '변화 기록': 인바디를 잴 때마다 저장한 값을 날짜순 그래프와 표로 보여 준다
import { $, n1, S, save, toast, choice, onChoice, delBtn, onDel, dropHist, today, guessed } from './state.js';
import { ico, ill, GO } from './img.js';
import { renderWeight, bindWeight } from './view-weight.js';

const MET = {
  kg: ['체중', 'kg', x => x.kg],
  pbf: ['체지방률', '%', x => x.pbf],
  smm: ['골격근량', 'kg', x => x.smm],
  fat: ['체지방량', 'kg', x => x.kg * x.pbf / 100],
};
let metric = 'kg', onUse = () => {}, more = false; // more: '그래프와 잰 날'을 펼쳐 두었는지
const short = d => { const [y, m, dd] = d.split('-'); return `${+m}.${+dd}` };
const md = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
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

// 처음 잰 날부터 지금까지 걸린 시간
const span = d => d < 14 ? `${Math.round(d)}일` : d < 60 ? `약 ${Math.round(d / 7)}주` : d < 730 ? `약 ${Math.round(d / 30.4)}개월` : `약 ${n1(d / 365.25)}년`;
const goalOf = () => S.goal && S.me.age >= 19 ? { kg: S.goal.kg, pbf: S.goal.pbf, fat: S.goal.kg * S.goal.pbf / 100 }[metric] ?? null : null;
export function renderHist() {
  const H = S.hist; if (!H.length) return '';
  const last = H.at(-1), first = H[0], many = H.length > 1;
  if (!(metric in MET) || (metric === 'smm' && H.filter(x => x.smm != null).length < 2)) metric = 'kg';
  const opts = Object.entries(MET).filter(([k]) => k !== 'smm' || H.filter(x => x.smm != null).length >= 2).map(([k, v]) => [k, v[0]]);
  // 지방은 줄면, 근육은 늘면 초록
  const row1 = (pic, t, a, b, u, good) => { const v = b - a, same = Math.abs(v) < .05; return `<li>${ico(pic)}<span><b>${t}</b><small>${n1(a)} → ${n1(b)}${u === '%p' ? '%' : u}</small></span><em class="${same ? '' : v * good > 0 ? 'good' : 'bad'}">${same ? '그대로' : `${v > 0 ? '+' : '−'}${n1(Math.abs(v))}${u}`}</em></li>` };
  let h = renderWeight() + '<div class="card" id="histCard">', graph = '';
  if (many) {
    const g = guessed(), d = (g ? S.me.kg : last.kg) - first.kg, fat = MET.fat[2], smm = first.smm != null && last.smm != null;
    h += `<h2 class="hero"><small>${span(days(first.d, g ? g.d : last.d))} 동안</small>${Math.abs(d) < .05 ? '<span>체중이 그대로예요</span>' : `<b>${n1(Math.abs(d))}<i>kg</i></b> <span>${d > 0 ? '늘었어요' : '줄었어요'}</span>`}</h2>
    <ul class="chg3">${row1('fat', '지방', fat(first), fat(last), 'kg', -1)}${smm ? row1('muscle', '골격근', first.smm, last.smm, 'kg', 1) : row1('muscle', '제지방', first.kg - fat(first), last.kg - fat(last), 'kg', 1)}${row1('inbody', '체지방률', first.pbf, last.pbf, '%p', -1)}</ul>${g ? `<p class="sub">체중은 ${md(g.d)}, 나머지는 ${md(g.of)}에 잰 값이에요.</p>` : ''}`;
    graph = `${choice('hMet', opts, metric, '그래프 항목').replace('class="choice"', `class="choice n${opts.length}"`)}<div class="chart" id="hChart"></div>`;
  } else h += `<h2>변화 기록${ico('folder')}</h2><div class="illrow"><div><p class="sub">기록이 1개예요. 다음에 인바디를 재고 아래에 '잰 날짜'와 함께 넣으면, 지난번보다 얼마나 변했는지 그래프로 보여 드려요.</p></div>${ill('compare')}</div>`;
  if (many && (!S.bk || (Date.parse(today()) - Date.parse(S.bk)) / 864e5 > 30)) h += `<div class="note">${ico('lock')}${S.bk ? '마지막 백업이 30일도 더 지났어요.' : '아직 백업 파일이 없어요.'} 폰을 바꾸거나 앱을 지우면 기록이 사라져요.<div class="btns"><button class="btn2" id="hBk">설정에서 백업하기</button></div></div>`;
  const row = (x, i) => { const p = H[i - 1], v = p && x.kg - p.kg;
    return `<li><details class="hrow"${many ? '' : ' open'}><summary><span class="hd"><b>${+x.d.slice(5, 7)}월 ${+x.d.slice(8)}일</b><small>${x.d.slice(0, 4)}년</small></span><span class="hv2"><b>${n1(x.kg)}kg</b><small>체지방률 ${n1(x.pbf)}%</small></span><em class="df">${!p ? '처음' : Math.abs(v) < .05 ? '그대로' : `${v > 0 ? '▲' : '▼'} ${n1(Math.abs(v))}`}</em>${GO}</summary>
    <div class="hin">${x.smm != null ? `<p>골격근량 <b>${n1(x.smm)}kg</b></p>` : ''}${p ? `<p class="sub">${Math.round(days(p.d, x.d))}일 전보다</p><ul class="chg">${change(p, x).map(t => `<li>${t}</li>`).join('')}</ul>` : ''}<div class="hb"><button type="button" class="chip" data-use="${i}" aria-label="${full(x.d)} 몸을 3D로 보기">3D로 보기</button>${delBtn(i, full(x.d) + ' 기록')}</div></div></details></li>` };
  const days1 = `<div id="histDays"><h2>잰 날</h2><p class="sub">누르면 그날 몸을 3D로 보거나 지울 수 있어요.</p><ul class="hlist" aria-label="잰 날짜별 기록">${H.map(row).reverse().join('')}</ul></div>`;
  return h + `</div><div class="card">${many ? `<details class="fold solo" id="histMore"${more ? ' open' : ''}><summary>${ico('curve')}<span><b>그래프와 잰 날</b><small>${H.length}번 쟀어요</small></span>${GO}</summary><div id="histG">${graph}</div>${days1}</details>` : days1}</div>`;
}

// renderHist 를 넣은 뒤 버튼과 그래프를 붙인다
export function bindHist() {
  const card = $('#histCard'); if (!card) return; bindWeight();
  if ($('#hMet')) onChoice('hMet', v => { metric = v; histChart() });
  $('#histMore')?.addEventListener('toggle', e => { more = e.target.open; histChart() });
  const list = $('#histDays'); onDel(list, i => { dropHist(i); save(); onUse(null); toast(!S.hist.length && S.wt.length ? '기록을 지웠어요. 체중만 넣은 기록은 인바디를 다시 넣으면 보여요' : '그날 기록을 지웠어요') });
  list.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { onUse(S.hist[+b.dataset.use].d) });
  $('#hBk')?.addEventListener('click', () => { document.querySelector('.tabs button[data-p="info"]').click() });
  histChart();
}

export function histChart() {
  const el = $('#hChart'); if (!el) return;
  const f = MET[metric][2], unit = MET[metric][1], pts = S.hist.map(x => ({ d: x.d, t: Date.parse(x.d), v: f(x) })).filter(p => p.v != null);
  if (pts.length < 2) { el.innerHTML = '<p class="sub">이 항목은 기록이 2개 이상 있어야 그래프로 보여요.</p>'; return }
  const fk = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, W = Math.max(240, Math.min(560, el.clientWidth || 340)), Ht = 200 * Math.max(1, fk * .9), L = 34 * fk, R = 22 * fk, T = 34 * fk, D = 24 * fk, aim = goalOf();
  let a = pts[0].t, b = pts.at(-1).t; if (b - a < 864e5 * 7) { a -= 864e5 * 3; b += 864e5 * 3 }
  const all = pts.map(p => p.v).concat(aim ?? []); let y0 = Math.min(...all), y1 = Math.max(...all); const span = Math.max(y1 - y0, metric === 'pbf' ? 2 : 1); const mid = (y0 + y1) / 2; y0 = mid - span * .62; y1 = mid + span * .56;
  const X = t => L + (t - a) / (b - a) * (W - L - R), Y = v => T + (y1 - v) / (y1 - y0) * (Ht - T - D);
  const st = [.2, .5, 1, 2, 5, 10, 20].find(s => (y1 - y0) / s <= 4) || 20; let g = '';
  for (let v = Math.ceil(y0 / st) * st; v <= y1; v += st) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${n1(v)}</text>`;
  // 날짜 눈금: 겹치지 않게 처음, 끝, 그리고 사이에 몇 개만
  const room = Math.max(2, Math.floor((W - L - R) / (52 * fk))), step = Math.max(1, Math.ceil((pts.length - 1) / (room - 1)));
  const ticks = pts.filter((p, i) => i === 0 || i === pts.length - 1 || (i % step === 0 && i < pts.length - 1 - step / 2));
  for (const p of ticks) g += `<text x="${X(p.t)}" y="${Ht - 6}" text-anchor="${p === pts[0] ? 'start' : p === pts.at(-1) ? 'end' : 'middle'}">${short(p.d)}</text>`;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join('');
  const lp = pts.at(-1), base = Ht - D, val = `${n1(lp.v)}${unit}`, bw = (val.length * 8.6 + 18) * fk, bx = Math.min(W - bw / 2 - 2, X(lp.t)), by = Y(lp.v) - 14 * fk;
  // 값 글자는 옆 글자와 겹치지 않는 점에만 붙인다. 꺾은선이 지나가지 않는 쪽에 둔다
  let was = -99; const vals = pts.slice(0, -1).map((p, i) => { const w = n1(p.v).length * 7.4 * fk, x = Math.max(L + w / 2 - 4, X(p.t)); if (x - w / 2 < was + 6 || x + w / 2 > bx - bw / 2 - 4) return ''; was = x + w / 2; const down = pts[i + 1].v > p.v && (!i || pts[i - 1].v > p.v); return `<text class="hv" x="${x}" y="${down ? Math.min(base - 4, Y(p.v) + 20 * fk) : Y(p.v) - 11 * fk}" text-anchor="middle">${n1(p.v)}</text>` }).join('');
  const goal = aim == null ? '' : `<path d="M${L} ${Y(aim)}H${W - 4}" stroke="var(--me)" stroke-width="2" stroke-dasharray="5 5"/><text class="hg" x="${L + 4}" y="${Y(aim) + (Y(aim) > (T + base) / 2 ? -7 : 16 * fk)}">목표 ${n1(aim)}${unit}</text>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="${MET[metric][0]} 변화 그래프. 표는 아래에 있어요."><g>${g}</g>
  <defs><linearGradient id="hF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--navy)" stop-opacity=".3"/><stop offset="1" stop-color="var(--navy)" stop-opacity="0"/></linearGradient></defs><path d="${line}L${X(lp.t).toFixed(1)},${base}L${X(pts[0].t).toFixed(1)},${base}z" fill="url(#hF)"/>${goal}
  <path d="${line}" fill="none" stroke="var(--navy)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  ${pts.map(p => p === lp ? `<circle cx="${X(p.t)}" cy="${Y(p.v)}" r="7" fill="var(--me)" stroke="var(--card)" stroke-width="3"/>` : `<circle cx="${X(p.t)}" cy="${Y(p.v)}" r="${pts.length > 12 ? 3.5 : 5}" fill="var(--card)" stroke="var(--navy)" stroke-width="3"/>`).join('')}${vals}
  <rect x="${bx - bw / 2}" y="${by - 24 * fk}" width="${bw}" height="${24 * fk}" rx="${12 * fk}" fill="var(--me)"/><text class="hn" x="${bx}" y="${by - 7.5 * fk}" text-anchor="middle">${val}</text>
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
