// 아이 성장 화면의 사람 그림. 단위는 cm, 발바닥 가운데가 (0,0), 위쪽이 음수라서 키가 그대로 그림의 높이가 된다
import { WHO } from './img.js';
const f1 = v => +v.toFixed(2);
const STEP = [1, 3, 5, 7, 9, 12, 15, 18];
// 그림마다 정수리 위와 신발 아래에 남는 빈칸(그림 높이의 천분율). 이만큼 빼고 재야 키가 자의 눈금과 꼭 맞는다
const GAP = { M: [[58, 17], [58, 10], [60, 10], [62, 10], [64, 10], [66, 10], [68, 10], [68, 10]], F: [[58, 17], [75, 15], [75, 15], [77, 15], [77, 15], [77, 15], [77, 10], [79, 10]], mom: [79, 10], dad: [68, 10] };
/* 한 사람. cm: 키, m: 나이(개월), sex, soft: 또래처럼 옅은 석고상으로, who: 'mom'|'dad'
   그림은 너비와 높이가 .62 : 1.12 이고, 머리카락 끝부터 신발 바닥까지가 키와 같다 */
export function figure({ cm, m, sex, soft, who }) {
  const a = m / 12, i = STEP.reduce((p, v, j) => Math.abs(v - a) <= Math.abs(STEP[p] - a) ? j : p, 0), n = who || `k${sex.toLowerCase()}${STEP[i]}`, [t, b] = who ? GAP[who] : GAP[sex][i], h = cm / (1 - (t + b) / 1000), w = h * .62 / 1.12;
  return `<image href="${WHO[n]}" x="${f1(-w / 2)}" y="${f1(-cm - h * t / 1000)}" width="${f1(w)}" height="${f1(h)}"${soft ? ' filter="url(#soft)"' : ''}/>`;
}
const SOFT = '<filter id="soft" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix values=".15 .33 .06 0 .40 .15 .33 .06 0 .47 .15 .33 .06 0 .44 0 0 0 1 0"/></filter>';

/* 키 재는 자 앞에 나란히 선(돌 전에는 누운) 모습. el 의 너비에 맞춰 그린다
   people: [{ cm, m, sex, name, flat, top }] 첫째가 우리 아이. top: 이 그림에서 그 사람이 가장 클 때의 키(자리와 배율을 고정한다). h: 가장 큰 그림 높이. still: 나이를 바꿔도 그림 높이가 그대로다 */
export function scene(el, people, { h = 250, still } = {}) {
  const W = Math.max(200, el.clientWidth || 320), k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, fs = 13 * k, me = people[0], lie = me.m < 12, n1 = v => (Math.round(v * 10) / 10).toLocaleString('ko-KR');
  const tall = p => Math.max(p.top || 0, p.cm), top = Math.max(...people.map(tall)); // 자의 끝
  let g = '', H = h;
  // 이름이 자리보다 길면 짧은 이름(alt)으로 바꾸고, 좁으면 단위를 뺀다(자에 cm 눈금이 있다)
  const names = (x, y, p, anchor = 'middle', room = W) => `<text x="${f1(x)}" y="${f1(y - fs * 1.18)}" text-anchor="${anchor}" class="sc-n">${p.name.length * fs > room && p.alt || p.name}</text><text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" class="sc-v">${n1(p.cm)}${room < fs * 4.4 ? '' : 'cm'}</text>`;
  if (lie) {
    // 누워서 재는 아기: 자는 아래에 가로로, 발이 0. 앞으로 커 갈 것까지 생각해 배율을 정한다
    const big = still ? 78 : Math.max(...people.map(p => p.cm)), n = people.length, S = Math.min((W - 28) / (big * 1.06), ((h - 44 * k) / n - fs * 2.6) / (big * .4)), len = big * 1.06 * S, x0 = (W - len) / 2, row = big * .4 * S + fs * 2.6; H = Math.round(still ? h : row * n + 44 * k);
    const by = H - 30 * k; people.forEach((p, i) => { const y = row * i + fs * 2.6 + p.cm * .2 * S; g += names(x0 + 2, y - p.cm * .2 * S - fs * .1, p, 'start') + `<ellipse cx="${f1(x0 + p.cm * S / 2)}" cy="${f1(y + p.cm * .1 * S)}" rx="${f1(p.cm * S * .5)}" ry="${f1(p.cm * .13 * S)}" class="sc-g"/><g transform="translate(${f1(x0)} ${f1(y)}) rotate(90) scale(${f1(S)})">${figure(p)}</g>` });
    g += `<path d="M${f1(x0 + me.cm * S)} ${f1(fs * 2.6)}V${f1(by)}" class="sc-l"/><rect x="${f1(x0)}" y="${f1(by)}" width="${f1(len)}" height="${f1(24 * k)}" rx="5" class="sc-r"/>`;
    for (let c = 5; c < big * 1.05; c += 5) g += `<path d="M${f1(x0 + c * S)} ${f1(by)}v${c % 10 ? 4 : 8}" class="sc-t"/>` + (c % 20 ? '' : `<text x="${f1(x0 + c * S)}" y="${f1(by + 20 * k)}" text-anchor="middle" class="sc-s">${c}</text>`);
  } else {
    // 자리는 키에 맞춰 나누고, 옆 사람과 팔이 닿지 않는 크기까지만 키운다
    const rw = 34 * k, head = fs * 2.75, x0 = 10, left = x0 + rw + 8, room = W - left - 4, need = people.map(p => tall(p) * .41), sum = need.reduce((a, b) => a + b), S = Math.min((h - 14 - head) / top, room / sum), step = S * 20 > 26 * k ? 20 : 50; H = Math.round(head + top * S + 14); const foot = H - 14;
    let x1 = left; const mid = need.map(n => { const w = room * n / sum; x1 += w; return x1 - w / 2 });
    g += `<rect x="${x0}" y="${f1(foot - (top + 3) * S)}" width="${f1(rw)}" height="${f1((top + 3) * S)}" rx="5" class="sc-r"/>`;
    for (let c = 5; c <= top + 2; c += 5) if (S * 5 > 3 || c % 10 === 0) g += `<path d="M${f1(x0 + rw)} ${f1(foot - c * S)}h${c % 10 ? -5 : -9}" class="sc-t"/>` + (c % step ? '' : `<text x="${f1(x0 + rw - 11)}" y="${f1(foot - c * S + 4 * k)}" text-anchor="end" class="sc-s">${c}</text>`);
    people.forEach((p, i) => { const x = mid[i]; g += `<ellipse cx="${f1(x)}" cy="${f1(foot)}" rx="${f1(p.cm * S * .2)}" ry="5" class="sc-g"/><g transform="translate(${f1(x)} ${f1(foot)}) scale(${S.toFixed(4)})">${figure(p)}</g>` });
    const x = mid[0]; g += `<path d="M${f1(x0 + rw)} ${f1(foot - me.cm * S)}H${f1(x + me.cm * S * .09)}" class="sc-l"/><path d="M${f1(x0 + rw)} ${f1(foot - me.cm * S)}l7 -4.5v9z" fill="var(--me)"/>`;
    people.forEach((p, i) => { g += names(mid[i], foot - p.cm * S - fs * .5, p, 'middle', room * Math.min(...need) / sum) });
  }
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${people.map(p => `${p.name} ${n1(p.cm)}cm`).join(', ')}">${SOFT}${g}</svg>`;
}
