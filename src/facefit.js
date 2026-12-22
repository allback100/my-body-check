// 사진 얼굴을 3D 머리에 입히는 계산: 특징점 68개로 사진과 머리를 맞추고, 얼굴 모양과 색을 옮긴다. three.js 와 무관한 순수 계산.
import LM from './data/face68.js';
import { clamp, smooth } from './mesh.js';

const mid = (p, ids) => { const c = [0, 0]; for (const i of ids) { c[0] += p[i][0] / ids.length; c[1] += p[i][1] / ids.length } return c };
export const EYE_L = [36, 37, 38, 39, 40, 41], EYE_R = [42, 43, 44, 45, 46, 47], MOUTH = [48, 54, 51, 57];
export const anchors = p => [mid(p, EYE_L), mid(p, EYE_R), mid(p, MOUTH)];

// 3D 머리에서 특징점 68개의 앞면 좌표
export const marks = P => LM.map(([a, b, c, u, v]) => { const w = 1 - u - v; return [0, 1, 2].map(k => P[a * 3 + k] * w + P[b * 3 + k] * u + P[c * 3 + k] * v) });

// 세 점(두 눈, 입)이 a → b 로 가는 곧은 변환(affine)
export function affine(a, b) {
  const [p, q, r] = a, d = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]); if (Math.abs(d) < 1e-9) return x => x;
  return ([x, y]) => { const u = ((x - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (y - p[1])) / d, v = ((q[0] - p[0]) * (y - p[1]) - (x - p[0]) * (q[1] - p[1])) / d; return [0, 1].map(k => b[0][k] + u * (b[1][k] - b[0][k]) + v * (b[2][k] - b[0][k])) };
}
// 닮음 변환(돌리기·크기·옮기기) a → b 를 가장 잘 맞게
export function similar(a, b) {
  const n = a.length, m = p => p.reduce((s, q) => [s[0] + q[0] / n, s[1] + q[1] / n], [0, 0]), A = m(a), B = m(b); let c = 0, s = 0, d = 0;
  for (let i = 0; i < n; i++) { const x = a[i][0] - A[0], y = a[i][1] - A[1], X = b[i][0] - B[0], Y = b[i][1] - B[1]; c += x * X + y * Y; s += x * Y - y * X; d += x * x + y * y }
  c /= d; s /= d; return ([x, y]) => { x -= A[0]; y -= A[1]; return [B[0] + c * x - s * y, B[1] + s * x + c * y] };
}
// 얇은 판 휘기(thin plate spline): from 의 점들이 to 로 가도록 평면 전체를 부드럽게 휜다
export function warp(from, to, reg = .002) {
  const n = from.length, N = n + 3, U = r2 => r2 < 1e-12 ? 0 : r2 * Math.log(r2) * .5;
  const s = Math.max(...from.map(p => Math.hypot(p[0] - from[0][0], p[1] - from[0][1]))) || 1, f = from.map(p => [p[0] / s, p[1] / s]);
  const M = Array.from({ length: N }, () => new Float64Array(N + 2));
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) M[i][j] = U((f[i][0] - f[j][0]) ** 2 + (f[i][1] - f[j][1]) ** 2) + (i === j ? reg : 0); M[i][n] = M[n][i] = 1; M[i][n + 1] = M[n + 1][i] = f[i][0]; M[i][n + 2] = M[n + 2][i] = f[i][1]; M[i][N] = to[i][0]; M[i][N + 1] = to[i][1] }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;[M[c], M[p]] = [M[p], M[c]]; const d = M[c][c] || 1e-12; for (let r = 0; r < N; r++) if (r !== c) { const k = M[r][c] / d; if (k) for (let q = c; q < N + 2; q++) M[r][q] -= k * M[c][q] } }
  const W = M.map((r, i) => [r[N] / (r[i] || 1e-12), r[N + 1] / (r[i] || 1e-12)]);
  return (x, y) => { x /= s; y /= s; let a = W[n][0] + W[n + 1][0] * x + W[n + 2][0] * y, b = W[n][1] + W[n + 1][1] * x + W[n + 2][1] * y; for (let i = 0; i < n; i++) { const u = U((x - f[i][0]) ** 2 + (y - f[i][1]) ** 2); a += W[i][0] * u; b += W[i][1] * u } return [a, b] };
}

