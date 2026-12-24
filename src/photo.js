// 등록한 사진을 3D 에 입힐 두 겹(피부, 머리카락)으로 나누고 색을 바로잡는다. three.js 와 무관한 순수 계산.
import { OVAL, EYE_L, EYE_R, LIPS, BROW_L, BROW_R, anchors } from './head.js';
import { MIR } from './data/face478.js';
import { clamp, smooth } from './mesh.js';

const mix = (a, b, t) => a + (b - a) * t;
export const IRIS = .218; // 눈 너비에 대한 눈동자 반지름
export const lum = (r, g, b) => .3 * r + .59 * g + .11 * b;
let spare = new Float32Array(0); // 가로로 훑은 값을 잠깐 두는 곳. 큰 그림을 수십 번 흐리므로 매번 새로 만들지 않는다
export function box(a, W, H, r) { // 상자 흐림 두 번. 위아래로도 한 줄씩 훑는다(큰 그림에서 훨씬 빠르다)
  if (spare.length < W * H) spare = new Float32Array(W * H); const t = spare, o = new Float32Array(W * H), c0 = Math.min(r, W), e0 = Math.min(r + 1, W), e1 = Math.max(e0, W - r), w = 2 * r + 1, f = 1 / w; for (let pass = 0; pass < 2; pass++) {
    const s = pass ? o : a; for (let y = 0; y < H; y++) {
      const b = y * W; let sum = 0, c = c0, k = 0; for (; k < c0; k++) sum += s[b + k]; for (k = 0; k < e0; k++) { if (k + r < W) { sum += s[b + k + r]; c++ } t[b + k] = sum / c }
      for (; k < e1; k++) { sum += s[b + k + r] - s[b + k - r - 1]; t[b + k] = sum * f } for (c = w > W ? W : w; k < W; k++) { sum -= s[b + k - r - 1]; c--; t[b + k] = sum / c } }
    const sum = new Float64Array(W); let c = Math.min(r, H); for (let k = 0, i = 0; k < c; k++) for (let x = 0; x < W; x++, i++) sum[x] += t[i];
    for (let k = 0; k < H; k++) { const b = k * W, p = b + r * W, q = p - w * W, more = k + r < H, less = k > r; if (more) c++; if (less) c--; const g = 1 / c;
      if (more && less) for (let x = 0; x < W; x++) o[b + x] = (sum[x] += t[p + x] - t[q + x]) * g; else if (more) for (let x = 0; x < W; x++) o[b + x] = (sum[x] += t[p + x]) * g; else if (less) for (let x = 0; x < W; x++) o[b + x] = (sum[x] -= t[q + x]) * g; else for (let x = 0; x < W; x++) o[b + x] = sum[x] * g }
  }
  return o;
}
// 다각형 안쪽을 1로
export function raster(poly, W, H, out = new Float32Array(W * H), v = 1) {
  const y0 = Math.max(0, Math.floor(Math.min(...poly.map(q => q[1])))), y1 = Math.min(H - 1, Math.ceil(Math.max(...poly.map(q => q[1]))));
  for (let y = y0; y <= y1; y++) { const xs = []; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) } xs.sort((a, b) => a - b); for (let q = 0; q + 1 < xs.length; q += 2) for (let x = Math.max(0, Math.ceil(xs[q])); x <= Math.min(W - 1, xs[q + 1]); x++) out[y * W + x] = v }
  return out;
}
/* 빈 곳 메우기: 작은 그림으로 줄여 가며 둘레 색을 모으고, 다시 키우며 빈 곳을 채운다. c: 채널별 Float32Array[], w: 믿는 정도 0~1 */
export function heal(c, w, W, H) {
  const lv = [{ W, H, w, c: c.map(a => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * w[i]; return o }) }];
  for (let a = lv[0]; a.W > 1 || a.H > 1; a = lv[lv.length - 1]) {
    const w2 = Math.max(1, a.W + 1 >> 1), h2 = Math.max(1, a.H + 1 >> 1), b = { W: w2, H: h2, w: new Float32Array(w2 * h2), c: a.c.map(() => new Float32Array(w2 * h2)) };
    [[a.w, b.w], ...a.c.map((v, k) => [v, b.c[k]])].forEach(([s, d]) => { for (let y = 0; y < a.H; y++) for (let x = 0, i = y * a.W, j = (y >> 1) * w2; x < a.W; x++) d[j + (x >> 1)] += s[i + x] });
    for (const d of b.c) for (let j = 0; j < d.length; j++) if (b.w[j] > 1) d[j] /= b.w[j]; for (let j = 0; j < b.w.length; j++) if (b.w[j] > 1) b.w[j] = 1;
    lv.push(b);
  }
  let up = lv[lv.length - 1]; up = { ...up, c: up.c.map(a => a.map((v, i) => v / (up.w[i] || 1))) };
  for (let l = lv.length - 2; l >= 0; l--) {
    const { W, H, w, c } = lv[l], u0 = new Int32Array(W), u1 = new Int32Array(W), fu = new Float64Array(W); for (let x = 0; x < W; x++) { const u = clamp((x + .5) / 2 - .5, 0, up.W - 1); u0[x] = u; u1[x] = Math.min(up.W - 1, u0[x] + 1); fu[x] = u - u0[x] }
    const o = c.map((a, k) => { const o = new Float32Array(W * H), s = up.c[k]; for (let y = 0; y < H; y++) { const v = clamp((y + .5) / 2 - .5, 0, up.H - 1), y0 = v | 0, fy = v - y0, A = y0 * up.W, B = Math.min(up.H - 1, y0 + 1) * up.W;
      for (let x = 0, i = y * W; x < W; x++, i++) { const q = w[i]; if (q >= 1) { o[i] = a[i] / q; continue } const f = fu[x], m = u0[x], n = u1[x], t = (s[A + m] * (1 - f) + s[A + n] * f) * (1 - fy) + (s[B + m] * (1 - f) + s[B + n] * f) * fy; o[i] = q > 1e-4 ? a[i] + (1 - q) * t : t } } return o });
    up = { W, H, c: o };
  }
  return up.c;
}
const med = (a, lo, hi) => { a.sort((u, v) => u[3] - v[3]); const c = a.slice(a.length * lo | 0, Math.max(1, a.length * hi | 0)); return [0, 1, 2].map(k => c.reduce((s, q) => s + q[k], 0) / c.length) };
const big = (m, n, N) => { const o = new Float32Array(N * N), k = n / N; for (let y = 0; y < N; y++) { const v = clamp((y + .5) * k - .5, 0, n - 1), y0 = v | 0, y1 = Math.min(n - 1, y0 + 1), fy = v - y0; for (let x = 0; x < N; x++) { const u = clamp((x + .5) * k - .5, 0, n - 1), x0 = u | 0, x1 = Math.min(n - 1, x0 + 1), fx = u - x0; o[y * N + x] = ((m[y0 * n + x0] * (1 - fx) + m[y0 * n + x1] * fx) * (1 - fy) + (m[y1 * n + x0] * (1 - fx) + m[y1 * n + x1] * fx) * fy) / 255 } } return o };

