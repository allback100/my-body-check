// 아이 성장 화면의 사람 그림. 단위는 cm, 발바닥 가운데가 (0,0), 위쪽이 음수라서 키가 그대로 그림의 높이가 된다
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), f1 = v => +v.toFixed(2);
const AGE = [0, 1, 2, 4, 6, 9, 12, 15, 18], at = (Y, a) => { let i = 0; while (i < AGE.length - 2 && a > AGE[i + 1]) i++; const t = clamp((a - AGE[i]) / (AGE[i + 1] - AGE[i]), 0, 1); return Y[i] + (Y[i + 1] - Y[i]) * t };
// 나이에 따른 몸 비율. 머리는 실제보다 조금 크게 그려서 표정이 보이게 한다
const HEADS = [3.4, 3.7, 4.1, 4.6, 5, 5.5, 6, 6.4, 6.6], LEG = [.29, .32, .35, .39, .42, .445, .46, .465, .465], WIDE = [.262, .25, .236, .226, .222, .22, .226, .238, .248], ROUND = [.95, .93, .9, .87, .85, .83, .81, .8, .79];
const SKIN = '#f6cfae', DEEP = '#eab98f', HAIR = '#3b2a22', PANTS = '#35647f', SHOE = '#23404f';

/* 한 사람. cm: 키, m: 나이(개월), sex, flat: 색 하나로 된 그림자 모양(또래·부모) */
export function figure({ cm: H, m, sex, flat = '' }) {
  const a = m / 12, baby = a < 1.6, girl = sex === 'F', hh = H / at(HEADS, a), hw = hh * at(ROUND, a), cy = -H + hh * .53, sh = H * at(WIDE, a) / 2 * (girl && a > 13 ? .93 : 1), top = -H + hh * 1.04, hip = -H * at(LEG, a);
  const c = v => flat || v, shirt = c('var(--me)'), pants = c(baby ? 'var(--me)' : PANTS), lw = sh * .74, lx = sh * .5, aw = H * (baby ? .088 : .066), ex = sh + H * .02, wx = sh + H * .034, wy = hip + H * .015, ey = top + (wy - top) * .52, q = v => f1(v);
  const leg = s => `<path d="M${q(s * lx)} ${q(hip - lw * .5)}L${q(s * lx * 1.04)} ${q(-H * .045)}" stroke="${pants}" stroke-width="${q(lw)}"/><path d="M${q(s * lx * 1.04 - lw * .56)} 0v${q(-H * .02)}q0 ${q(-H * .03)} ${q(lw * .56)} ${q(-H * .03)}t${q(lw * .56)} ${q(H * .03)}V0z" fill="${c(baby ? SKIN : SHOE)}"/>`;
  const ax = sh - aw * .46, ay = top + aw * .62, arm = s => `<path d="M${q(s * ax)} ${q(ay)}Q${q(s * ex)} ${q(ey - aw * .3)} ${q(s * wx)} ${q(wy)}" stroke="${c(SKIN)}" stroke-width="${q(aw * .82)}" stroke-linecap="round"/><path d="M${q(s * ax)} ${q(ay)}Q${q(s * (ax + (ex - ax) * .55))} ${q(ay + (ey - ay) * .4)} ${q(s * (ax + (ex - ax) * .8))} ${q(ay + (ey - ay) * .66)}" stroke="${shirt}" stroke-width="${q(aw * 1.04)}" stroke-linecap="round"/>`;
  const r = sh * .42, w1 = sh * .93, body = `<path d="M${q(-hh * .13)} ${q(top - hh * .16)}h${q(hh * .26)}v${q(hh * .24)}h${q(-hh * .26)}z" fill="${c(DEEP)}"/><path d="M${q(-sh + r)} ${q(top)}H${q(sh - r)}Q${q(sh)} ${q(top)} ${q(sh)} ${q(top + r)}L${q(w1)} ${q(hip)}Q${q(w1)} ${q(hip + H * .02)} ${q(w1 - sh * .16)} ${q(hip + H * .02)}H${q(-w1 + sh * .16)}Q${q(-w1)} ${q(hip + H * .02)} ${q(-w1)} ${q(hip)}L${q(-sh)} ${q(top + r)}Q${q(-sh)} ${q(top)} ${q(-sh + r)} ${q(top)}z" fill="${shirt}"/>${flat ? '' : `<path d="M${q(-hh * .17)} ${q(top - .4)}Q0 ${q(top + hh * .15)} ${q(hh * .17)} ${q(top - .4)}z" fill="${DEEP}"/>`}`;
  const x = hw / 2, ear = `<circle cx="${q(-x)}" cy="${q(cy + hh * .06)}" r="${q(hh * .085)}" fill="${c(DEEP)}"/><circle cx="${q(x)}" cy="${q(cy + hh * .06)}" r="${q(hh * .085)}" fill="${c(DEEP)}"/>`, head = `<ellipse cx="0" cy="${q(cy)}" rx="${q(x)}" ry="${q(hh * .47)}" fill="${c(SKIN)}"/>`;
  // 머리카락: 아기는 한 줌, 남자는 짧은 머리, 여자아이는 양갈래, 큰 여자는 단발
  const tail = girl && !baby && a < 12.5, bob = girl && a >= 12.5, hc = c(HAIR), Y = v => q(-H + hh * v), Xx = v => q(x * v);
  const behind = tail ? [-1, 1].map(s => `<path d="M${Xx(s * .86)} ${Y(.3)}C${Xx(s * 1.75)} ${Y(.18)} ${Xx(s * 1.95)} ${Y(.62)} ${Xx(s * 1.5)} ${Y(.92)}C${Xx(s * 1.42)} ${Y(.72)} ${Xx(s * 1.2)} ${Y(.56)} ${Xx(s * .9)} ${Y(.5)}z" fill="${hc}"/>`).join('') : bob ? `<path d="M${Xx(-1.13)} ${Y(1.04)}C${Xx(-1.3)} ${Y(.1)} ${Xx(-.75)} ${Y(-.03)} 0 ${Y(-.03)}S${Xx(1.3)} ${Y(.1)} ${Xx(1.13)} ${Y(1.04)}Q${Xx(.6)} ${Y(1.12)} 0 ${Y(1.08)}T${Xx(-1.13)} ${Y(1.04)}z" fill="${hc}"/>` : '';
  const front = baby ? `<path d="M${Xx(-.62)} ${Y(.17)}C${Xx(-.4)} ${Y(-.02)} ${Xx(.4)} ${Y(-.02)} ${Xx(.62)} ${Y(.17)}C${Xx(.3)} ${Y(.1)} ${Xx(.16)} ${Y(.2)} ${Xx(.02)} ${Y(.25)}C${Xx(-.1)} ${Y(.15)} ${Xx(-.34)} ${Y(.1)} ${Xx(-.62)} ${Y(.17)}z" fill="${c('#6b4c3a')}"/>`
    : girl ? `<path d="M${Xx(-1.03)} ${Y(.55)}C${Xx(-1.16)} ${Y(-.03)} ${Xx(-.5)} ${Y(-.03)} 0 ${Y(-.03)}S${Xx(1.16)} ${Y(-.03)} ${Xx(1.03)} ${Y(.55)}C${Xx(.96)} ${Y(.42)} ${Xx(.86)} ${Y(.34)} ${Xx(.72)} ${Y(.31)}Q0 ${Y(.41)} ${Xx(-.72)} ${Y(.31)}C${Xx(-.86)} ${Y(.34)} ${Xx(-.96)} ${Y(.42)} ${Xx(-1.03)} ${Y(.55)}z" fill="${hc}"/>`
      : `<path d="M${Xx(-1.03)} ${Y(.5)}C${Xx(-1.2)} ${Y(-.02)} ${Xx(-.55)} ${Y(-.04)} ${Xx(.05)} ${Y(-.03)}S${Xx(1.2)} ${Y(.02)} ${Xx(1.03)} ${Y(.5)}Q${Xx(.93)} ${Y(.34)} ${Xx(.74)} ${Y(.25)}C${Xx(.3)} ${Y(.36)} ${Xx(-.35)} ${Y(.36)} ${Xx(-.7)} ${Y(.24)}Q${Xx(-.93)} ${Y(.34)} ${Xx(-1.03)} ${Y(.5)}z" fill="${hc}"/>`;
  const eye = s => `<ellipse cx="${Xx(s * .4)}" cy="${Y(.6)}" rx="${q(hh * .036)}" ry="${q(hh * .05)}" fill="#2a201b"/><circle cx="${q(x * s * .4 + hh * .012)}" cy="${Y(.582)}" r="${q(hh * .013)}" fill="#fff"/><path d="M${Xx(s * .4 - .16)} ${Y(.475)}q${q(x * .16)} ${q(-hh * .025)} ${q(x * .32)} 0" stroke="${HAIR}" stroke-width="${q(hh * .017)}" stroke-linecap="round"/><circle cx="${Xx(s * .62)}" cy="${Y(.72)}" r="${q(hh * .06)}" fill="#f0876b" opacity=".45"/>`;
  const face = flat ? '' : eye(-1) + eye(1) + `<path d="M${Xx(-.05)} ${Y(.675)}q${q(x * .05)} ${q(hh * .014)} ${q(x * .1)} 0" stroke="${DEEP}" stroke-width="${q(hh * .017)}" stroke-linecap="round"/><path d="M${Xx(-.22)} ${Y(.755)}Q0 ${Y(.85)} ${Xx(.22)} ${Y(.755)}" stroke="#b0503a" stroke-width="${q(hh * .022)}" stroke-linecap="round"/>`;
  return `<g fill="none" stroke-linejoin="round">${behind}${leg(-1)}${leg(1)}${arm(-1)}${arm(1)}${body}${ear}${head}${face}${front}</g>`;
}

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
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${people.map(p => `${p.name} ${n1(p.cm)}cm`).join(', ')}">${g}</svg>`;
}
