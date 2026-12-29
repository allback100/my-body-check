// 등수 그림: 언덕, 줄 세우기
import * as C from './calc.js';
import { n1 } from './state.js';
import { figure, SOFT } from './figure.js';
import { WHO } from './img.js';
const f1 = v => (+v).toFixed(1), UNIT = { height: 'cm', weight: 'kg', bmi: '' };
const size = (el, max = 560) => [Math.max(220, Math.min(max, el.clientWidth || 340)), parseFloat(getComputedStyle(document.documentElement).fontSize) / 16];
const kid = (G, m, cm, h, x, y, soft) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(h * .2)}" ry="${f1(h * .035)}" fill="#173026" opacity=".13"/><g transform="translate(${f1(x)} ${f1(y)}) scale(${(h / cm).toFixed(4)})">${figure({ cm, m, sex: G.sex, soft })}</g>`;
// 주황 말풍선. (x, y) 는 꼬리 끝
const bubble = (x, y, t, fk, W) => { const w = (t.length * 9.5 + 20) * fk, h = 26 * fk, cx = C.clamp(x, w / 2 + 2, W - w / 2 - 2); return `<path d="M${f1(x - 6)} ${f1(y - 8)}L${f1(x)} ${f1(y)}L${f1(x + 6)} ${f1(y - 8)}z" fill="var(--me)"/><rect x="${f1(cx - w / 2)}" y="${f1(y - 7 - h)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(h / 2)}" fill="var(--me)"/><text x="${f1(cx)}" y="${f1(y - 7 - h / 2 + 5 * fk)}" text-anchor="middle" class="ra-b">${t}</text>` };
// 말풍선이 옆 사람을 가리지 않게 위로 올렸을 때 이어 주는 선
const stem = (x, a, b) => b - a > 3 ? `<path d="M${f1(x)} ${f1(a)}V${f1(b)}" stroke="var(--me)" stroke-width="2"/>` : '';
const svg = (W, H, label, g, y = 0) => `<svg viewBox="0 ${f1(y)} ${f1(W)} ${f1(H - y)}" role="img" aria-label="${label}">${SOFT}${g}</svg>`;