/* 머리카락이 흐르는 방향: 밝기가 변하는 쪽을 넓게 모아 그 직각 방향을 결로 본다. 칸마다 [cos2θ, sin2θ] × 뚜렷한 정도(0~1) */
export function comb(Y, h, N, face) {
  const n = 96, d = Math.max(1, Math.round(N / 512)), m = Math.floor(N / d), f = face / d, L = new Float32Array(m * m), w = new Float32Array(m * m);
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { let a = 0, b = 0; for (let q = 0; q < d; q++) for (let p = 0; p < d; p++) { const i = (y * d + q) * N + x * d + p; a += Y[i]; b += h[i] } L[y * m + x] = Math.log(a / (d * d) + 6); w[y * m + x] = b / (d * d) }
  const r1 = Math.max(2, f * .12 | 0), mean = box(L, m, m, r1), dev = box(L.map((v, i) => (v - mean[i]) ** 2), m, m, r1), z = box(L.map((v, i) => (v - mean[i]) / (Math.sqrt(dev[i]) + .05)), m, m, Math.max(1, f * .008 | 0)), firm = box(w, m, m, Math.max(1, f * .02 | 0)), A = new Float32Array(m * m), B = new Float32Array(m * m), C = new Float32Array(m * m), W = new Float32Array(m * m);
  for (let y = 1; y < m - 1; y++) for (let x = 1; x < m - 1; x++) { const i = y * m + x, k = smooth(.55, .85, w[i]) * smooth(.75, .97, firm[i]); if (!k) continue; const a = z[i + 1] - z[i - 1], b = z[i + m] - z[i - m]; A[i] = a * a * k; B[i] = b * b * k; C[i] = a * b * k; W[i] = k }
  const r2 = Math.max(2, f * .055 | 0), [a, b, c, k] = [A, B, C, W].map(v => box(v, m, m, r2)), out = { n, c: new Float32Array(n * n), s: new Float32Array(n * n) }, known = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = Math.min(m - 1, (y + .5) * m / n | 0) * m + Math.min(m - 1, (x + .5) * m / n | 0), o = y * n + x, t = a[i] + b[i] + 1e-6; out.c[o] = -(a[i] - b[i]) / t; out.s[o] = -2 * c[i] / t; known[o] = smooth(.02, .2, k[i]) }
  if (!known.some(v => v > .1)) return null; [out.c, out.s] = heal([out.c, out.s], known, n, n); return out; // 머리선 가까이는 안쪽의 결을 이어 쓴다
}

/* 눈 안에서 눈동자를 찾는다. 저장한 얼굴 점에는 눈동자 점이 없다. 크기는 눈 너비에 대한 사람의 평균 비율로 두고, 원 안은 가장 어둡고 바로 바깥은 밝은 자리를 고른다.
   Y: 밝기, ids: 눈 둘레 점, a·b: 눈의 양 끝. 돌려주는 값: [x, y, 반지름] 또는 null(감은 눈) */
export function iris(Y, N, p, ids, a, b) {
  const w = Math.hypot(p[b][0] - p[a][0], p[b][1] - p[a][1]), e = [(p[b][0] - p[a][0]) / w, (p[b][1] - p[a][1]) / w], f = e[0] < 0 ? [e[1], -e[0]] : [-e[1], e[0]], R = w * IRIS, q = ids.map(i => p[i]), h = q.map(v => (v[0] - p[a][0]) * f[0] + (v[1] - p[a][1]) * f[1]), top = Math.min(...h), low = Math.max(...h); if (!(R > 2) || low - top < .7 * R) return null;
  const m = [(p[a][0] + p[b][0]) / 2, (p[a][1] + p[b][1]) / 2], base = (h[ids.indexOf(a)] + h[ids.indexOf(b)]) / 2, lid = raster(q, N, N), s = Math.max(1, R / 9), rim = 1.5 * R; let best = null;
  for (let j = 0; j <= 6; j++) for (let k = -12; k <= 12; k++) {
    const u = k / 12 * .3 * w, t = j / 6, v = mix(top + .5 * R, low - .5 * R, t) - base, x = m[0] + e[0] * u + f[0] * v, y = m[1] + e[1] * u + f[1] * v; let i0 = 0, n0 = 0, i1 = 0, n1 = 0;
    for (let d = -rim; d <= rim; d += s) for (let c = -rim; c <= rim; c += s) { const r = Math.hypot(c, d), i = Math.round(y + d) * N + Math.round(x + c); if (r > rim || !lid[i]) continue; if (r < .9 * R) { i0 += Y[i]; n0++ } else if (r > 1.1 * R) { i1 += Y[i]; n1++ } }
    if (n0 < 20) continue; const c = (n1 > 8 ? i1 / n1 : i0 / n0) - 1.4 * i0 / n0 - 14 * Math.abs(t - .45) - 10 * (u / (.3 * w)) ** 2; if (!best || c > best[0]) best = [c, x, y] }
  return best && [best[1], best[2], R];
}
/* px: RGBA N×N, L: 얼굴 점(0~1), seg: {n, hair, skin}(0~255) 또는 null, from: 키우거나 줄이기 전 원래 사진의 한 변
   돌려주는 값: skin·hair = 3D 에 입힐 그림(RGBA), tint(앞, 작은 RGBA)·even(옆, 한 칸에 하나) = 보는 쪽에 따라 skin 에 곱할 값, tone = 피부색·머리색, ha = 머리카락이 있는 정도(0~1, 배경까지 이어서 채움) */
