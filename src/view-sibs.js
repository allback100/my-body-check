// 아이 성장의 '함께': 형제자매를 벽 앞에 나란히 세우고, 같은 나이 때와 견준다
import * as C from './calc.js';
import { $, n1, S, kidName, josa, daysSince } from './state.js';
import { figure } from './figure.js';
import { WHO } from './img.js';
import { ageText } from './grow-chart.js';

// 키를 잰 적이 있는 아이들. T: 키 기록, last: 마지막 기록
export const sibs = () => S.kids.map((K, i) => ({ K, i, name: kidName(K, i), T: C.track(K, 'height') })).filter(x => x.T.length).map(x => ({ ...x, last: x.T.at(-1) }));
const COLOR = ['#58b890', 'var(--me)', 'var(--mate)', '#a07ad8', '#c99a1e', '#8a9a92'], same = v => Math.abs(v) < .05, f1 = v => v.toFixed(1);
let who = null; // 누구 나이 때로 견줄지
export const resetSibs = () => { who = null };

/* 같은 나이 때: 이 아이(B)의 지금 나이였을 때를 아는, 나이가 더 많은 아이들. 나이가 가까운 순서 */
export function olders(L, B) {
  return L.filter(x => x !== B && x.last.m > B.last.m + 2).map(x => ({ ...x, cm: C.sameAge(x.K, 'height', B.last.m), sure: x.T.some(p => p.m === B.last.m) })).filter(x => x.cm != null).sort((a, b) => a.last.m - b.last.m);
}
// 1년 동안 자란 키. 1년 전(앞뒤 한 달) 기록이 있으면 그 값으로(꼭 12개월이 아니면 어림값), 없으면 앞뒤 기록으로 어림한다. 그보다 앞선 기록이 없으면 null
export function yearUp(K, T) { const b0 = T.at(-1), near = T.filter(p => Math.abs(b0.m - 12 - p.m) <= 1).sort((p, q) => Math.abs(b0.m - 12 - p.m) - Math.abs(b0.m - 12 - q.m))[0]; if (near) return { v: b0.v - near.v, sure: b0.m - near.m === 12 }; const b = T.at(-1), v = T[0].m <= b.m - 12 ? C.sizeAt(K, 'height', b.m - 12, T) : null; return v == null ? null : { v: b.v - v, sure: false } }

