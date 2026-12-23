// 아이 성장 그래프: 성장 곡선, 등수 변화, 줄 세우기. 그림 너비를 화면에 맞춰 그려서 글자가 늘 같은 크기로 보인다
import * as C from './calc.js';
import { n1 } from './state.js';

export const NAME = { height: '키', weight: '몸무게', bmi: 'BMI' }, UNIT = { height: 'cm', weight: 'kg', bmi: '' };
export const SIDE = { height: ['큰', '작은'], weight: ['무거운', '가벼운'], bmi: ['높은', '낮은'] };
export const ageText = m => { m = Math.floor(m); return m < 24 ? `${m}개월` : `만 ${m / 12 | 0}세${m % 12 ? ` ${m % 12}개월` : ''}` };
const f1 = v => v.toFixed(1), path = L => 'M' + L.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L');
// 그림 너비와 글자 크기. 글자 크기 설정(rem)을 따라간다
const size = (el, max = 560) => [Math.max(220, Math.min(max, el.clientWidth || 340)), parseFloat(getComputedStyle(document.documentElement).fontSize) / 16];
// 가로 눈금: 세 돌 전에는 개월로, 그 뒤에는 해로 끊는다. 큰 아이의 짧은 기간은 '7세 3개월'처럼 쓴다
function xTicks(a, b, room, fk) {
  const old = b > 36, fine = old && b - a < 24, step = (fine ? [3, 6, 12] : old ? [12, 24, 36, 48] : [1, 2, 3, 6, 12]).find(s => (b - a) / s <= Math.min(7, room / ((fine ? 64 : 44) * fk))) || (old && !fine ? 72 : 12), L = [];
  for (let m = Math.ceil(a / step) * step; m <= b; m += step) L.push([m, old ? `${m / 12 | 0}세${m % 12 ? ` ${m % 12}개월` : ''}` : m + '개월']); return L;
}

// 점 가까이 손가락을 대면 나이·값·등수를 보여 준다. pts: [{x, y, t}]
function tips(el, W, pts) {
  const svg = el.querySelector('svg'), tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; svg.after(tip);
  const show = e => {
    const r = svg.getBoundingClientRect(), s = r.width / W, x = (e.clientX - r.left) / s, y = (e.clientY - r.top) / s, far = p => Math.abs(p.x - x) + Math.abs(p.y - y) * .25, p = pts.reduce((a, b) => far(b) < far(a) ? b : a);
    tip.textContent = p.t; tip.hidden = false; const w = tip.offsetWidth / 2; tip.style.left = C.clamp(p.x * s, w, Math.max(w, r.width - w)) + 'px'; tip.style.top = Math.max(p.y * s - 6, tip.offsetHeight * 1.1) + 'px';
  };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show); svg.addEventListener('pointerleave', () => { tip.hidden = true });
}
const dotsOf = (T, X, Y, color, on, small) => T.map(p => `<circle cx="${f1(X(p.m))}" cy="${f1(Y(p))}" r="${p.i === on ? 7 : small ? 3.5 : 5}" fill="${color}" stroke="var(--card)" stroke-width="2"/>`).join('');
const spoken = (T, unit) => T.map(p => `${ageText(p.m)} ${n1(p.v)}${unit} ${p.rank}등`).join(', ');
const key = L => L.length > 1 ? `<p class="legend">${L.map(([c, t]) => `<span><i class="${c}"></i>${t}</span>`).join('')}</p>` : '';