/* 머리 정점마다 사진 좌표(0~1)를 정하고, 얼굴 모양을 사진 쪽으로 옮긴다. P 를 바로 고친다.
   pts: 사진 속 특징점 68개(0~1, 아래쪽이 +). eyes: 눈알 정점 묶음 두 개(통째로 옮긴다) */
export function fitFace(B, P, verts, eyes, pts, strength = .9) {
  const m = marks(P), L = m.map(p => [p[0], p[1]]), q = pts.map(p => [p[0], -p[1]]), F = warp(L, q);
  const fuv = new Float32Array(B.N * 2), fw = new Float32Array(B.N);
  const width = Math.hypot(L[16][0] - L[0][0], L[16][1] - L[0][1]), nose = m[30][2], ear = (m[0][2] + m[16][2]) / 2, top = Math.max(...L.slice(17, 27).map(p => p[1])), chin = L[8][1];
  const S = similar(q, L), max = width * .17;
  const D = q.map((p, i) => { const t = S(p); let x = (t[0] - L[i][0]) * strength, y = (t[1] - L[i][1]) * strength; const l = Math.hypot(x, y); if (l > max) { x *= max / l; y *= max / l } return [x, y] });
  const sg = 2 * (width * .13) ** 2;
  const shift = (x, y) => { let a = 0, b = 0, w = 0; for (let i = 0; i < 68; i++) { const k = Math.exp(-((x - L[i][0]) ** 2 + (y - L[i][1]) ** 2) / sg); a += D[i][0] * k; b += D[i][1] * k; w += k } const g = w / (w + .06); return w < 1e-6 ? [0, 0] : [a / w * g, b / w * g] };
  const put = (i, x, y) => { const [u, v] = F(x, y); fuv[i * 2] = u; fuv[i * 2 + 1] = -v };
  for (const i of verts) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; put(i, x, y);
    // 옆·뒤로 갈수록 사진을 거두고 피부색으로 이어 준다
    fw[i] = smooth(ear - .02 * width, ear + (nose - ear) * .3, z);
    const [a, b] = shift(x, y), k = smooth(ear - .75 * width, ear, z) * smooth(chin - .45 * width, chin - .05 * width, y) * (1 - smooth(top + .1 * width, top + .7 * width, y) * .8);
    P[i * 3] += a * k; P[i * 3 + 1] += b * k;
  }
  for (const e of eyes) { let x = 0, y = 0; for (const i of e) { x += P[i * 3] / e.length; y += P[i * 3 + 1] / e.length } const [a, b] = shift(x, y); for (const i of e) { put(i, P[i * 3], P[i * 3 + 1]); fw[i] = 1; P[i * 3] += a; P[i * 3 + 1] += b } }
  return { fuv, fw };
}

