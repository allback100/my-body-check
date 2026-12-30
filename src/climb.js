// 목표로 가는 산길 그림: 왼쪽 아래가 시작, 꼭대기 깃발이 목표. 온 만큼 주황 길이 이어지고 그 끝에 내가 선다
import { n1 } from './state.js';
const f1 = v => (+v).toFixed(1);
export function climb(el, { from, now, goal, p, who }) {
  const W = Math.max(210, Math.min(620, el.clientWidth || 340)), fk = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, man = 66, lab = 26 * fk;
  // 체중이 거의 그대로인 목표는 체지방률로 적는다
  const byKg = Math.abs(goal.kg - from.kg) >= 1, k = byKg ? 'kg' : 'pbf', u = byKg ? 'kg' : '%', num = v => n1(v) + u, x0 = 20, x1 = W - 40, peak = man + lab + 22, base = peak + 150, foot = base + 30;
  // 길: 아래는 완만하고 위로 갈수록 가파르다
  const P = t => [x0 + (x1 - x0) * t, base - (base - peak) * (.55 * t * t * (3 - 2 * t) + .45 * t)], line = (a, b) => Array.from({ length: 41 }, (_, i) => P(a + (b - a) * i / 40).map(f1).join(' ')).join('L');
  const t = Math.max(.03, Math.min(1, p / 100)), done = p >= 100, [mx, my] = P(done ? .965 : t), half = (now[k] + goal[k]) / 2, next = !done && p < 62 && Math.abs(goal[k] - now[k]) >= 2, [nx, ny] = P((t + 1) / 2);
  const tag = (x, y, s, cls) => { const w = (s.length * 8.6 + 20) * fk, cx = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, x)); return `<g class="${cls}"><rect x="${f1(cx - w / 2)}" y="${f1(y - lab)}" width="${f1(w)}" height="${f1(lab)}" rx="${f1(lab / 2)}"/><text x="${f1(cx)}" y="${f1(y - lab / 2 + 4.6 * fk)}" text-anchor="middle">${s}</text></g>` };
  const top = done ? my - man - lab - 12 : Math.min(my - man - lab - 12, peak - 48 - lab), goalAt = p > 45 ? foot - 8 : peak - 42, H = foot;
  // 내 말풍선이 깃발 가까이 오면 목표 이름표를 산 아래쪽으로 내린다
  el.innerHTML = `<svg viewBox="0 ${f1(top)} ${W} ${f1(H - top)}" role="img" aria-label="목표까지 ${p}퍼센트. 시작 ${num(from[k])}, 지금 ${num(now[k])}, 목표 ${num(goal[k])}"><defs><linearGradient id="wA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--wy1)"/><stop offset="1" stop-color="var(--wy2)"/></linearGradient></defs>
  <path d="M0 ${f1(peak + 74)}C${f1(W * .2)} ${f1(peak + 30)} ${f1(W * .3)} ${f1(peak + 58)} ${f1(W * .46)} ${f1(peak + 22)}S${f1(W * .72)} ${f1(peak - 26)} ${f1(W * .82)} ${f1(peak - 6)}S${W} ${f1(peak + 40)} ${W} ${f1(peak + 40)}V${f1(H)}H0z" fill="var(--wy3)"/>
  <path d="M0 ${f1(base + 6)}L${line(0, 1)}Q${f1(x1 + 10)} ${f1(peak - 4)} ${f1(x1 + 18)} ${f1(peak + 8)}L${W} ${f1(peak + 44)}V${f1(H)}H0z" fill="url(#wA)"/>
  <path d="M${line(0, 1)}" class="w-road"/><path d="M${line(0, done ? 1 : t)}" class="w-done"/>
  <path d="M${f1(x1)} ${f1(peak)}v-40l25 9-25 9" class="w-flag"/>
  ${next ? `<circle cx="${f1(nx)}" cy="${f1(ny)}" r="6" class="w-stop"/>` : ''}<image href="${who}" x="${f1(mx - man / 2)}" y="${f1(my - man + 2)}" width="${man}" height="${man}" preserveAspectRatio="xMidYMax meet"/>
  ${tag(x0, foot - 3, num(from[k]), 'w-l')}${next ? tag(nx + 18 * fk, ny + 16 + lab, '다음 ' + num(half), 'w-l') : ''}${done ? '' : tag(x1, goalAt, '목표 ' + num(goal[k]), 'w-g')}${tag(mx, my - man - 4, done ? `${num(now[k])} 도착!` : '지금 ' + num(now[k]), 'w-n')}</svg>`;
}