export function sibTitle() {
  const L = sibs(), s = L.map(x => `${x.name} ${n1(x.last.v)}cm`).join(', '), [a, b] = [...L].sort((p, q) => q.last.v - p.last.v), d = a.last.v - b.last.v, top = L.filter(x => same(a.last.v - x.last.v)).map(x => x.name).join(', ');
  return [L.length > 2 ? `${josa(top, '이', '가')} 가장 커요` : same(d) ? '둘의 키가 똑같아요' : `${josa(a.name, '이', '가')} ${n1(d)}cm 더 커요`, `${s}. 마지막으로 잰 키예요.`];
}
export function sibView() {
  const L = sibs(), out = S.kids.length - L.length, ds = L.map(x => x.K.items[x.last.i].d).filter(Boolean).sort(), gap = ds.length > 1 ? daysSince(ds[0]) - daysSince(ds.at(-1)) : 0, late = L.find(x => x.K.items[x.last.i].d === ds[0]);
  const wall = `<section class="card wallc"><div id="sWall"></div></section>${gap > 60 ? `<p class="note">잰 날이 달라요. ${josa(late.name, '은', '는')} ${Math.round(gap / 30.4)}개월 먼저 잰 키예요.</p>` : ''}${out ? `<p class="note">키 기록이 없는 아이 ${out}명은 빠졌어요.</p>` : ''}`;
  const rank = `<div class="card"><h2>또래와 견주면</h2><p class="sub">또래 100명 중 키 순서예요. 1등이 가장 커요.</p>${L.map(({ name, last: p }) => { const d = p.v - p.med; return `<div class="sibr"><p><b>${name}</b><strong>${p.rank}등</strong></p><i class="pg"><i style="width:${Math.max(3, Math.round(p.pct))}%"></i></i><small>${same(d) ? '또래 중간과 똑같아요' : `또래 중간보다 ${n1(Math.abs(d))}cm ${d > 0 ? '커요' : '작아요'}`}</small></div>` }).join('')}</div>`;
  const Y = L.map(x => ({ ...x, y: yearUp(x.K, x.T) })), year = Y.some(x => x.y) ? `<div class="card"><h2>1년 동안 자란 키</h2><div class="sib2">${Y.map(x => `<div><small>${x.name}</small>${x.y ? `<b>${x.y.v < -.04 ? '−' : '+'}${n1(Math.abs(x.y.v))}cm${x.y.sure ? '' : '<i>쯤</i>'}</b>` : '<em>1년 전 기록이 없어요</em>'}</div>`).join('')}</div></div>` : '';
  return `<div>${wall}${rank}${year}</div><div>${then(L)}<div class="card"><h2>자란 길 겹쳐 보기</h2><div class="chart" id="sWay"></div><p class="sub">${new Set(L.map(x => x.K.sex)).size > 1 ? '남아와 여아는 크는 때가 달라서 등수는 따로 계산해요.' : '같은 나이에서 위에 있을수록 그때 더 컸어요.'}</p></div></div>`;
}
function then(L) {
  const can = L.filter(B => olders(L, B).length); if (!can.length) {
    const [a, b] = [...L].sort((p, q) => q.last.m - p.last.m).filter((x, i, A) => !i || i === A.length - 1); if (a.last.m - b.last.m <= 2) return '';
    return `<div class="card"><h2>같은 나이 때 견주기</h2><p class="sub">${josa(a.name, '이', '가')} ${b.name} 나이(${ageText(b.last.m)})였을 때 잰 키가 없어요. 예전 기록을 넣으면 그때와 견줘 드려요.</p><button type="button" class="btn2 full" data-old="${a.i}">${a.name} 예전 키 넣기</button></div>`;
  }
  const B = can.find(x => x.i === who) || can.reduce((a, b) => b.last.m < a.last.m ? b : a), O = olders(L, B), o = O[0], d = Math.round(o.cm * 10) / 10 - B.last.v, day = x => x.K.birth ? C.dayAt(x.K.birth, B.last.m).slice(0, 7).split('-').map(Number) : null;
  const one = (cm, sex, name, sub, on, sure) => `<div${on ? ' class="on"' : ''}><svg viewBox="0 0 100 ${H}" aria-hidden="true"><g transform="translate(50 ${H - 2})">${B.last.m < 12 ? `<image href="${WHO.lie}" x="-48" y="-56" width="96" height="54.6"/>` : figure({ cm, m: B.last.m, sex })}</g></svg><b>${n1(cm)}cm${sure ? '' : '<i>쯤</i>'}</b><small>${name}</small><small>${sub}</small></div>`, H = B.last.m < 12 ? 60 : Math.ceil(Math.max(B.last.v, ...O.slice(0, 3).map(x => x.cm)) + 6);
  return `<div class="card">${can.length > 1 ? `<div class="chips sib-w" role="group" aria-label="누구 나이 때로 견줄지">${can.map(x => `<button type="button" data-who="${x.i}" data-f="w-${x.i}" aria-pressed="${x === B}">${x.name} 나이 때</button>`).join('')}</div>` : ''}<h2 class="hero then"><small>${B.name} 나이였을 때 ${josa(o.name, '은', '는')}</small>${ageText(B.last.m)}에 ${n1(o.cm)}cm${o.sure ? '' : '쯤'}, ${same(d) ? `${josa(B.name, '과', '와')} 같았어요` : `${B.name}보다 ${n1(Math.abs(d))}cm ${d > 0 ? '컸어요' : '작았어요'}`}</h2>
  <div class="same n${Math.min(4, O.length + 1)}">${O.slice(0, 3).map(x => { const q = day(x); return one(x.cm, x.K.sex, `그때 ${x.name}`, q ? `${q[0]}년 ${q[1]}월` : ageText(B.last.m), false, x.sure) }).join('')}${one(B.last.v, B.K.sex, `지금 ${B.name}`, ageText(B.last.m), true, true)}</div>${O.slice(0, 3).some(x => !x.sure) ? '<p class="sub">\'쯤\'은 앞뒤 기록으로 어림한 키예요.</p>' : ''}</div>`;
}
export function bindSibs(el, { redraw, add }) {
  el.querySelectorAll('[data-who]').forEach(b => { b.onclick = () => { who = +b.dataset.who; redraw() } }); el.querySelectorAll('[data-old]').forEach(b => { b.onclick = () => add(+b.dataset.old) });
}
const size = el => [Math.max(200, Math.min(560, el.clientWidth || 320)), parseFloat(getComputedStyle(document.documentElement).fontSize) / 16];
// 자리보다 긴 글은 먼저 작게 쓰고, 그래도 길면 뒤를 자른다
const fit = (t, room, fs) => { const s = Math.max(10, Math.min(fs, room / t.length)), n = Math.floor(room / s); return [t.length > n ? t.slice(0, Math.max(1, n - 1)) + '…' : t, s] };
export function sibDraw() {
  const L = sibs(); if ($('#sWall')) wall($('#sWall'), L); if ($('#sWay')) way($('#sWay'), L);
}
function wall(el, L) {
  const [W, k] = size(el), fs = 13 * k, lie = x => x.last.m < 12, need = L.map(x => lie(x) ? x.last.v / .705 : Math.max(x.last.v * .43, 38)), sum = need.reduce((a, b) => a + b), room = W - 32, tall = Math.max(...L.map(x => lie(x) ? x.last.v * .81 : x.last.v)), two = L.length === 2, head = (two ? 74 : 40) * k, floor = 50 * k, sc = Math.min((Math.min(420, 340 * Math.max(1, k * .95)) - head - floor) / tall, room / sum), H = Math.round(head + tall * sc + floor), foot = H - floor + 10;
  let x = 16, g = ''; const at = need.map(n => { const w = room * n / sum; x += w; return [x - w / 2, w] });
  L.forEach((p, i) => {
    const [cx, w] = at[i], lw = p.last.v / .705 * sc, top = lie(p) ? foot - lw * .5687 * .8 : foot - p.last.v * sc, [nm, s] = fit(p.name, w, fs), ag = ageText(p.last.m).replace('만 ', ''), [a, s2] = fit(ag, w, 12 * k), v = `${n1(p.last.v)}cm`;
    g += lie(p) ? `<image href="${WHO.lie}" x="${f1(cx - lw / 2)}" y="${f1(foot - lw * .5687)}" width="${f1(lw)}" height="${f1(lw * .5687)}"/>` : `<g transform="translate(${f1(cx)} ${f1(foot)}) scale(${sc.toFixed(4)})">${figure({ cm: p.last.v, m: p.last.m, sex: p.K.sex })}</g>`;
    g += `<text class="wl-v" x="${f1(cx)}" y="${f1(top - 8)}" text-anchor="middle" style="font-size:${f1(Math.min(20 * k, w / (v.length * .6)))}px">${v}</text><text class="wl-n" x="${f1(cx)}" y="${f1(H - 23 * k)}" text-anchor="middle" style="font-size:${f1(s)}px">${nm}</text><text class="wl-a" x="${f1(cx)}" y="${f1(H - 8 * k)}" text-anchor="middle" style="font-size:${f1(s2)}px">${a}</text>`;
  });
  if (two && !L.some(lie)) {
    // 두 키의 차이: 위쪽 가운데에 글, 작은 아이 쪽 끝에 주황 막대
    const [a, b] = L.map(p => foot - p.last.v * sc), d = Math.abs(L[0].last.v - L[1].last.v), t = same(d) ? '키가 같아요' : `${n1(d)}cm 차이`, w = t.length * fs * .82 + 26 * k, sx = a > b ? 8 : W - 8;
    g += `<rect class="wl-d" x="${f1(W / 2 - w / 2)}" y="${f1(10 * k)}" width="${f1(w)}" height="${f1(27 * k)}" rx="${f1(13.5 * k)}"/><text class="wl-t" x="${W / 2}" y="${f1(28.5 * k)}" text-anchor="middle" style="font-size:${f1(14 * k)}px">${t}</text>${same(d) ? '' : `${Math.abs(a - b) > 30 * k ? `<path d="M${f1(at[a < b ? 0 : 1][0] + (sx > W / 2 ? 1 : -1) * 34)} ${f1(Math.min(a, b))}H${sx}" stroke="var(--me)" stroke-width="2" stroke-dasharray="4 5"/>` : ''}<path d="M${sx} ${f1(a)}V${f1(b)}" stroke="var(--me)" stroke-width="5" stroke-linecap="round"/>`}`;
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${L.map(p => `${p.name} ${ageText(p.last.m)} ${n1(p.last.v)}cm`).join(', ')}"><rect class="wl-f" y="${f1(H - floor)}" width="${W}" height="${f1(floor)}"/>${g}</svg>`;
}
function way(el, L) {
  const [W, k] = size(el), a0 = Math.min(...L.map(x => x.T[0].m)), b0 = Math.max(...L.map(x => x.last.m)), pad = Math.max(3, (b0 - a0) * .04), a = a0 - pad, b = b0 + pad, H = Math.round(240 * Math.max(1, k * .95)), l = 34 * k, r = 14, t = 26 * k, f = 28 * k, vs = L.flatMap(x => x.T.map(p => p.v)); let lo = Math.min(...vs), hi = Math.max(...vs); const q = Math.max(6, hi - lo) * .08; lo -= q; hi += q;
  const X = m => l + (m - a) / (b - a) * (W - l - r), Y = v => t + (hi - v) / (hi - lo) * (H - t - f), sy = [1, 2, 5, 10, 20, 50].find(s => (hi - lo) / s <= 6) || 50, young = b0 <= 36, sx = (young ? [1, 2, 3, 6, 12] : [12, 24, 36, 48, 72]).find(s => (b - a) / s <= Math.min(7, (W - l - r) / ((young ? 48 : 34) * k))) || 72; let g = '';
  for (let v = Math.ceil(lo / sy) * sy; v <= hi; v += sy) g += `<path d="M${f1(l)} ${f1(Y(v))}H${W - r}" stroke="var(--soft)"/><text x="${f1(l - 6)}" y="${f1(Y(v) + 4)}" text-anchor="end">${v}</text>`;
  for (let m = Math.ceil(Math.max(0, a) / sx) * sx; m <= b; m += sx) g += `<text x="${f1(X(m))}" y="${f1(H - 8)}" text-anchor="middle">${young ? m + '개월' : m / 12 + '세'}</text>`;
  L.forEach((x, i) => { const c = COLOR[i], P = x.T.map(p => [X(p.m), Y(p.v)]); g += `<path d="M${P.map(p => p.map(f1).join(' ')).join('L')}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>${P.map(p => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${x.T.length > 14 ? 3.5 : 5}" fill="${c}" stroke="var(--card)" stroke-width="2"/>`).join('')}` });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${L.map(x => `${x.name}: ${x.T.map(p => `${ageText(p.m)} ${n1(p.v)}cm`).join(', ')}`).join('. ')}">${g}</svg><p class="legend">${L.map((x, i) => `<span><i style="background:${COLOR[i]}"></i>${x.name}</span>`).join('')}</p>`;
}