/* ---------- 색 ---------- */
const poly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c };
function box(a, W, H, r) { // 상자 흐림 두 번
  let s = a; for (let pass = 0; pass < 2; pass++) for (const [n, m, st, ln] of [[H, W, 1, W], [W, H, W, 1]]) { const o = new Float32Array(s.length); for (let i = 0; i < n; i++) { let sum = 0, c = 0; const at = k => i * ln + k * st; for (let k = 0; k < Math.min(r, m); k++) { sum += s[at(k)]; c++ } for (let k = 0; k < m; k++) { if (k + r < m) { sum += s[at(k + r)]; c++ } if (k - r - 1 >= 0) { sum -= s[at(k - r - 1)]; c-- } o[at(k)] = sum / c } } s = o }
  return s;
}
const lumOf = (r, g, b) => .3 * r + .59 * g + .11 * b;
// 볼과 코에서 피부색을, 이마 위에서 머리색을 읽는다 (px: RGBA, 사진 폭 W 높이 H, pts 0~1)
export function readTone(px, W, H, pts) {
  const p = pts.map(q => [q[0] * W, q[1] * H]), [l, r, m] = anchors(p), eye = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], up = [eye[0] - m[0], eye[1] - m[1]], d = Math.hypot(r[0] - l[0], r[1] - l[1]);
  const grab = (cx, cy, rad) => { const o = []; for (let y = Math.max(0, cy - rad | 0); y < Math.min(H, cy + rad); y++) for (let x = Math.max(0, cx - rad | 0); x < Math.min(W, cx + rad); x++) { const k = (y * W + x) * 4; o.push([px[k], px[k + 1], px[k + 2]]) } return o };
  const med = a => { if (a.length < 12) return null; a.sort((u, v) => lumOf(...u) - lumOf(...v)); const c = a.slice(a.length * .25 | 0, a.length * .8 | 0); return [0, 1, 2].map(k => c.reduce((s, q) => s + q[k], 0) / c.length) };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const cheeks = [mix(l, p[48], .5), mix(r, p[54], .5), mix(p[2], p[31], .55), mix(p[14], p[35], .55), p[29]].flatMap(q => grab(q[0], q[1], d * .1)), skin = med(cheeks);
  let hairPx = []; for (const k of [1.25, 1.45, 1.65]) for (const s of [-.35, 0, .35]) hairPx.push(...grab(eye[0] + up[0] * k + (r[0] - l[0]) * s, eye[1] + up[1] * k + (r[1] - l[1]) * s, d * .1));
  // 가장 어두운 쪽 절반만 머리카락으로 본다(밝은 배경이 섞여 들어오기 때문)
  hairPx.sort((u, v) => lumOf(...u) - lumOf(...v)); const h = med(hairPx.slice(0, hairPx.length * .45 | 0));
  return { skin, hair: h && skin && lumOf(...h) < lumOf(...skin) * .82 ? h : null };
}
// 얼굴 한쪽이 머리카락·그늘·배경으로 덮였으면 반대쪽 같은 자리의 살로 메운다
const TWIN = Array.from({ length: 68 }, (_, i) => i < 17 ? 16 - i : i < 27 ? 43 - i : i < 31 ? i : i < 36 ? 66 - i : i < 40 ? 81 - i : i < 42 ? 87 - i : i < 46 ? 81 - i : i < 48 ? 87 - i : i < 55 ? 102 - i : i < 60 ? 114 - i : i < 65 ? 124 - i : 132 - i);
function patch(px, W, H, p, a, keep, bad) {
  const n = W * H, step = 8, gw = Math.ceil(W / step) + 2, gh = Math.ceil(H / step) + 2, f = warp(p, p.map((_, i) => p[TWIN[i]])), G = new Float32Array(gw * gh * 2), D = Math.hypot(keep[1][0] - keep[0][0], keep[1][1] - keep[0][1]);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const q = f(x * step, y * step); G[(y * gw + x) * 2] = q[0]; G[(y * gw + x) * 2 + 1] = q[1] }
  const M = new Int32Array(n).fill(-1), e = new Float32Array(n), w = new Float32Array(n);
  for (let i = 0; i < n; i++) e[i] = a[i] ? bad(i, i * 4) : 1.5;
  const E = box(e, W, H, Math.max(1, D * .05 | 0));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, u = x / step, v = y / step, gx = u | 0, gy = v | 0, fx = u - gx, fy = v - gy, g = (gy * gw + gx) * 2, at = k => (G[g + k] * (1 - fx) + G[g + 2 + k] * fx) * (1 - fy) + (G[g + gw * 2 + k] * (1 - fx) + G[g + gw * 2 + 2 + k] * fx) * fy, mx = Math.round(at(0)), my = Math.round(at(1));
    if (mx < 0 || my < 0 || mx >= W || my >= H || !a[my * W + mx]) continue; const j = my * W + mx; M[i] = j;
    // 눈동자와 입은 좌우가 달라서 손대지 않는다
    const c = Math.min(Math.hypot(x - keep[0][0], (y - keep[0][1]) * 1.5) / (D * .3), Math.hypot(x - keep[1][0], (y - keep[1][1]) * 1.5) / (D * .3), Math.hypot(x - keep[2][0], (y - keep[2][1]) * 1.3) / (D * .45));
    w[i] = smooth(.12, .34, E[i] - E[j]) * smooth(.9, 1.35, c);
  }
  const S = box(w, W, H, Math.max(1, D * .06 | 0)), out = new Uint8ClampedArray(px);
  for (let i = 0; i < n; i++) if (S[i] > .01 && M[i] >= 0) { const j = M[i] * 4, k = i * 4, t = a[i] ? S[i] : 1; if (!a[i] && S[i] < .5) continue; for (let c = 0; c < 3; c++) out[k + c] = px[k + c] + (px[j + c] - px[k + c]) * t }
  for (let i = 0; i < n; i++) if (!a[i] && S[i] >= .5 && M[i] >= 0) a[i] = 1;
  return out;
}
// 3D 에 입힐 그림을 만든다: 얼굴 안쪽만 남기고(가장자리는 흐리게), 조명 얼룩을 줄이고, 몸의 피부색과 이어지게 맞춘다
export function bake(px, W, H, pts, tone) {
  const p = pts.map(q => [q[0] * W, q[1] * H]), [l, r, m] = anchors(p), eye = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], up = [eye[0] - m[0], eye[1] - m[1]], n = W * H;
  const c = mid(p, [...Array(27).keys()]), jaw = p.slice(0, 17).map(q => [c[0] + (q[0] - c[0]) * .93, c[1] + (q[1] - c[1]) * .95]);
  const brow = p.slice(17, 27).map((q, i) => { const k = .38 + .3 * Math.sin((i + .5) / 10 * Math.PI); return [q[0] + up[0] * k, q[1] + up[1] * k] }).reverse(), shape = [...jaw, ...brow];
  const { skin, hair } = readTone(px, W, H, pts), ref = skin || [200, 160, 140], refL = lumOf(...ref), chroma = (R, G, B) => { const s = R + G + B + 1; return [R / s, G / s] }, rc = chroma(...ref), hc = hair && chroma(...hair), hl = hair && lumOf(...hair);
  const a = new Float32Array(n), Y = new Float32Array(n), ul = up[0] ** 2 + up[1] ** 2, bm = mid(p, [19, 24]), ed = (r[0] - l[0]) ** 2 + (r[1] - l[1]) ** 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, k = i * 4, R = px[k], G = px[k + 1], Bl = px[k + 2]; Y[i] = lumOf(R, G, Bl); if (!poly(shape, x, y)) continue;
    // 눈썹 위쪽에서 피부와 많이 다른 색(앞머리, 모자)은 뺀다
    const h = ((x - bm[0]) * up[0] + (y - bm[1]) * up[1]) / ul; let v = 1;
    const t = ((x - l[0]) * (r[0] - l[0]) + (y - l[1]) * (r[1] - l[1])) / ed; if (h > .1 || (h > -.9 && (t < -.42 || t > 1.42))) { const q = chroma(R, G, Bl), dc = Math.hypot(q[0] - rc[0], q[1] - rc[1]), dl = Y[i] / refL; v = dl < .62 || dc > .06 ? 0 : 1;
      if (v && hc) { const a = dc * 6 + Math.abs(Y[i] - refL) / 255, b = Math.hypot(q[0] - hc[0], q[1] - hc[1]) * 6 + Math.abs(Y[i] - hl) / 255; if (b < a * 1.1) v = 0 } }
    a[i] = v;
  }
  px = patch(px, W, H, p, a, [l, r, m], (i, k) => { const q = chroma(px[k], px[k + 1], px[k + 2]); return Math.hypot(q[0] - rc[0], q[1] - rc[1]) * 7 + Math.max(0, refL - Y[i]) / refL * .9 });
  // 색 조명이나 뒷배경 색이 묻은 살은 밝기만 남기고 내 피부색으로 되돌린다(눈동자와 입술은 그대로)
  const ew = Math.sqrt(ed), S = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, k = i * 4, q = chroma(px[k], px[k + 1], px[k + 2]), c = Math.min(Math.hypot(x - l[0], (y - l[1]) * 1.9) / (ew * .25), Math.hypot(x - r[0], (y - r[1]) * 1.9) / (ew * .25), Math.hypot(x - m[0], (y - m[1]) * 1.6) / (ew * .5)); S[i] = smooth(.03, .075, Math.hypot(q[0] - rc[0], q[1] - rc[1])) * smooth(.85, 1.15, c); Y[i] = lumOf(px[k], px[k + 1], px[k + 2]) }
  const Sb = box(S, W, H, Math.max(1, ew * .03 | 0));
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) px[i * 4 + k] += (ref[k] * Y[i] / refL - px[i * 4 + k]) * Sb[i] * .9;
  const face = Math.hypot(p[16][0] - p[0][0], p[16][1] - p[0][1]), soft = box(a, W, H, Math.max(2, face * .045 | 0)), wide = Math.max(4, face * .2 | 0);
  const lw = box(a, W, H, wide), ly = box(Y.map((v, i) => v * a[i]), W, H, wide), gain = tone ? tone.map((t, k) => clamp(t / ref[k], .6, 1.7)) : [1, 1, 1], out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const low = lw[i] > .02 ? ly[i] / lw[i] : refL, g = (refL / Math.max(low, 12)) ** .6; for (let k = 0; k < 3; k++) out[i * 4 + k] = clamp(px[i * 4 + k] * g * gain[k], 0, 255); out[i * 4 + 3] = 255 * smooth(.42, .98, soft[i]) }
  return out;
}