/* 언덕: 같은 나이 또래가 많이 모인 값일수록 높다. 우리 아이가 제 자리에 선다. word: [더 큰 쪽 말, 더 작은 쪽 말] */
export function hill(el, { G, kind, p, name, word, side }) {
  const [W, fk] = size(el), top = 92 + 36 * fk, foot = top + 108, H = foot + 38 * fk, Z = 2.7, at = C.lmsAt(kind, G.sex, p.m), z = C.clamp(C.lmsZ(at, p.v), -2.35, 2.35), X = q => W / 2 + q / Z * W / 2, up = q => 100 * Math.exp(-q * q / 2), Y = q => foot - 8 - up(q), x = X(z);
  const line = (a, b) => Array.from({ length: 61 }, (_, i) => { const q = a + (b - a) * i / 60; return `${f1(X(q))} ${f1(Y(q))}` }).join('L'), area = (a, b, c) => `<path d="M${f1(X(a))} ${f1(foot)}L${line(a, b)}L${f1(X(b))} ${f1(foot)}z" fill="${c}"/>`;
  const lab = (q, t) => `<path d="M${f1(X(q))} ${f1(foot)}v5" stroke="var(--edge)" stroke-width="2"/><text x="${f1(X(q))}" y="${f1(foot + 18 * fk)}" text-anchor="middle">${t}</text><text x="${f1(X(q))}" y="${f1(foot + 33 * fk)}" text-anchor="middle" class="ra-v">${n1(C.lmsX(at, q))}${UNIT[kind]}</text>`;
  // 양쪽 사람 수. 언덕이 낮아 글자가 밖으로 나가는 쪽은 쓰지 않는다(아래 글에 같은 내용이 있다)
  const half = (Math.max(...word.map(t => t.length)) * 5.6 + 5) * fk, cnt = (dir, n, t) => { const c = dir < 0 ? Math.min(x - half, W / 2 + 12) : Math.max(x + half, W / 2 - 12), far = (c + dir * half * .85 - W / 2) / (W / 2) * Z; return up(far) + 8 < 38 * fk ? '' : `<text x="${f1(c)}" y="${f1(foot - 25 * fk)}" text-anchor="middle" class="ra-n">${n}명</text><text x="${f1(c)}" y="${f1(foot - 9 * fk)}" text-anchor="middle" class="ra-s">${t}</text>` };
  const cm = p.cm || C.lmsAt('height', G.sex, p.m)[1], w = 104, baby = `<image href="${WHO.lie}" x="${f1(C.clamp(x, w / 2, W - w / 2) - w / 2)}" y="${f1(Y(z) - w * .5687 + 6)}" width="${w}" height="${f1(w * .5687)}"/>`, tall = p.m < 12 ? 54 : 84;
  const y0 = Math.max(0, Math.min(Y(z) - tall - 13 - 26 * fk, Y(0) - 8)); // 맨 앞이나 맨 뒤면 위쪽 빈 곳을 줄인다
  el.innerHTML = svg(W, H, `100명 중 ${p.rank}등`, `<defs><linearGradient id="hA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd3b4"/><stop offset="1" stop-color="#cfeede"/></linearGradient><linearGradient id="hB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9a8"/><stop offset="1" stop-color="#fff0d8"/></linearGradient></defs>${area(-Z, z, 'url(#hA)')}${area(z, Z, 'url(#hB)')}${cnt(-1, 100 - p.rank, word[1])}${cnt(1, p.rank - 1, word[0])}<path d="M0 ${f1(foot)}H${f1(W)}" stroke="var(--edge)" stroke-width="2"/>${lab(-1.881, `${side[1]} 쪽`)}${lab(0, '또래 중간')}${lab(1.881, `${side[0]} 쪽`)}${p.m < 12 ? baby : kid(G, p.m, cm, 84, x, Y(z) + 3)}${bubble(x, Y(z) - tall - 2, `${name} ${p.rank}등`, fk, W)}`, y0);
}
// 줄 세우기(키): 또래 여섯 명과 우리 아이를 실제 키 비율로. 오른쪽이 큰 쪽(1등)
function lineKids(el, { G, p, name }) {
  const [W, fk] = size(el), t = C.lmsAt('height', G.sex, p.m), many = W / 7 > 40 * fk ? 7 : W / 5 > 40 * fk ? 5 : 3, L = { 7: [100, 90, 70, 50, 30, 10, 1], 5: [100, 75, 50, 25, 1], 3: [100, 50, 1] }[many], near = L.reduce((a, r, i) => Math.abs(r - p.rank) < Math.abs(L[a] - p.rank) ? i : a, 0); L[near] = p.rank;
  const v = L.map((r, i) => i === near ? p.v : C.lmsX(t, C.inv(1 - (r - .5) / 100))), big = Math.max(...v), H = 246, foot = H - 48 * fk, w = (W - 12) / many, S = Math.min((foot - 52 * fk) / big, w * 1.28 / (big * .41)), X = i => 6 + w * (i + .5), my = foot - p.v * S, tip = foot - Math.max(...v.slice(Math.max(0, near - 3), near + 4)) * S - 5;
  let g = `<rect width="${f1(W)}" height="${f1(foot + 12)}" rx="20" fill="var(--ra-sky)"/><path d="M0 ${f1(foot - 10)}H${f1(W)}v2a20 20 0 0 1-20 20H20a20 20 0 0 1-20-20z" fill="var(--ra-floor)"/>`;
  L.forEach((_, i) => { if (i !== near) g += kid(G, p.m, v[i], v[i] * S, X(i), foot, true) });
  g += `<path d="M4 ${f1(my)}H${f1(W - 4)}" stroke="var(--me)" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round"/>` + kid(G, p.m, p.v, p.v * S, X(near), foot) + stem(X(near), tip, my - 3) + bubble(X(near), tip, `${name} ${n1(p.v)}cm`, fk, W);
  L.forEach((r, i) => { const me = i === near; g += (me ? `<rect x="${f1(X(i) - 19 * fk)}" y="${f1(foot + 17 * fk)}" width="${f1(38 * fk)}" height="${f1(19 * fk)}" rx="${f1(9.5 * fk)}" fill="var(--me)"/>` : '') + `<text x="${f1(X(i))}" y="${f1(foot + 31 * fk)}" text-anchor="middle" class="${me ? 'ra-c' : 'ra-k'}">${r}등</text><text x="${f1(X(i))}" y="${f1(foot + 48 * fk)}" text-anchor="middle">${n1(v[i])}</text>` });
  el.innerHTML = svg(W, H + 5 * fk, `키 100명 중 ${p.rank}등`, g);
}
// 줄 세우기(몸무게, BMI): 둥근 파스텔 막대 100개. 오른쪽이 큰 쪽(1등)
function lineBars(el, { G, kind, p, name }) {
  const [W, fk] = size(el, 640), H = 214, t = C.lmsAt(kind, G.sex, p.m), foot = H - 24 * fk, top = 46 * fk, pad = 10, w = (W - pad * 2) / 100, V = Array.from({ length: 100 }, (_, i) => i + 1 === p.rank ? p.v : C.lmsX(t, C.inv(1 - (i + .5) / 100))), k = (foot - top) / Math.max(...V), mix = i => { const a = [255, 205, 170], b = [255, 236, 178], c = [150, 215, 186], q = i / 99, [m, n, r] = q < .5 ? [a, b, q * 2] : [b, c, q * 2 - 1]; return `rgb(${m.map((x, j) => Math.round(x + (n[j] - x) * r))})` };
  const x = pad + (100.5 - p.rank) * w, y = foot - p.v * k, my = foot - t[1] * k, u = UNIT[kind], far = Math.ceil(96 * fk / w), tip = foot - Math.max(...V.slice(Math.max(0, p.rank - 1 - (p.rank > 50 ? far : far >> 1)), p.rank)) * k - 4;
  el.innerHTML = svg(W, H, `100명 중 ${p.rank}등`, `<rect width="${f1(W)}" height="${f1(foot)}" rx="20" fill="var(--ra-sky)"/><clipPath id="lbC"><rect width="${f1(W)}" height="${f1(foot)}" rx="20"/></clipPath><g clip-path="url(#lbC)">${V.map((v, i) => i + 1 === p.rank ? '' : `<rect x="${f1(pad + (99 - i) * w + w * .1)}" y="${f1(foot - v * k)}" width="${f1(w * .8)}" height="${f1(v * k + 4)}" rx="${f1(w * .4)}" fill="${mix(i)}"/>`).join('')}<rect x="${f1(x - 5)}" y="${f1(y)}" width="10" height="${f1(p.v * k + 8)}" rx="5" fill="var(--me)" stroke="var(--ra-sky)" stroke-width="2"/></g><path d="M8 ${f1(my)}H${f1(W - 8)}" stroke="var(--ink2)" stroke-width="1.5" stroke-dasharray="2 5" stroke-linecap="round"/>${stem(x, tip, y - 1)}${bubble(x, tip, `${name} ${p.rank}등`, fk, W)}<text x="4" y="${f1(H - 6)}">100등 ${n1(V[99])}${u}</text><text x="${f1(W - 4)}" y="${f1(H - 6)}" text-anchor="end">1등 ${n1(V[0])}${u}</text>`);
}
// 키는 사람 그림으로, 몸무게·BMI 와 돌 전 아기는 막대로 그린다
export const people = (kind, m) => kind === 'height' && m >= 12;
export const lineup = (el, o) => (people(o.kind, o.p.m) ? lineKids : lineBars)(el, o);
