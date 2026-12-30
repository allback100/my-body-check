// 아이 성장 화면의 사람 그림. 단위는 cm, 발바닥 가운데가 (0,0), 위쪽이 음수라서 키가 그대로 그림의 높이가 된다
import { WHO } from './img.js';
const f1 = v => +v.toFixed(2);
const STEP = [1, 3, 5, 8, 11, 14, 17, 19];
// 그림 위아래에 남긴 빈칸(그림 높이의 천분율). 이만큼 빼고 재야 키가 자의 눈금과 꼭 맞는다
const GAP = 2 / 480 * 1000;
/* 한 사람. cm: 키, m: 나이(개월), sex, soft: 또래처럼 옅은 석고상으로, who: 'mom'|'dad'
   그림은 너비와 높이가 266 : 480 이고, 머리카락 끝부터 신발 바닥까지가 키와 같다 */
const nameOf = (m, sex) => { const a = m / 12, i = STEP.reduce((p, v, j) => Math.abs(v - a) <= Math.abs(STEP[p] - a) ? j : p, 0); return `k${sex.toLowerCase()}${STEP[i]}` };
export const picOf = (m, sex) => WHO[nameOf(m, sex)]; // 나이에 맞는 아이 그림
export function figure({ cm, m, sex, soft, who }) {
  const n = who || nameOf(m, sex), t = GAP, h = cm / (1 - 2 * t / 1000), w = h * 266 / 480;
  return `<image href="${WHO[n]}" x="${f1(-w / 2)}" y="${f1(-cm - h * t / 1000)}" width="${f1(w)}" height="${f1(h)}"${soft ? ' filter="url(#soft)"' : ''}/>`;
}
const RATIO = 0.5687; // 누운 아기 그림의 높이 ÷ 너비
export const SOFT = '<filter id="soft" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix values=".15 .33 .06 0 .40 .15 .33 .06 0 .47 .15 .33 .06 0 .44 0 0 0 1 0"/></filter>';

/* 키 재는 자 앞에 나란히 선(돌 전에는 누운) 모습. el 의 너비에 맞춰 그린다
   people: [{ cm, m, sex, name, flat, top }] 첫째가 우리 아이. top: 이 그림에서 그 사람이 가장 클 때의 키(자리와 배율을 고정한다). h: 가장 큰 그림 높이. still: 나이를 바꿔도 그림 높이가 그대로다 */
export function scene(el, people, { h = 250, still } = {}) {
  const W = Math.max(200, el.clientWidth || 320), k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, fs = 13 * k, me = people[0], lie = me.m < 12, n1 = v => (Math.round(v * 10) / 10).toLocaleString('ko-KR');
  const tall = p => Math.max(p.top || 0, p.cm), top = Math.max(...people.map(tall)); // 자의 끝
  let g = '', H = h;
  // 이름이 자리보다 길면 짧은 이름(alt)으로 바꾸고, 좁으면 단위를 뺀다(자에 cm 눈금이 있다)
  const names = (x, y, p, anchor = 'middle', room = W) => `<text x="${f1(x)}" y="${f1(y - fs * 1.18)}" text-anchor="${anchor}" class="sc-n">${p.name.length * fs > room && p.alt || p.name}</text><text x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}" class="sc-v"${room < fs * 3.2 ? ` style="font-size:${f1(room / 3.2)}px"` : ''}>${n1(p.cm)}${room < fs * 4.4 ? '' : 'cm'}</text>`;
  if (lie) {
    // 누워서 재는 아기: 재는 판 그림에서 발바닥이 너비의 20.5%, 정수리가 91% 자리에 있다. 발을 자의 0에 맞추고 또래 중간은 자 위에 표시한다
    const peer = people[1], big = still ? 78 : Math.max(...people.slice(0, 2).map(p => p.cm)), S = Math.min((W - 12) / (big * 1.42), (h - 44 * k - fs * 2.7) / (big * .81)), w = me.cm / .705 * S; H = Math.round(still ? h : big * .81 * S + 44 * k + fs * 2.7);
    const by = H - 30 * k, x0 = (W - big * 1.42 * S) / 2 + big * .29 * S, len = big * 1.06 * S;
    g += `<image href="${WHO.lie}" x="${f1(x0 - w * .205)}" y="${f1(by - 3 - w * RATIO)}" width="${f1(w)}" height="${f1(w * RATIO)}"/><rect x="${f1(x0)}" y="${f1(by)}" width="${f1(len)}" height="${f1(24 * k)}" rx="5" class="sc-r"/>`;
    for (let c = 5; c < big * 1.05; c += 5) g += `<path d="M${f1(x0 + c * S)} ${f1(by)}v${c % 10 ? 4 : 8}" class="sc-t"/>` + (c % 20 ? '' : `<text x="${f1(x0 + c * S)}" y="${f1(by + 20 * k)}" text-anchor="middle" class="sc-s">${c}</text>`);
    if (peer) g += `<path d="M${f1(x0 + peer.cm * S)} ${f1(by - 9 * k)}V${f1(by + 24 * k)}" stroke="var(--ink2)" stroke-width="2.5"/>` + names(W - 4, fs * 2.3, peer, 'end');
    g += `<path d="M${f1(x0 + me.cm * S)} ${f1(by - w * RATIO * .72)}V${f1(by + 24 * k)}" class="sc-l"/>` + names(4, fs * 2.3, me, 'start');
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