/* 성장 곡선. range: near(기록 둘레) | all(태어나서 만 18세까지). mate: 겹쳐 볼 다른 아이 {G, name} */
export function curve(el, { G, kind, on, range, name, mate }) {
  const T = C.track(G, kind), sex = G.sex, unit = UNIT[kind];
  if (!T.length) { el.innerHTML = `<p class="sub">${kind === 'bmi' ? 'BMI는 만 2세부터, 키와 몸무게가 둘 다 있을 때 보여요.' : '이 항목의 기록이 없어요.'}</p>`; return }
  const lo = kind === 'bmi' ? 24 : 0, last = T.at(-1), M = mate ? C.track(mate.G, kind) : [];
  let a = lo, b = 227; if (range !== 'all') { a = Math.max(lo, T[0].m - 9); b = Math.min(227, last.m + 9); if (b - a < 24) { b = Math.min(227, a + 24); a = Math.max(lo, b - 24) } }
  // 지금 등수를 지킬 때의 앞날(점선). 두 돌 전에는 등수가 자주 바뀌어서 그리지 않는다
  const ahead = kind === 'height' && last.m >= 24 && last.m < b, seen = M.filter(p => p.m >= a && p.m <= b), [W, fk] = size(el), H = 250, L = 34 * fk, R = 40 * fk + 4, top = 12, D = 26 * fk;
  const ms = Array.from({ length: 61 }, (_, i) => a + (b - a) * i / 60), curves = [[3, -1.881], [25, -.674], [50, 0], [75, .674], [97, 1.881]].map(([p, z]) => [p, ms.map(m => C.lmsX(C.lmsAt(kind, sex, m), z))]);
  let y0 = Math.min(...curves[0][1], ...T.map(p => p.v), ...seen.map(p => p.v)), y1 = Math.max(...curves[4][1], ...T.map(p => p.v), ...seen.map(p => p.v)); const pad = (y1 - y0) * .05; y0 -= pad; y1 += pad;
  const X = m => L + (m - a) / (b - a) * (W - L - R), Yv = v => top + (y1 - v) / (y1 - y0) * (H - top - D), Y = p => Yv(p.v), sy = [1, 2, 5, 10, 20, 50].find(s => (y1 - y0) / s <= 6) || 50;
  // 선 끝 이름표가 겹치면 위아래로 똑같이 밀어서 한 줄 간격을 만든다
  const ends = curves.map(([, v]) => Yv(v.at(-1))); for (let k = 0; k < 40; k++) for (let i = 1; i < 5; i++) { const d = 12 * fk - (ends[i - 1] - ends[i]); if (d > 0) { ends[i - 1] += d / 2; ends[i] -= d / 2 } }
  for (let i = 4, y = 11 * fk - 4; i >= 0; i--, y += 12 * fk) y = ends[i] = Math.max(ends[i], y); // 맨 위 이름표가 그림 밖으로 나가지 않게(글자 높이 11, 글자는 4 아래에 쓴다)
  let g = ''; for (let v = Math.ceil(y0 / sy) * sy; v <= y1; v += sy) g += `<line x1="${f1(L)}" x2="${f1(W - R)}" y1="${f1(Yv(v))}" y2="${f1(Yv(v))}" stroke="var(--soft)"/><text x="${f1(L - 6)}" y="${f1(Yv(v) + 4)}" text-anchor="end">${v}</text>`;
  for (const [m, t] of xTicks(a, b, W - L - R, fk)) g += `<text x="${f1(X(m))}" y="${H - 8}" text-anchor="middle">${t}</text>`;
  curves.forEach(([p, v], n) => { g += `<path d="${path(v.map((q, i) => [X(ms[i]), Yv(q)]))}" fill="none" stroke="${p === 50 ? 'var(--ink2)' : 'var(--curve)'}" stroke-width="${p === 50 ? 2 : 1.5}"/><text x="${f1(W - R + 5)}" y="${f1(ends[n] + 4)}">${p === 50 ? 50 : 100 - p}등</text>` });
  if (ahead) { const N = 30; g += `<path d="${path(Array.from({ length: N + 1 }, (_, i) => { const m = last.m + (b - last.m) * i / N; return [X(m), Yv(C.lmsX(C.lmsAt(kind, sex, m), last.z))] }))}" fill="none" stroke="var(--me)" stroke-width="2" stroke-dasharray="5 4"/>` }
  const small = T.length > 14 && range !== 'near' || W / T.length < 14;
  if (seen.length) g += `<path d="${path(seen.map(p => [X(p.m), Y(p)]))}" fill="none" stroke="var(--mate)" stroke-width="2"/>${dotsOf(seen, X, Y, 'var(--mate)', -1, true)}`;
  g += `<path d="${path(T.map(p => [X(p.m), Y(p)]))}" fill="none" stroke="var(--me)" stroke-width="2.5" stroke-linejoin="round"/>${dotsOf(T, X, Y, 'var(--me)', on, small)}`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${NAME[kind]} 성장 곡선. ${name}: ${spoken(T, unit)}">${g}</svg>${key([['k-me', name], ...(ahead ? [['k-dash', '지금 등수를 지킬 때']] : []), ...(mate ? [['k-mate', seen.length ? mate.name : `${mate.name} (이 나이 기록 없음)`]] : [])])}`;
  const tag = (p, who) => `${who}${ageText(p.m)} ${n1(p.v)}${unit}, ${p.rank}등`; tips(el, W, [...T.map(p => ({ x: X(p.m), y: Y(p), t: tag(p, '') })), ...seen.map(p => ({ x: X(p.m), y: Y(p), t: tag(p, mate.name + ' ') }))]);
}

