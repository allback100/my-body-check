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
  const ahead = kind === 'height' && last.m >= 24 && last.m < b, seen = M.filter(p => p.m >= a && p.m <= b), [W, fk] = size(el), H = 250, L = 34 * fk, R = 34 * fk, top = 30 * fk, D = 26 * fk;
  const ms = Array.from({ length: 61 }, (_, i) => a + (b - a) * i / 60), curves = [[15, -1.036], [50, 0], [85, 1.036]].map(([p, z]) => [p, ms.map(m => C.lmsX(C.lmsAt(kind, sex, m), z))]);
  let y0 = Math.min(...curves[0][1], ...T.map(p => p.v), ...seen.map(p => p.v)), y1 = Math.max(...curves[2][1], ...T.map(p => p.v), ...seen.map(p => p.v)); const pad = (y1 - y0) * .05; y0 -= pad; y1 += pad;
  const X = m => L + (m - a) / (b - a) * (W - L - R), Yv = v => top + (y1 - v) / (y1 - y0) * (H - top - D), Y = p => Yv(p.v), sy = [1, 2, 5, 10, 20, 50].find(s => (y1 - y0) / s <= 6) || 50;
  let g = ''; for (let v = Math.ceil(y0 / sy) * sy; v <= y1; v += sy) g += `<line x1="${f1(L)}" x2="${f1(W - R)}" y1="${f1(Yv(v))}" y2="${f1(Yv(v))}" stroke="var(--soft)"/><text x="${f1(L - 6)}" y="${f1(Yv(v) + 4)}" text-anchor="end">${v}</text>`;
  for (const [m, t] of xTicks(a, b, W - L - R, fk)) g += `<text x="${f1(X(m))}" y="${H - 8}" text-anchor="middle">${t}</text>`;
  const at = v => v.map((q, i) => [X(ms[i]), Yv(q)]), [low, half, high] = curves.map(c => at(c[1])); // 또래와 비슷한 구간(100명 중 15~85등)과 또래 중간
  g += `<path d="${path([...high, ...low.reverse()])}z" fill="var(--band)"/><path d="${path(half)}" fill="none" stroke="var(--curve)" stroke-width="2"/><text x="${f1(W - R + 5)}" y="${f1(half.at(-1)[1] + 4)}">중간</text>`;
  if (ahead) { const N = 30; g += `<path d="${path(Array.from({ length: N + 1 }, (_, i) => { const m = last.m + (b - last.m) * i / N; return [X(m), Yv(C.lmsX(C.lmsAt(kind, sex, m), last.z))] }))}" fill="none" stroke="var(--me)" stroke-width="2" stroke-dasharray="5 4"/>` }
  const small = T.length > 14 && range !== 'near' || W / T.length < 14;
  if (seen.length) g += `<path d="${path(seen.map(p => [X(p.m), Y(p)]))}" fill="none" stroke="var(--mate)" stroke-width="2"/>${dotsOf(seen, X, Y, 'var(--mate)', -1, true)}`;
  g += `<path d="${path(T.map(p => [X(p.m), Y(p)]))}" fill="none" stroke="var(--me)" stroke-width="2.5" stroke-linejoin="round"/>${dotsOf(T, X, Y, 'var(--me)', on, small)}`;
  // 등수 이름표: 마지막, 보고 있는 것, 처음, 나머지 순서로 붙이고 겹치면 뺀다. 선이 지나가는 쪽을 피한다
  const put = []; for (const p of [...new Set([T.at(-1), T.find(q => q.i === on), T[0], ...T])].filter(Boolean)) {
    const j = T.indexOf(p), t = p.rank + '등', w = (t.length * 8 + 12) * fk, h = 20 * fk, x = C.clamp(X(p.m), L + w / 2, W - w / 2 - 2), last = p === T.at(-1), nx = T[j + 1] || T[j - 1], under = nx && Y(nx) < Y(p), spots = [Y(p) - 12 - h, Y(p) + 12]; if (under) spots.reverse();
    const y = spots.find(q => q > 1 && q + h < H - D && put.every(o => Math.abs(o.x - x) > (o.w + w) / 2 + 3 || Math.abs(o.y - q) > h + 2)); if (y == null) continue; put.push({ x, y, w });
    g += `<rect x="${f1(x - w / 2)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(h / 2)}" fill="${last ? 'var(--me)' : 'var(--card)'}" stroke="var(--me)" stroke-width="1.5"/><text x="${f1(x)}" y="${f1(y + h / 2 + 4.5 * fk)}" text-anchor="middle" class="hn${last ? '' : ' in'}">${t}</text>`;
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${NAME[kind]} 성장 곡선. ${name}: ${spoken(T, unit)}">${g}</svg>${key([['k-band', '또래와 비슷한 구간'], ['k-me', name], ...(ahead ? [['k-dash', '지금 등수를 지킬 때']] : []), ...(mate ? [['k-mate', seen.length ? mate.name : `${mate.name} (이 나이 기록 없음)`]] : [])])}`;
  const tag = (p, who) => `${who}${ageText(p.m)} ${n1(p.v)}${unit}, ${p.rank}등`; tips(el, W, [...T.map(p => ({ x: X(p.m), y: Y(p), t: tag(p, '') })), ...seen.map(p => ({ x: X(p.m), y: Y(p), t: tag(p, mate.name + ' ') }))]);
}
