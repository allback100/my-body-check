// '앞으로' 메뉴의 그림 둘: 나란히 선 아이, 문틀 키 재기
import { figure } from './figure.js';
import { WHO } from './img.js';
import { n1 } from './state.js';
const f1 = v => (+v).toFixed(1), font = () => 13 * parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
// 한글 한 칸, 숫자 반 칸쯤으로 어림한 글자 폭
const wide = (t, fs) => [...t].reduce((a, c) => a + (/[가-힣]/.test(c) ? .94 : /[ .,]/.test(c) ? .3 : .62), 0) * fs;

/* 보여 줄 나이 세 개까지. now: 지금 나이(개월), to: 끝 나이. 가까운 때, 중간, 다 컸을 때를 고른다 */
export function picks(now, to) {
  const a = Math.floor(now / 12), z = Math.min(18, Math.floor(to / 12)), g = z - a; if (g <= 0) return [];
  return [...new Set(g <= 3 ? [...Array(g)].map((_, k) => a + 1 + k) : [a + Math.round(g * .3), a + Math.floor(g * .55), z])];
}
const baby = (p, S, x, foot) => { const w = p.cm / .705 * S; return `<image href="${WHO.lie}" x="${f1(x - w * .5)}" y="${f1(foot - w * .5687)}" width="${f1(w)}" height="${f1(w * .5687)}"/>` };
const need = p => p.m < 12 ? p.cm * 1.42 : p.cm * .42;

/* 나란히 선 아이. 키 비율 그대로 그린다. L: [{ cm, m, sex, name }] 첫째가 지금 */
export function row(el, L) {
  const W = Math.max(200, el.clientWidth || 320), fs = font(), least = p => Math.max(wide('174.8', fs * 1.08), wide(p.name, fs)) + 6; while (L.length > 2 && L.reduce((a, p) => a + least(p), 0) > W - 8) L = L.filter((_, i) => i !== 1);
  const top = Math.max(...L.map(p => p.cm)), head = fs * 1.9, H0 = 236, room = W - 8;
  let S = (H0 - head) / top; const width = () => L.map(p => Math.max(least(p), need(p) * S)); while (width().reduce((a, b) => a + b) > room && S > .2) S *= .97;
  const w = width(), spare = (room - w.reduce((a, b) => a + b)) / L.length, foot = head + top * S, H = foot + fs * 4.1; let x = 4;
  const mid = w.map(v => { x += v + spare; return x - (v + spare) / 2 }), unit = w.every(v => v + spare > wide('174.8cm', fs * 1.08) + 6) ? 'cm' : '';
  const g = L.map((p, i) => `<ellipse cx="${f1(mid[i])}" cy="${f1(foot)}" rx="${f1(Math.min(p.cm * S * .19, w[i] / 2))}" ry="4" class="sc-g"/>${p.m < 12 ? baby(p, S, mid[i], foot) : `<g transform="translate(${f1(mid[i])} ${f1(foot)}) scale(${S.toFixed(4)})">${figure(p)}</g>`}<text x="${f1(mid[i])}" y="${f1((p.m < 12 ? foot - p.cm / .705 * S * .5687 : foot - p.cm * S) - fs * .55)}" text-anchor="middle" class="ah-v${i ? '' : ' me'}">${n1(p.cm)}${unit}</text><text x="${f1(mid[i])}" y="${f1(foot + fs * 1.45)}" text-anchor="middle" class="ah-n${i ? '' : ' me'}">${p.name}</text>`).join('');
  const chip = L.slice(1).map((p, i) => { const t = `+${n1(p.cm - L[i].cm)}${unit}`, cw = wide(t, fs) + fs * .9, cx = (mid[i] + mid[i + 1]) / 2, y = foot + fs * 2.15; return `<rect x="${f1(cx - cw / 2)}" y="${f1(y)}" width="${f1(cw)}" height="${f1(fs * 1.6)}" rx="${f1(fs * .8)}" class="ah-c"/><text x="${f1(cx)}" y="${f1(y + fs * 1.17)}" text-anchor="middle" class="ah-t">${t}</text>` }).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${f1(H)}" role="img" aria-label="${L.map(p => `${p.name} ${n1(p.cm)}cm`).join(', ')}">${g}${chip}</svg>`;
}

/* 문틀 키 재기. me: 지금, was: 잰 기록, will: 예상(앞에 있는 것을 먼저 넣는다). 줄이 겹치면 덜 중요한 것을 뺀다 */
export function pickMarks(me, was, will, gap) { const L = [me], far = p => L.every(q => Math.abs(q.cm - p.cm) >= gap); for (const p of [...will, ...was]) if (far(p)) L.push(p); return L.sort((a, b) => b.cm - a.cm) }
export function door(el, { me, was, will }) {
  const W = Math.max(200, el.clientWidth || 320), fs = font(), top = Math.max(me.cm, ...was.map(p => p.cm), ...will.map(p => p.cm)) + 5, all = [me, ...was, ...will];
  const lab = Math.max(...all.map(p => wide(`${n1(p.cm)}cm`, fs * 1.08) + wide(p.name, fs * .94))) + fs, stand = me.m >= 12;
  const S = Math.min(500 / top, stand ? Math.max(W - lab - 26, 84) / (me.cm * .46) : 9), H = top * S + 12, foot = H - 10, y = cm => foot - cm * S, x1 = W - lab, cx = 14 + (x1 - 14) / 2, L = pickMarks(me, was, will, fs * 1.35 / S);
  const line = p => `<g class="${p === me ? 'me' : p.soft ? 'soft' : ''}"><path d="M14 ${f1(y(p.cm))}H${f1(x1 - 4)}"/><text x="${f1(x1 + 2)}" y="${f1(y(p.cm) + fs * .38)}"><tspan class="dr-v">${n1(p.cm)}cm</tspan><tspan dx="${f1(fs * .35)}" class="dr-n">${p.name}</tspan></text></g>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${f1(H)}" role="img" aria-label="${L.map(p => `${p.name} ${n1(p.cm)}cm${p.soft ? ' 예상' : ''}`).join(', ')}"><rect x="6" width="${f1(W - 6)}" height="${f1(foot)}" rx="4" class="dr-w"/><rect width="14" height="${f1(foot)}" rx="3" class="dr-f"/><path d="M0 ${f1(foot)}H${W}" class="dr-b"/>${L.filter(p => p !== me).map(line).join('')}${stand ? `<g transform="translate(${f1(cx)} ${f1(foot)}) scale(${S.toFixed(4)})">${figure({ ...me })}</g>` : ''}${line(me)}</svg>`;
}