/* 등수 변화: 위가 1등, 아래가 100등 */
export function ranks(el, { G, kind, on, name, mate }) {
  const T = C.track(G, kind), M = mate ? C.track(mate.G, kind) : [], all = [...T, ...M]; if (T.length < 2) { el.innerHTML = ''; return false }
  let a = Math.min(...all.map(p => p.m)), b = Math.max(...all.map(p => p.m)); if (b - a < 6) { const c = (a + b) / 2; a = Math.max(0, c - 3); b = a + 6 }
  const [W, fk] = size(el), H = 210, L = 40 * fk, R = 16 * fk, top = 18 * fk, D = 26 * fk, X = m => L + (m - a) / (b - a) * (W - L - R), Yr = r => top + (r - 1) / 99 * (H - top - D), Y = p => Yr(p.rank);
  let g = `<rect x="${f1(L)}" y="${f1(Yr(15))}" width="${f1(W - L - R)}" height="${f1(Yr(85) - Yr(15))}" fill="var(--tint)"/>`;
  for (const r of [1, 25, 50, 75, 100]) g += `<line x1="${f1(L)}" x2="${f1(W - R)}" y1="${f1(Yr(r))}" y2="${f1(Yr(r))}" stroke="${r === 50 ? 'var(--curve)' : 'var(--line)'}"/><text x="${f1(L - 6)}" y="${f1(Yr(r) + 4)}" text-anchor="end">${r}등</text>`;
  for (const [m, t] of xTicks(a, b, W - L - R, fk)) g += `<text x="${f1(X(m))}" y="${H - 8}" text-anchor="middle">${t}</text>`;
  if (M.length) g += `<path d="${path(M.map(p => [X(p.m), Y(p)]))}" fill="none" stroke="var(--mate)" stroke-width="2"/>${dotsOf(M, X, Y, 'var(--mate)', -1, true)}`;
  g += `<path d="${path(T.map(p => [X(p.m), Y(p)]))}" fill="none" stroke="var(--me)" stroke-width="2.5" stroke-linejoin="round"/>${dotsOf(T, X, Y, 'var(--me)', on, W / T.length < 14)}`;
  // 처음·마지막·보고 있는 기록에만 숫자를 붙인다. 서로 가까우면 처음 것을 빼고, 선이 위로 지나가면 아래에 쓴다
  const pick = [...new Set([T.at(-1), T.find(p => p.i === on), T[0]].filter(Boolean))], put = []; for (const p of pick) { if (put.some(q => Math.abs(X(q.m) - X(p.m)) < 34 * fk && Math.abs(Y(q) - Y(p)) < 22 * fk)) continue; put.push(p); const j = T.indexOf(p), x = C.clamp(X(p.m), L + 14 * fk, W - R - 8 * fk), up = Y(p) - 11 > 12 * fk && !([T[j - 1], T[j + 1]].filter(Boolean).every(q => Y(q) < Y(p) - 1) && Y(p) + 12 + 11 * fk < H - D); g += `<text x="${f1(x)}" y="${f1(up ? Y(p) - 11 : Y(p) + 12 + 11 * fk)}" text-anchor="middle" class="hv">${p.rank}등</text>` }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${NAME[kind]} 등수 변화. ${name}: ${spoken(T, UNIT[kind])}">${g}</svg>${key([['k-me', name], ...(mate ? [['k-mate', M.length ? mate.name : `${mate.name} (기록 없음)`]] : [])])}`;
  const tag = (p, who) => `${who}${ageText(p.m)} ${p.rank}등 (${n1(p.v)}${UNIT[kind]})`; tips(el, W, [...T.map(p => ({ x: X(p.m), y: Y(p), t: tag(p, '') })), ...M.map(p => ({ x: X(p.m), y: Y(p), t: tag(p, mate.name + ' ') }))]);
  return true;
}

/* 줄 세우기: 같은 나이 또래 100명을 실제 값의 높이로 세운다. p: track() 의 한 기록 */
export function lineup(el, { G, kind, p, name }) {
  const [W, fk] = size(el, 640), t = C.lmsAt(kind, G.sex, p.m), H = 170, top = 30 * fk, foot = H - 20 * fk, w = (W - 2) / 100, V = Array.from({ length: 100 }, (_, i) => i + 1 === p.rank ? p.v : C.lmsX(t, C.inv(1 - (i + .5) / 100))), k = (foot - top) / Math.max(...V), [big, small] = SIDE[kind];
  const x = 1 + (p.rank - .5) * w, bars = V.map((v, i) => { const me = i + 1 === p.rank, q = me ? Math.max(w, 4) : w * .72; return `<rect x="${f1(1 + (i + .5) * w - q / 2)}" y="${f1(foot - v * k)}" width="${f1(q)}" height="${f1(v * k)}" rx="${f1(Math.min(q / 2, 2))}" fill="${me ? 'var(--me)' : i + 1 < p.rank ? 'var(--ahead)' : 'var(--behind)'}"/>` });
  const say = v => `${n1(v)}${UNIT[kind]}`, tw = 52 * fk; bars.push(bars.splice(p.rank - 1, 1)[0]);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${NAME[kind]} 100명 중 ${p.rank}등">${bars.join('')}<path d="M${f1(x)} ${f1(foot - p.v * k - 4)}V${f1(18 * fk)}" stroke="var(--ink2)"/><text x="${f1(C.clamp(x, tw, W - tw))}" y="${f1(13 * fk)}" text-anchor="middle" class="hv">${name} ${p.rank}등</text><text x="1" y="${f1(H - 5)}">1등 ${say(V[0])}</text><text x="${W - 1}" y="${f1(H - 5)}" text-anchor="end">100등 ${say(V[99])}</text></svg>`;
  return [big, small];
}