// 밝은 피부부터 어두운 피부까지 실제 살색의 빨강·초록·파랑 비율(밝기로 나눈 값). 사진의 살색이 이 근처면 사진 그대로 쓰고, 색이 있는 조명 때문에 벗어났을 때만 가까운 쪽으로 되돌린다
const SKINS = [[1.13, .962, .855], [1.12, .98, .78], [1.177, .946, .803], [1.21, .956, .65], [1.29, .914, .665], [1.32, .89, .71]];
export const TINT = 1.2; // tint 와 even 은 2 의 -TINT ~ +TINT 제곱을 0~255 로 적는다
export function layers(px, N, L, seg, from = N) {
  const n = N * N, p = L.map(q => [q[0] * N, q[1] * N]), [er, el, mo] = anchors(p), em = [(er[0] + el[0]) / 2, (er[1] + el[1]) / 2], tall = Math.hypot(em[0] - mo[0], em[1] - mo[1]), up = [(em[0] - mo[0]) / tall, (em[1] - mo[1]) / tall], face = Math.hypot(p[454][0] - p[234][0], p[454][1] - p[234][1]);
  const high = q => (q[0] - em[0]) * up[0] + (q[1] - em[1]) * up[1], c0 = [(p[234][0] + p[454][0]) / 2, (p[234][1] + p[454][1]) / 2];
  const grow = (ids, k) => { const q = ids.map(i => p[i]), c = [q.reduce((s, v) => s + v[0], 0) / q.length, q.reduce((s, v) => s + v[1], 0) / q.length]; return q.map(v => { const d = Math.hypot(v[0] - c[0], v[1] - c[1]) || 1; return [v[0] + (v[0] - c[0]) / d * k, v[1] + (v[1] - c[1]) / d * k] }) };
  // 얼굴 안쪽: 턱선은 살짝 안으로, 이마는 머리선까지 위로
  const oval = OVAL.map(i => { const q = p[i], h = high(q), k = smooth(.25 * tall, .75 * tall, h) * .75 * tall; return [c0[0] + (q[0] - c0[0]) * .955 + up[0] * k, c0[1] + (q[1] - c0[1]) * .965 + up[1] * k] }), inside = raster(oval, N, N);
  const feat = new Float32Array(n); for (const [ids, k] of [[EYE_L, .05], [EYE_R, .05], [LIPS, .035], [BROW_L, .03], [BROW_R, .03]]) raster(grow(ids, k * face), N, N, feat);
  const h = seg ? big(seg.hair, seg.n, N) : new Float32Array(n), sk = seg ? big(seg.skin, seg.n, N) : null, Y = new Float32Array(n); for (let i = 0; i < n; i++) Y[i] = lum(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
  // 1) 원래 피부색: 눈·눈썹·입술을 뺀 살
  const take = (f, st = 3) => { const o = []; for (let i = 0; i < n; i += st) if (f(i)) o.push([px[i * 4], px[i * 4 + 1], px[i * 4 + 2], Y[i]]); return o };
  const at = i => (i % N - em[0]) * up[0] + ((i / N | 0) - em[1]) * up[1], ref = med(take(i => inside[i] && !feat[i] && h[i] < .05 && at(i) < .25 * tall), .3, .8), refY = lum(...ref) || 1;
  // 눈썹은 찾은 점과 조금 어긋나 있을 때가 많다. 점 둘레의 어두운 곳까지 눈썹으로 본다. 안 그러면 눈썹 아래쪽을 이마의 잔머리로 여겨 지워서 눈썹이 얇고 흐려진다
  const tuft = raster(grow(BROW_R, .03 * face), N, N, raster(grow(BROW_L, .03 * face), N, N)), tb = box(tuft, N, N, Math.max(1, face * .045 | 0)), hairy = box(h, N, N, Math.max(1, face * .03 | 0)), Yw = box(Y, N, N, Math.max(1, face * .06 | 0));
  for (let i = 0; i < n; i++) if (tb[i] > .04 && !feat[i] && hairy[i] < .03 && Y[i] < Math.min(refY * .82, Yw[i] * .93)) feat[i] = tuft[i] = 1;
  const hs = take(i => h[i] > .75), hair = hs.length > 60 ? med(hs, .1, .75) : null, hY = hair ? lum(...hair) : 0;
  // 2) 믿을 수 있는 피부: 머리카락과 그 언저리, 이마 위의 어두운 잔머리, 옆얼굴에 하얗게 비친 빛은 뺀다
  const rx = -up[1], ry = up[0], side = (x, y) => Math.abs((x - c0[0]) * rx + (y - c0[1]) * ry) / (face / 2); // 얼굴 가운데에서 옆으로 떨어진 정도(1이면 얼굴 끝)
  const base = (c0[0] - em[0]) * up[0] + (c0[1] - em[1]) * up[1], spot = (l, t) => { const x = Math.round(c0[0] + rx * l * face / 2 + up[0] * (t - base)), y = Math.round(c0[1] + ry * l * face / 2 + up[1] * (t - base)); return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x }; // 옆으로 l, 눈높이에서 위로 t 인 자리
  // 사진에서 귀가 보이는 높이(얼굴 끝 바로 바깥에 살이 있는 줄): 왼쪽·오른쪽 [위 자리, 아래 자리], 안 보이면 null
  const ears = [-1, 1].map(s => {
    if (!sk) return null; let top = null, low = 0, best = null; for (let t = .5 * tall; t > -1.05 * tall; t -= .02 * tall) { let w = 0; for (let l = 1.08; l < 1.36; l += .04) { const i = spot(s * l, t); if (i >= 0 && sk[i] > .5 && h[i] < .5) w++ } if (w > 1) top ??= t; if (w && top != null) low = t; else if (top != null && low - t > .05 * tall) { if (!best || top - low > best[0] - best[1]) best = [top, low]; top = null } }
    return best && best[0] < .45 * tall && best[0] - best[1] > .3 * tall && best[0] - best[1] < .95 * tall ? best.map(t => [c0[0] + rx * s * 1.12 * face / 2 + up[0] * (t - base), c0[1] + ry * s * 1.12 * face / 2 + up[1] * (t - base)].map(v => v / N)) : null });
  const V = new Float32Array(n), dark = seg && hair && hY < refY * .7, glare = new Float32Array(n);
  for (let i = 0; i < n; i++) { if (!inside[i]) continue; const u = at(i); let v = 1 - smooth(.06, .4, h[i] * (u > -.55 * tall ? 1 : .2)); if (u > .1 * tall && !feat[i]) { const d = Y[i] / refY; if (dark) v *= smooth(.56, .76, d); else if (!seg) v *= smooth(.55, .7, d) } if (!feat[i] || tuft[i]) { const g = smooth(1.12, 1.3, Y[i] / refY) * smooth(.62, .8, side(i % N, i / N | 0)); v *= 1 - g; glare[i] = g } V[i] = v }
  const halo = box(glare, N, N, Math.max(1, face * .035 | 0)); for (let i = 0; i < n; i++) if (halo[i] > .04 && !feat[i]) V[i] *= 1 - smooth(.04, .3, halo[i]); // 빛이 비친 자리의 테두리는 가는 줄로 남아 볼에 흉터처럼 보인다. 둘레까지 넉넉히 뺀다
  // 앞머리가 눈썹까지 내려온 쪽은 사진에서 눈썹과 머리카락 끝이 한 덩어리로 어둡게 보인다. 거기는 반대쪽 눈썹을 옮겨 그리지 않고, 눈썹 둘레의 어두운 곳을 사진 그대로 살에 칠한다(머리카락 끝이 이마에 붙어 있는 모습)
  const held = new Float32Array(n), veil = new Float32Array(n), dx = Math.round(-up[0] * .14 * face), dy = Math.round(-up[1] * .14 * face); if (dark) for (const ids of [BROW_R, BROW_L]) {
    let w = 0, c = 0; const q = raster(grow(ids, .03 * face), N, N); for (let i = 0; i < n; i++) if (q[i]) { w += q[i]; c += q[i] * h[i] } const k = w ? smooth(.12, .35, c / w) * (1 - smooth(.6, .85, c / w)) : 0; if (!k) continue; // 눈썹이 일부만 덮였을 때. 다 덮였으면 어차피 안 보이니 반대쪽 눈썹을 옮긴다
    const z = box(q, N, N, Math.max(1, face * .05 | 0)); for (let i = 0; i < n; i++) if (z[i] > .02) { const x = i % N, y = i / N | 0, j = clamp(y + dy, 0, N - 1) * N + clamp(x + dx, 0, N - 1), a = smooth(.02, .15, z[i]) * k * (1 - smooth(.15, .5, h[j])); veil[i] = Math.max(veil[i], a); held[i] = Math.max(held[i], a * (1 - smooth(.5, .7, side(x, y))) * smooth(.2, .5, (refY - Y[i]) / (refY - hY))) } // 눈썹 아래까지 덮고 내려간 머리는 빼고, 눈썹에서 끝난 머리만
  }
  const keep = box(held, N, N, Math.max(1, face * .008 | 0)), solo = box(veil, N, N, Math.max(1, face * .015 | 0));
  const er1 = box(V, N, N, Math.max(1, face * .012 | 0)), core = box(raster(OVAL.map(i => { const q = p[i], h = high(q), k = smooth(.25 * tall, .75 * tall, h) * .8 * tall, u = smooth(-1.2 * tall, -.6 * tall, h); return [c0[0] + (q[0] - c0[0]) * (.9 - .05 * u) + up[0] * k, c0[1] + (q[1] - c0[1]) * .95 + up[1] * k] }), N, N), N, N, Math.max(1, face * .025 | 0)); for (let i = 0; i < n; i++) V[i] *= smooth(.75, .98, er1[i]) * core[i];
  // 3) 넓게 퍼진 조명 색을 재서(작은 그림으로) 고르게 편다: 색은 많이, 밝기는 조금만
  const q = 4, m = Math.ceil(N / q), lc = [0, 1, 2].map(() => new Float32Array(m * m)), lw = new Float32Array(m * m);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = (y / q | 0) * m + (x / q | 0), w = V[i] * (feat[i] ? 0 : 1); lw[j] += w; for (let k = 0; k < 3; k++) lc[k][j] += px[i * 4 + k] * w }
  const soft = (c, w, k) => { const r = Math.max(2, face * k / q | 0), b = box(w, m, m, r); return heal(c.map(a => box(a, m, m, r).map((v, i) => b[i] > .02 ? v / b[i] : 0)), b.map(v => clamp(v / (q * q) * 2)), m, m) }, low = soft(lc, lw, .085);
  const own = ref.map(v => v / refY), [off, real] = SKINS.map(t => [Math.hypot(...t.map((v, k) => v - own[k])), t]).sort((a, b) => a[0] - b[0])[0], odd = smooth(.06, .2, off), pull = .75 * odd, want = own.map((v, k) => v + (real[k] - v) * pull), wy = lum(...want);
  const fair = refY + (clamp(refY, 130, 205) - refY) * .7, tY = fair + Math.max(0, 165 - fair) * .8 * pull, goal = want.map(v => v / wy * tY);
  const gain = [0, 1, 2].map(() => new Float32Array(m * m)); // 얼굴 가장자리의 번쩍임과 그늘은 옆에서 보면 길게 늘어나 보여서 더 고르게 편다
  for (let i = 0; i < m * m; i++) { const l = lum(low[0][i], low[1][i], low[2][i]) || 1, e = side((i % m + .5) * q, ((i / m | 0) + .5) * q), z = smooth(.55, .9, e), b = .75 - .23 * odd, t = (l / refY) ** (b + (.12 - b) * z); for (let k = 0; k < 3; k++) { const flat = goal[k] * t / Math.max(8, low[k][i]), plain = goal[k] / Math.max(8, ref[k]) * (t / (l / refY)); gain[k][i] = clamp(plain + (flat - plain) * (.5 + .3 * Math.max(odd, z)), .5, 2.6) } }
  const up4 = (a, x, y) => { const u = clamp((x + .5) / q - .5, 0, m - 1), v = clamp((y + .5) / q - .5, 0, m - 1), x0 = u | 0, y0 = v | 0, x1 = Math.min(m - 1, x0 + 1), y1 = Math.min(m - 1, y0 + 1), fx = u - x0, fy = v - y0; return (a[y0 * m + x0] * (1 - fx) + a[y0 * m + x1] * fx) * (1 - fy) + (a[y1 * m + x0] * (1 - fx) + a[y1 * m + x1] * fx) * fy };
  const C = [0, 1, 2].map(() => new Float32Array(n)); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; for (let k = 0; k < 3; k++) C[k][i] = Math.min(255, px[i * 4 + k] * up4(gain[k], x, y)) }
  // 평범한 조명에서는 볼·코의 혈색 차이를 사진대로 두고, 색 조명일수록 한 가지 살색에 가깝게 고른다. 얼굴 옆쪽의 얼룩과 그늘은 옆에서 보면 멍처럼 번져 보여서 더 고르게 한다
  // 턱 가장자리는 옷깃과 목 그늘이 섞여 있어 옆얼굴처럼 다룬다
  const ib = box(box(inside, N, N, Math.max(2, face * .1 | 0)), N, N, Math.max(2, face * .08 | 0)), away = new Float32Array(n); for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) away[i] = Math.max(side(x, y), .45 + .4 * smooth(.02, .42, 1 - ib[i]) * smooth(-.65 * tall, -1.05 * tall, (x - em[0]) * up[0] + (y - em[1]) * up[1]));
  const calmer = .25 + .3 * odd, gl = lum(...goal), ft = box(feat, N, N, Math.max(1, face * .015 | 0)), br = tuft.slice(), calm = (c, y, tone, ty, t) => { for (let k = 0; k < 3; k++) c[k] += (tone[k] * y / ty - c[k]) * t };
  for (let i = 0, c = [0, 0, 0]; i < n; i++) { if (!inside[i]) continue; const e = away[i]; for (let k = 0; k < 3; k++) c[k] = C[k][i]; const y = lum(...c) || 1, d = Math.hypot(c[0] / y - goal[0] / gl, c[1] / y - goal[1] / gl, c[2] / y - goal[2] / gl); const cz = calmer + (.9 - calmer) * smooth(.45, .75, e); calm(c, y, goal, gl, br[i] ? .45 : (cz + (.97 - cz) * smooth(.08, .28, d)) * (1 - smooth(.05, .5, ft[i])));
    // 눈가와 눈썹 둘레에 압축 때문에 생긴 붉은 기는 줄인다(3D에서는 멍든 것처럼 보인다). 입술과 코 아래는 그대로 둔다
    const red = c[0] / (lum(...c) || 1) - goal[0] / gl; if (red > .07) calm(c, lum(...c), goal, gl, (1 - (.07 + (red - .07) * .3) / red) * smooth(-.5 * tall, -.28 * tall, at(i))); for (let k = 0; k < 3; k++) C[k][i] = c[k] }
  // 작은 사진은 압축 때문에 입술·눈·눈썹의 색이 네모나게 뭉친다. 부위마다 한 가지 색으로 고르고 밝기만 사진대로 둔다
  const small = 1 - smooth(180, 340, face);
  if (small > 0) for (const [ids, t] of [[LIPS, .75], [EYE_L, .6], [EYE_R, .6], [BROW_L, .7], [BROW_R, .7]]) {
    const w = box(raster(grow(ids, .02 * face), N, N), N, N, Math.max(1, face * .018 | 0)), a = [0, 0, 0]; for (let i = 0; i < n; i++) if (w[i] > .6) for (let k = 0; k < 3; k++) a[k] += C[k][i]; const ay = lum(...a); if (!ay) continue;
    for (let i = 0, c = [0, 0, 0]; i < n; i++) if (w[i] > .02) { for (let k = 0; k < 3; k++) c[k] = C[k][i]; calm(c, lum(...c), a, ay, t * small * w[i]); for (let k = 0; k < 3; k++) C[k][i] = c[k] }
  }
  // 어두운 눈동자가 압축 때문에 붉게 찍혔으면 짙은 갈색으로 되돌린다
  for (const ids of [EYE_L, EYE_R]) { const w = box(raster(grow(ids, 0), N, N), N, N, Math.max(1, face * .006 | 0)); for (let i = 0; i < n; i++) if (w[i] > .05) { const c = [C[0][i], C[1][i], C[2][i]], y = lum(...c) || 1, k = w[i] * smooth(.75, .45, y / gl) * smooth(1.28, 1.55, c[0] / y) * .8; if (k) for (let q = 0; q < 3; q++) C[q][i] += ([1.22, .94, .74][q] * y - c[q]) * k } }
  /* 작은 사진의 눈동자는 서너 점뿐이라, 또렷하게 키우면 가운데가 붉은 갈색으로 빛나는 엉뚱한 눈이 된다. 찾은 자리의 눈동자 안쪽만 새로 그린다: 동공은 검고, 그 둘레는 사진 색의 짙은 갈색, 위쪽은 눈꺼풀 그늘, 은은한 빛 하나. 바깥 윤곽은 사진 그대로 둔다(넓게 그리면 눈이 커져 딴사람이 된다).
     눈 안쪽 끝의 붉은 살은 하얀 점처럼 튀지 않게 살색 밝기까지만 둔다 */
  const tiny = 1 - smooth(230, 360, face * from / N); if (tiny > 0) for (const [ids, outer, inner] of [[EYE_R, 33, 133], [EYE_L, 263, 362]]) {
    const o = iris(Y, N, p, ids, outer, inner), R = o?.[2]; if (!o) continue;
    const lid = box(raster(grow(ids, .004 * face), N, N), N, N, Math.max(1, face * .004 | 0)), a = [0, 0, 0]; let w = 0, x0 = Math.max(0, o[0] - R * 1.3 | 0), x1 = Math.min(N, o[0] + R * 1.3), y0 = Math.max(0, o[1] - R * 1.3 | 0), y1 = Math.min(N, o[1] + R * 1.3);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * N + x; if (lid[i] > .9 && Math.hypot(x - o[0], y - o[1]) < .8 * R) { w++; for (let k = 0; k < 3; k++) a[k] += C[k][i] } } if (w < 12) continue;
    const l = lum(...a) || 1, tone = [1.3, .92, .82].map((v, k) => v * .5 + a[k] / l * .5), deep = clamp(l / w * .95, 22, 84), at2 = (x, y) => [((x - o[0]) * rx + (y - o[1]) * ry) / R, ((x - o[0]) * up[0] + (y - o[1]) * up[1]) / R]; // 오른쪽·위쪽으로 떨어진 정도
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * N + x, [u, v] = at2(x, y), d = Math.hypot(u, v), k = lid[i] * (1 - smooth(.7, .96, d)) * tiny; if (k < .01) continue;
      const v1 = deep * mix(.45, 1, smooth(.26, .5, d)) * mix(1, .55, smooth(.62, .95, d)) * mix(1.15, .5, smooth(-.35, .75, v)), g = .42 * (1 - smooth(.05, .26, Math.hypot(u + .16, v - .24))) + .1 * (1 - smooth(.1, .4, Math.hypot(u - .3, v + .42)));
      for (let q = 0; q < 3; q++) C[q][i] += (mix(tone[q] * v1, [226, 228, 232][q], g) - C[q][i]) * k }
    // 눈동자가 아래 눈꺼풀까지 번진 자리는 옆에서 보면 살에 묻은 검댕처럼 보인다. 눈꺼풀 끝의 살색으로 되돌린다
    const slit = box(raster(grow(ids, -.006 * face), N, N), N, N, Math.max(1, face * .003 | 0)); for (let y = Math.max(0, o[1] - R * 1.5 | 0); y < Math.min(N, o[1] + R * 2); y++) for (let x = x0; x < x1; x++) { const i = y * N + x, [u, v] = at2(x, y), l = lum(C[0][i], C[1][i], C[2][i]) || 1, k = (1 - slit[i]) * smooth(-.35, -.6, v) * (1 - smooth(1.1, 1.5, Math.hypot(u, v))) * smooth(.8, .55, l / gl) * tiny * .85; if (k > .01) for (let q = 0; q < 3; q++) C[q][i] += (goal[q] * .8 - C[q][i]) * k }
    const e = p[inner], b = .035 * face; for (let y = Math.max(0, e[1] - b | 0); y < Math.min(N, e[1] + b); y++) for (let x = Math.max(0, e[0] - b | 0); x < Math.min(N, e[0] + b); x++) { const i = y * N + x, l = lum(C[0][i], C[1][i], C[2][i]), t = .9 * gl; if (l > t) { const k = 1 - (1 - (t + (l - t) * .25) / l) * tiny * (1 - smooth(.5 * b, b, Math.hypot(x - e[0], y - e[1]))); for (let q = 0; q < 3; q++) C[q][i] *= k } }
  }
  // 눈썹꼬리 끝도 키우면서 점처럼 뭉친다. 끝으로 갈수록 옅어지게 한다
  if (tiny > 0) for (const ids of [BROW_R, BROW_L]) { const e = ids.map(i => p[i]).sort((a, b) => side(...b) - side(...a)), t = [(e[0][0] + e[1][0]) / 2, (e[0][1] + e[1][1]) / 2], b = .055 * face; for (let y = Math.max(0, t[1] - b | 0); y < Math.min(N, t[1] + b); y++) for (let x = Math.max(0, t[0] - b | 0); x < Math.min(N, t[0] + b); x++) { const i = y * N + x, l = lum(C[0][i], C[1][i], C[2][i]) || 1, k = (1 - h[i]) * tiny * .4 * (1 - smooth(.25 * b, b, Math.hypot(x - t[0], y - t[1]))) * smooth(.95, .7, l / gl); if (k > .01) for (let q = 0; q < 3; q++) C[q][i] += (goal[q] * .92 - C[q][i]) * k } }
  // 콧구멍은 살이 비쳐 짙은 붉은 갈색으로 보인다. 어두운 살을 살색 비율로 맞추면 둘레의 붉은 살 옆에서 푸르스름한 검정으로 보이므로 붉은 쪽으로 되돌린다
  { const turned = Math.abs((p[4][0] - c0[0]) * rx + (p[4][1] - c0[1]) * ry) / (face / 2), q = [98, 327].map(i => p[i]), w = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) || 1, a = [(q[1][0] - q[0][0]) / w, (q[1][1] - q[0][1]) / w], c = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], R = Math.ceil(w * .8);
    for (let y = Math.max(0, c[1] - R | 0); y < Math.min(N, c[1] + R); y++) for (let x = Math.max(0, c[0] - R | 0); x < Math.min(N, c[0] + R); x++) { const i = y * N + x, u = Math.abs((x - c[0]) * a[0] + (y - c[1]) * a[1]) / w, v = ((x - c[0]) * a[1] - (y - c[1]) * a[0]) / w, g = [C[0][i], C[1][i], C[2][i]], l = lum(...g) || 1, k = (1 - smooth(.55, .72, u)) * smooth(-.3, -.12, v) * (1 - smooth(.3, .5, v)) * smooth(.55, .28, l / gl) * .85 * smooth(.45, .2, turned); if (k > 0) for (let q = 0; q < 3; q++) C[q][i] += ([1.75, .72, .5][q] * l - g[q]) * k } }
  // 4) 피부층: 앞머리에 가려진 눈썹·이마는 반대쪽에 보이는 모습을 거울처럼 옮기고, 그래도 빈 곳은 둘레 살색으로 메운다
  const lat = q => (q[0] - p[168][0]) * (p[10][1] - p[168][1]) - (q[1] - p[168][1]) * (p[10][0] - p[168][0]), flip = [1, -1].map(s => { // 한쪽 위 얼굴의 점들을 좌우 짝으로 보내는 변환(최소제곱)
    const M = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]; for (let i = 0; i < MIR.length; i++) { const j = MIR[i], a = p[i], b = p[j]; if (high(a) < -.3 * tall || (j !== i && (lat(a) - lat(b)) * s < 0)) continue; const v = [(a[0] - em[0]) / face, (a[1] - em[1]) / face, 1, b[0], b[1]]; for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) M[r][c] += v[r] * v[c] }
    for (let c = 0; c < 3; c++) { const d = M[c][c] || 1e-9; for (let k = 0; k < 5; k++) M[c][k] /= d; for (let r = 0; r < 3; r++) if (r !== c) { const f = M[r][c]; for (let k = 0; k < 5; k++) M[r][k] -= f * M[c][k] } } return (x, y) => { const u = (x - em[0]) / face, v = (y - em[1]) / face; return [3, 4].map(k => M[0][k] * u + M[1][k] * v + M[2][k]) }; });
  const got = (a, x, y) => { const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * N + x0; return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + N] * (1 - fx) + a[i + N + 1] * fx) * fy }, V0 = V.slice(), C0 = C.map(a => a.slice()), other = (x, y) => { const [X, Y] = flip[lat([x, y]) > 0 ? 0 : 1](x, y); return X >= 0 && Y >= 0 && X < N - 1 && Y < N - 1 ? [X, Y, got(V0, X, Y)] : null };
  // 양쪽 다 보이는 곳에서 두 쪽의 밝기·색 비율을 재고 가려진 곳까지 이어서, 옮겨 온 자리의 경계가 보이지 않게 한다
  const rc = [0, 1, 2].map(() => new Float32Array(m * m)), rw = new Float32Array(m * m);
  for (let y = q >> 1; y < N; y += 2) for (let x = q >> 1; x < N; x += 2) { const i = y * N + x; if (!inside[i] || feat[i] || V0[i] < .5 || at(i) < -.45 * tall) continue; const o = other(x, y); if (!o || o[2] < .5 || feat[(o[1] | 0) * N + (o[0] | 0)]) continue; const j = (y / q | 0) * m + (x / q | 0), w = V0[i] * o[2]; rw[j] += w; for (let k = 0; k < 3; k++) rc[k][j] += w * clamp(C0[k][i] / Math.max(8, got(C0[k], o[0], o[1])), .5, 2) }
  const rr = Math.max(1, face * .03 / q | 0), rb = box(rw, m, m, rr), match = heal(rc.map(a => box(a, m, m, rr).map((v, i) => rb[i] > .02 ? v / rb[i] : 0)), rb.map(v => clamp(v)), m, m), some = rb.some(v => v > .02);
  const firm = box(V0, N, N, Math.max(1, face * .02 | 0));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; if (!inside[i]) continue; const by = smooth(0, .05, hairy[i]) * (1 - smooth(.9, .995, firm[i])); if (V0[i] > .98 && !by) continue; // 머리카락 바로 옆은 가는 그림자가 있어 덜 믿는다
    const on = smooth(-.45 * tall, -.15 * tall, at(i)) * (1 - solo[i]), o = on && other(x, y); if (!o) continue; const v = V0[i] * (1 - by * o[2] * on), w = o[2] * (1 - v) * on; if (w < .01) continue;
    for (let k = 0; k < 3; k++) C[k][i] = (C0[k][i] * v + Math.min(255, got(C0[k], o[0], o[1]) * (some ? up4(match[k], x, y) : 1)) * w) / (v + w); V[i] = v + w;
  }
  for (let i = 0; i < n; i++) if (keep[i] > .01) { for (let k = 0; k < 3; k++) C[k][i] += (C0[k][i] - C[k][i]) * keep[i]; V[i] = Math.max(V[i], keep[i]) }
  const S = heal(C, V, N, N), ew = new Float32Array(n), el2 = new Float32Array(n);
  /* 사진의 명암과 혈색은 그 사람을 알아보게 하는 단서라 앞에서 볼 때는 사진대로 보여 준다. 옆으로 돌리면 얼굴 옆쪽의 얼룩과 그늘이 멍처럼 번져 보이므로, 그때는 고르게 편 살을 보여 준다.
     피부 그림(skin)에는 색만 고른 살을 담고, 돌린 정도에 따라 곱할 값 둘을 따로 적어 둔다 */
  const code = v => clamp(Math.log2(v || 1) / TINT * 127.5 + 127.5, 0, 255);
  // even: 둘레 밝기를 재서 살색 밝기로 고르게 펴는 값. 바깥으로 갈수록 좁은 범위로 되풀이한다. 넓게만 펴면 어두운 가장자리 바로 안쪽이 지나치게 밝아져 줄이 생기고, 작은 자국이 남는다
  const level = new Float32Array(n).fill(1); for (const [wide, from, to] of [[.045, .5, .8], [.014, .6, .82], [0, .74, .92]]) {
    const rad = Math.max(1, face * wide | 0); for (let i = 0; i < n; i++) if (!feat[i]) { ew[i] = 1; el2[i] = Math.min(255, lum(S[0][i], S[1][i], S[2][i]) * level[i]) } const eb = box(ew, N, N, rad), ey = box(el2, N, N, rad);
    for (let i = 0; i < n; i++) if (eb[i] > .05) level[i] *= 1 + (clamp(gl * eb[i] / ey[i], .65, 1.8) - 1) * .9 * smooth(from, to, away[i]) * smooth(.1, .75, eb[i]);
  }
  // 하얗게 비친 빛을 메운 자리에는 얼룩이 남으므로 앞에서도 고르게 편 살을 쓴다
  const spill = box(halo, N, N, Math.max(1, face * .05 | 0)); for (let i = 0; i < n; i++) if (spill[i] > .03) { const f = 1 + (level[i] - 1) * smooth(.03, .15, spill[i]); level[i] /= f; for (let k = 0; k < 3; k++) S[k][i] *= f }
  const sel = box(inside, N, N, Math.max(2, face * .05 | 0)), skin = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) skin[i * 4 + k] = clamp(S[k][i], 0, 255); skin[i * 4 + 3] = 255 * smooth(.12, .8, sel[i]) }
  const even = new Uint8Array(n); for (let i = 0; i < n; i++) even[i] = code(level[i]);
  /* tint: 다 만든 피부 그림을 사진과 견줘, 위에서 줄인 넓은 명암과 혈색을 되살리는 값(작은 그림). 살이 보이는 자리만 양쪽 똑같이 잰다. hid: 그 자리를 덮은 머리카락
     하얗게 날아간 빛, 아주 짙은 그늘, 색이 있는 조명까지 되살리면 부자연스러우니 한도를 둔다 */
  const front = hid => {
    const pc = [0, 1, 2].map(() => new Float32Array(m * m)), sc = [0, 1, 2].map(() => new Float32Array(m * m)), sw = new Float32Array(m * m), fw = new Float32Array(m * m), tint = new Uint8Array(m * m * 4), limit = (x, from, more) => x <= from ? x : from + more * (1 - Math.exp((from - x) / more));
    for (let i = 0; i < n; i++) if (feat[i]) fw[(i / N / q | 0) * m + (i % N / q | 0)] += 1 / (q * q); const fb = box(fw, m, m, 1);
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) if (inside[i] && !feat[i]) { const w = (1 - smooth(.04, .3, Math.max(h[i], hid ? hid[i] : 0))) * (1 - smooth(.04, .3, halo[i])), j = (y / q | 0) * m + (x / q | 0); if (w) { sw[j] += w; for (let k = 0; k < 3; k++) { pc[k][j] += px[i * 4 + k] * w; sc[k][j] += skin[i * 4 + k] * w } } }
    const was = soft(pc, sw, .1), now = soft(sc, sw, .1); for (let i = 0; i < m * m; i++) {
      const a = was.map((c, k) => c[i] * goal[k] / Math.max(8, ref[k])), b = now.map(c => c[i]), ya = lum(...a) || 1, yb = lum(...b) || 1, v = Math.log2(ya / gl), full = ya / yb, t = v > 0 ? 2 ** limit(v, .15, .15) * gl / yb : Math.max(full, Math.min(2 ** -limit(-v, .5, .3) * gl / yb, 1)), c = a.map((v, k) => Math.log2(v / ya / (b[k] / yb)) || 0);
      const hue = (.8 - .55 * smooth(.62, .98, side((i % m + .5) * q, ((i / m | 0) + .5) * q))) * Math.min(1, .1 / Math.max(...c.map(Math.abs))) * (1 - clamp(fb[i])); // 얼굴 끝의 혈색은 줄여야 돌렸을 때 옆얼굴 살색과 띠로 갈리지 않는다. 입술·눈·눈썹은 색을 고르게 펴지 않고 사진대로 두었으니, 둘레 살의 혈색을 한 번 더 얹지 않는다(얹으면 입술이 분홍으로, 눈동자가 붉게 뜬다)
      for (let k = 0; k < 3; k++) tint[i * 4 + k] = code(t * 2 ** (c[k] * hue)); tint[i * 4 + 3] = 255;
    }
    return tint;
  };
  if (!hair) return { skin, tint: front(), even, hair: null, tone: { skin: goal, hair: null }, ha: null };
  // 5) 머리카락층: 살과 머리카락 색 사이 어디쯤인지로 잔머리 끝까지 살린다
  const gh = goal.map((v, k) => clamp(v / ref[k], .7, 1.35)), hl = take(i => h[i] > .75, 5), hw = new Float32Array(n), HC = [0, 1, 2].map(k => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = Math.min(255, px[i * 4 + k] * gh[k]); return o });
  for (let i = 0; i < n; i++) hw[i] = smooth(.6, .85, h[i]); const hb = box(hw, N, N, Math.max(1, face * .02 | 0)); for (let i = 0; i < n; i++) hw[i] *= .02 + .98 * smooth(.7, .97, hb[i]);
  const Hf = heal(HC, hw, N, N), ht = hair.map((v, k) => v * gh[k]), hty = lum(...ht) || 1; for (let i = 0, c = [0, 0, 0]; i < n; i++) { for (let k = 0; k < 3; k++) c[k] = Hf[k][i]; const y = lum(...c); calm(c, y, ht, hty, hty < 70 ? .75 : .35); for (let k = 0; k < 3; k++) Hf[k][i] = c[k] } const ha = new Float32Array(n), known = new Float32Array(n), near = box(h, N, N, Math.max(2, face * .05 | 0)), deep = box(h, N, N, Math.max(1, face * .03 | 0)), brow = box(br, N, N, Math.max(1, face * .01 | 0));
  for (let i = 0; i < n; i++) {
    let a = h[i], dd = 0, e = 0; if (inside[i] && near[i] > .02) for (let k = 0; k < 3; k++) { const v = px[i * 4 + k], z = S[k][i] / Math.max(.2, C0[k][i] / Math.max(1, v)), d = Hf[k][i] / gh[k] - z; dd += d * d; e += (v - z) * d }
    // 머리선 둘레에서는 찾은 자리보다 사진의 어두운 정도를 더 믿는다. 그래야 이마에서 머리카락으로 서서히 어두워지는 그늘과 잔머리가 살고, 오려 붙인 선처럼 보이지 않는다. 눈썹도 어두우니 눈썹 자리는 찾은 자리를 그대로 믿는다
    if (dd > 900) a = Math.max(smooth(.6, .92, a) * (1 - .8 * smooth(900, 9000, dd) * (1 - smooth(.86, .99, deep[i])) * (1 - brow[i])), clamp(e / dd) * smooth(.01, .3, a + near[i] * .6) * (1 - brow[i] * smooth(.75, .35, a))); else a = smooth(.25, .75, a);
    if (!inside[i] && !(sk && sk[i] > .3) && h[i] > .3) a = 1; ha[i] = a; known[i] = Math.max(h[i] > .5 ? 1 : 0, inside[i], sk ? smooth(.4, .7, sk[i]) : 0);
  }
  // 얼굴과 이어지지 않은 작은 구멍(앞머리 사이 빈틈, 반사광)은 머리카락으로 메운다
  const g = 96, open = new Uint8Array(g * g), seen = new Uint8Array(g * g), cell = i => Math.min(n - 1, ((i / g | 0) + .5) * N / g | 0) * N + ((i % g + .5) * N / g | 0); for (let i = 0; i < g * g; i++) { const k = cell(i); open[i] = ha[k] < .6 && (inside[k] || (sk && sk[k] > .3)) ? 1 : 0 }
  const go = [clamp(L[4][1] * g | 0, 0, g - 1) * g + clamp(L[4][0] * g | 0, 0, g - 1)]; while (go.length) { const i = go.pop(); if (seen[i] || !open[i]) continue; seen[i] = 1; const x = i % g; if (x) go.push(i - 1); if (x < g - 1) go.push(i + 1); if (i >= g) go.push(i - g); if (i < g * g - g) go.push(i + g) }
  const wide2 = new Uint8Array(g * g); for (let i = 0; i < g * g; i++) if (seen[i]) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = i % g + a, Y = (i / g | 0) + b; if (X >= 0 && Y >= 0 && X < g && Y < g) wide2[Y * g + X] = 1 }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (ha[i] < .97 && !wide2[(y * g / N | 0) * g + (x * g / N | 0)] && at(i) >= -.2 * tall) { ha[i] = 1; known[i] = 1 } }
  const ext = heal([ha], known, N, N)[0]; for (let i = 0; i < n; i++) ext[i] += (smooth(.3, .6, ext[i]) - ext[i]) * (1 - known[i]);
  // 볼로 가시처럼 삐져나온 가는 가닥은 지운다
  const thick = box(ext, N, N, Math.max(1, face * .03 | 0)); for (let i = 0; i < n; i++) if (inside[i] || (sk && sk[i] > .3) || at(i) < .2 * tall) ext[i] *= smooth(.12, .38, thick[i]);
  // 앞머리 끝에 좁게 갈라진 틈(머리카락 사이로 비친 살)은 메운다. 3D에서는 손가락처럼 갈라진 덩어리로 보인다. 넓게 벌어진 곳과 성긴 앞머리는 그대로 둔다
  const shut = box(ext, N, N, Math.max(1, face * .055 | 0)); for (let i = 0; i < n; i++) if (ext[i] < 1) ext[i] = Math.max(ext[i], smooth(.58, .8, shut[i]));
  // 귀 앞에서 가늘어진 구레나룻은 거기서 끝난 것으로 본다. 그 아래 검은 자국은 이어폰이나 귀 그늘이라, 머리카락으로 그리면 귀 앞에 가시가 돋은 것처럼 보인다
  for (const s of [-1, 1]) {
    const wide = t => { let w = 0; for (let l = .6; l < 1.35; l += .02) { const i = spot(s * l, t); if (i >= 0 && h[i] > .5) w += .01 } return w };
    let end = .5 * tall; while (end > -tall && wide(end) >= .06) end -= .03 * tall; if (end <= -.45 * tall) continue; // 귀를 덮은 긴 머리
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const l = ((x - c0[0]) * rx + (y - c0[1]) * ry) * s / (face / 2); if (l < .45 || l > 1.3) continue; const i = y * N + x; if (inside[i] || (sk && sk[i] > .3) || h[i] > .3) ext[i] *= smooth(end - .22 * tall, end, at(i)) }
  }
  // 이마는 머리선에 가까울수록 사진에서 서서히 어두워진다(머리 그늘과 잔머리). 앞에서 어두운 곳을 밝은 살로 메웠으니, 살과 머리카락을 겹친 모습이 사진만큼 어둡도록 살을 머리색 쪽으로 물들인다. 가닥 하나하나는 뭉개고 번진 그늘만 남긴다
  if (dark) { const sw = new Float32Array(n), sm = new Float32Array(n), rb2 = Math.max(1, face * .02 | 0), nigh = box(h, N, N, Math.max(2, face * .13 | 0));
    for (let i = 0; i < n; i++) { if (!inside[i] || feat[i] || ext[i] > .85 || at(i) < .12 * tall) continue; const ys = lum(S[0][i], S[1][i], S[2][i]), y = (lum(C0[0][i], C0[1][i], C0[2][i]) - ext[i] * hty) / (1 - ext[i]); sw[i] = 1 - ext[i]; sm[i] = sw[i] * clamp((ys - y) / Math.max(20, ys - hty), 0, .8) }
    const bw2 = box(sw, N, N, rb2), bm = box(sm, N, N, rb2), [m] = heal([bm.map((v, i) => bw2[i] > .03 ? v / bw2[i] : 0)], bw2.map(v => clamp(v * 3)), N, N);
    for (let i = 0; i < n; i++) { const k = m[i] * smooth(.01, .12, nigh[i]) * smooth(.05 * tall, .22 * tall, at(i)); if (k > .01) for (let q = 0; q < 3; q++) skin[i * 4 + q] += (ht[q] - skin[i * 4 + q]) * k } }
  ext.set(box(ext, N, N, 1).map(v => clamp(v))); // 작은 사진은 화소가 커서 머리카락 끝이 계단처럼 보인다. 끝선만 살짝 뭉갠다
  hl.sort((u, v) => u[3] - v[3]); const pick = t => { const s = hl.slice(Math.floor(hl.length * (t - .06)), Math.ceil(hl.length * (t + .06))); return [0, 1, 2].map(k => s.reduce((x, v) => x + v[k], 0) / s.length * gh[k]) }, light = pick(.85), most = lum(...light) * 1.35 + 8;
  // 머리카락 끝에 섞인 밝은 배경은 뿌연 얼룩으로 보인다. 밝은 머리카락보다 더 밝은 자리는 그만큼 눌러 준다
  const face1 = box(inside, N, N, Math.max(2, face * .04 | 0)), hp = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const f = 1 - Math.max(0, 1 - most / (lum(Hf[0][i], Hf[1][i], Hf[2][i]) || 1)) * smooth(1, .5, face1[i]); for (let k = 0; k < 3; k++) hp[i * 4 + k] = clamp(Hf[k][i] * f, 0, 255); hp[i * 4 + 3] = 255 * clamp(ext[i]) }
  return { skin, tint: front(ext), even, hair: hp, tone: { skin: goal, hair: ht, dark: pick(.2), light }, ha: ext, raw: h, ears, flow: comb(Y, h, N, face) };
}
