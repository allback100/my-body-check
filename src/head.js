// 사진 속 얼굴 점(478개)으로 3D 머리를 내 얼굴 모양으로 바꾸고, 정점마다 사진의 어느 자리를 비출지 정한다. three.js 와 무관한 순수 계산.
import { AT, MIR, USE } from './data/face478.js';
import { clamp, smooth } from './mesh.js';

export const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
export const EYE_R = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7], EYE_L = [362, 398, 384, 385, 386, 387, 388, 466, 263, 249, 390, 373, 374, 380, 381, 382];
export const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
export const BROW_R = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46], BROW_L = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];

// 3D 머리 위의 얼굴 점 468개
export const marks = P => AT.map(([a, b, c, u, v]) => { const w = 1 - u - v; return [0, 1, 2].map(k => P[a * 3 + k] * w + P[b * 3 + k] * u + P[c * 3 + k] * v) });
// 입 안쪽 면의 정점: 면이 입 가운데(c)를 향한다. n: 정점마다 바깥 방향
export const inMouth = (P, n, head, c) => head.filter(i => { const d = [0, 1, 2].map(k => P[i * 3 + k] - c[k]); return Math.abs(d[0]) < .4 && Math.abs(d[1]) < .6 && d[1] < .17 && d[2] > -.2 && d[2] < .9 && d[0] * n[i * 3] + d[1] * n[i * 3 + 1] + d[2] * n[i * 3 + 2] < 0 });
/* 사진을 입히는 곳과 같은 삼각형에 있는 바깥 점에도 사진 좌표를 채운다. 비어 있으면(0,0) 그 사이가 사진의 엉뚱한 곳에서 색을 가져와 목이나 턱선에 선이 생긴다
   C: 점마다 [u, v, 섞는 정도, 빛], at(i): 사진 좌표 */
export function rim(C, tri, at) {
  const out = new Set(); for (let t = 0; t < tri.length; t += 3) if (C[tri[t] * 4 + 2] || C[tri[t + 1] * 4 + 2] || C[tri[t + 2] * 4 + 2]) for (let k = 0; k < 3; k++) if (!C[tri[t + k] * 4 + 2]) out.add(tri[t + k]);
  for (const i of out) C.set([...at(i), 0, 1], i * 4);
}
/* 머리·목(own)과 맞닿은 어깨 쪽 정점과, 얼굴 모양을 맞출 때 따라 움직이는 정도 [[정점, 0~1]]: 이음새에서 1, 1(10cm) 떨어지면 0. low 보다 낮은 곳은 보지 않는다 */
export function hemOf(P, tri, own, low) {
  const rim = new Set(), out = new Map(), at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; for (let k = 0; k < tri.length; k += 3) { const t = [tri[k], tri[k + 1], tri[k + 2]], h = t.filter(i => own[i]); if (h.length % 3) h.forEach(i => rim.add(i)) }
  const edge = [...rim].map(at); for (const i of tri) { if (own[i] || out.has(i) || P[i * 3 + 1] < low) continue; const [x, y, z] = at(i); let d = 9; for (const e of edge) d = Math.min(d, Math.hypot(x - e[0], y - e[1], z - e[2])); out.set(i, 1 - smooth(0, 1, d)) } return [...out].filter(e => e[1] > 0);
}
// 두 입술이 맞닿는 선을 이루는 점: [윗입술 안쪽, 아랫입술 안쪽] 짝
const SEAM = [[78, 78], [191, 95], [80, 88], [81, 178], [82, 87], [13, 14], [312, 317], [311, 402], [310, 318], [415, 324], [308, 308]];
/* 입술 사이 가는 틈으로 입 안쪽이 비쳐 선처럼 보이지 않게, 입 안쪽 면(inner)을 두 입술이 만나는 선으로 모아 틈을 막는다. m: 3D 얼굴 점 */
export function seal(P, inner, m) {
  const s = SEAM.map(([a, b]) => [0, 1, 2].map(k => (m[a][k] + m[b][k]) / 2)).sort((a, b) => a[0] - b[0]), n = s.length - 1, lap = .01 * (s[n][0] - s[0][0]);
  for (const i of inner) {
    const x = clamp(P[i * 3], s[0][0], s[n][0]); let k = 0; while (k < n - 1 && s[k + 1][0] < x) k++; const u = (x - s[k][0]) / (s[k + 1][0] - s[k][0] || 1), y = s[k][1] + (s[k + 1][1] - s[k][1]) * u, z = s[k][2] + (s[k + 1][2] - s[k][2]) * u;
    P[i * 3 + 1] += (y + (P[i * 3 + 1] > y ? -lap : lap) - P[i * 3 + 1]) * smooth(.01, .08, z - P[i * 3 + 2]);
  }
}
// 눈 두 개와 입의 가운데
const mid = (p, ids) => { const c = [0, 0]; for (const i of ids) { c[0] += p[i][0] / ids.length; c[1] += p[i][1] / ids.length } return c };
// 얼굴이 앞을 보는 정도: 코끝에서 양쪽 얼굴 끝까지 거리의 비율. 1이면 정면, 0에 가까우면 옆얼굴
export const facing = L => { const [a, b, u, d, n] = [234, 454, 10, 152, 1].map(i => L[i]), x = d[1] - u[1], y = u[0] - d[0], far = q => Math.abs((n[0] - q[0]) * x + (n[1] - q[1]) * y), l = far(a), r = far(b); return Math.min(l, r) / (Math.max(l, r) || 1) };
export const anchors = p => [mid(p, EYE_R), mid(p, EYE_L), mid(p, LIPS)];

// 세 점(두 눈, 입)이 a → b 로 가는 곧은 변환
export function affine(a, b) {
  const [p, q, r] = a, d = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]); if (Math.abs(d) < 1e-9) return p => [p[0], p[1]];
  return ([x, y]) => { const u = ((x - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (y - p[1])) / d, v = ((q[0] - p[0]) * (y - p[1]) - (x - p[0]) * (q[1] - p[1])) / d; return [0, 1].map(k => b[0][k] + u * (b[1][k] - b[0][k]) + v * (b[2][k] - b[0][k])) };
}

/* 닮음 변환 X ≈ s·R·M + t (크기·방향·자리). Horn 의 사원수 방법 */
export function pose(M, X, w) {
  let W = 0; const a = [0, 0, 0], b = [0, 0, 0]; for (let i = 0; i < M.length; i++) { W += w[i]; for (let k = 0; k < 3; k++) { a[k] += w[i] * M[i][k]; b[k] += w[i] * X[i][k] } } for (let k = 0; k < 3; k++) { a[k] /= W; b[k] /= W }
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let mm = 0;
  for (let i = 0; i < M.length; i++) for (let p = 0; p < 3; p++) { const u = M[i][p] - a[p]; mm += w[i] * u * u; for (let q = 0; q < 3; q++) S[p][q] += w[i] * u * (X[i][q] - b[q]) }
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const A = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, yy - xx - zz, yz + zy], [xy - yx, zx + xz, yz + zy, zz - xx - yy]], V = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (let it = 0; it < 40; it++) { let p = 0, q = 1, m = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (Math.abs(A[i][j]) > m) { m = Math.abs(A[i][j]); p = i; q = j } if (m < 1e-12) break;
    const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.hypot(th, 1)), c = 1 / Math.hypot(t, 1), s = t * c;
    for (let i = 0; i < 4; i++) { const u = A[i][p], v = A[i][q]; A[i][p] = c * u - s * v; A[i][q] = s * u + c * v } for (let i = 0; i < 4; i++) { const u = A[p][i], v = A[q][i]; A[p][i] = c * u - s * v; A[q][i] = s * u + c * v } for (let i = 0; i < 4; i++) { const u = V[i][p], v = V[i][q]; V[i][p] = c * u - s * v; V[i][q] = s * u + c * v } }
  let k = 0; for (let i = 1; i < 4; i++) if (A[i][i] > A[k][k]) k = i; const [w0, x, y, z] = [0, 1, 2, 3].map(i => V[i][k]);
  const R = [[1 - 2 * (y * y + z * z), 2 * (x * y - w0 * z), 2 * (x * z + w0 * y)], [2 * (x * y + w0 * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w0 * x)], [2 * (x * z - w0 * y), 2 * (y * z + w0 * x), 1 - 2 * (x * x + y * y)]];
  let n = 0; for (let i = 0; i < M.length; i++) { const u = M[i].map((v, j) => v - a[j]); for (let p = 0; p < 3; p++) n += w[i] * (X[i][p] - b[p]) * (R[p][0] * u[0] + R[p][1] * u[1] + R[p][2] * u[2]) }
  const s = n / mm, t = [0, 1, 2].map(p => b[p] - s * (R[p][0] * a[0] + R[p][1] * a[1] + R[p][2] * a[2]));
  return { s, R, t };
}

/* 점 몇 개의 값을 공간 전체로 부드럽게 번지게 한다(거리 함수 보간). C: 점 [x,y,z][], D: 값 [][], lam: 클수록 매끈 */
export function spread(C, D, lam) {
  const n = C.length, m = D[0].length, N = n + 4, Q = N + m, A = Array.from({ length: N }, () => new Float64Array(Q));
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = -Math.hypot(C[i][0] - C[j][0], C[i][1] - C[j][1], C[i][2] - C[j][2]); A[i][i] += lam; A[i][n] = A[n][i] = 1; for (let k = 0; k < 3; k++) A[i][n + 1 + k] = A[n + 1 + k][i] = C[i][k]; for (let k = 0; k < m; k++) A[i][N + k] = D[i][k] }
  for (let c = 0; c < N; c++) { let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;[A[c], A[p]] = [A[p], A[c]]; const pr = A[c], d = pr[c] || 1e-12; for (let r = c + 1; r < N; r++) { const f = A[r][c] / d; if (f) { const ar = A[r]; for (let k = c; k < Q; k++) ar[k] -= f * pr[k] } } }
  const W = Array.from({ length: m }, () => new Float64Array(N)); for (let k = 0; k < m; k++) for (let r = N - 1; r >= 0; r--) { let v = A[r][N + k]; for (let c = r + 1; c < N; c++) v -= A[r][c] * W[k][c]; W[k][r] = v / (A[r][r] || 1e-12) }
  const Q3 = Float64Array.from(C.flat()); return (x, y, z, out) => { for (let k = 0; k < m; k++) out[k] = W[k][n] + W[k][n + 1] * x + W[k][n + 2] * y + W[k][n + 3] * z; for (let i = 0; i < n; i++) { const a = x - Q3[i * 3], b = y - Q3[i * 3 + 1], c = z - Q3[i * 3 + 2], r = -Math.sqrt(a * a + b * b + c * c); for (let k = 0; k < m; k++) out[k] += W[k][i] * r } return out };
}

/* 앞 사진 한 장으로는 코와 턱이 얼마나 나왔는지 잴 수 없다. 읽은 깊이가 한국 성인의 평균 옆얼굴에서 벗어난 만큼 평균 쪽으로 당긴다(앞에서 본 모양은 그대로).
   턱: 미간-코밑-턱이 꺾인 각도 약 10도. 코: 콧대 길이에 대한 코끝 높이 약 .49. M: 3D 얼굴 점, D: 옮길 양(바로 고친다) */
export function profile(M, D) {
  const at = i => [M[i][1] + D[i][1], M[i][2] + D[i][2]], g = at(9), s = at(2), p = at(199), root = at(168), ear = (at(234)[1] + at(454)[1]) / 2, tip = [4, 1, 5].map(at).reduce((a, b) => b[1] > a[1] ? b : a), wing = (at(129)[1] + at(358)[1]) / 2;
  const up = Math.atan2(s[1] - g[1], g[0] - s[0]), down = Math.atan2(s[1] - p[1], s[0] - p[0]), bent = up + down, want = 10.5 * Math.PI / 180, turn = clamp(bent - want, -.07, .16) * .85, chin = (Math.tan(down) - Math.tan(down - turn)) * (s[0] - p[0]);
  const len = Math.hypot(root[0] - tip[0], root[1] - tip[1]), line = y => root[1] + (s[1] - root[1]) * clamp((root[0] - y) / (root[0] - s[0])), high = tip[1] - line(tip[0]), low = clamp((tip[1] - wing) / len - .495, -.05, .12) * len * .85, thin = clamp(low / (high || 1), -.15, .35);
  for (let i = 0; i < M.length; i++) { const [y, z] = at(i); let d = 0;
    if (y < s[0]) d += chin * smooth(0, 1, (s[0] - y) / (s[0] - p[0])) * smooth(ear + .1 * (p[1] - ear), p[1] - .1 * (p[1] - ear), z);
    const over = z - line(y); if (over > 0 && y < root[0] && y > s[0] - .02) d -= over * thin * smooth(root[0], root[0] - .3 * (root[0] - s[0]), y);
    D[i][2] += d }
}
/* 앱의 얼굴 보기 카메라가 눈에서 떨어진 거리와 눈보다 높은 정도(3D 단위). 사진도 여기서 찍었다고 보고 맞춘다.
   이걸 빼면 뒤로 물러난 볼과 턱이 사진에서 한 번, 화면에서 또 한 번 작아져서 턱이 짧고 좁은 얼굴이 된다 */
export const CAM = { far: 9, up: .29 };
// 그 카메라로 본 자리를 깊이 zs 인 평면 위의 자리로 바꾼다. eye: 두 눈 사이의 3D 자리
export const lens = (eye, zs) => { const k = CAM.far + eye[2], h = eye[1] + CAM.up; return (x, y, z) => { const g = (k - zs) / (k - z); return [x * g, h + (y - h) * g] } };
const between = m => [0, 1, 2].map(k => (m[33][k] + m[133][k] + m[362][k] + m[263][k]) / 4);

/* P: 몸 정점(바로 고친다), verts: 머리·목 정점, eyes: 눈알 정점 묶음 두 개, L: 사진 속 얼굴 점 [x,y,z](0~1, 아래쪽이 +, z 는 가까울수록 -)
   hem: 머리·목과 맞닿은 어깨 쪽 정점과 따라 움직이는 정도 [[정점, 0~1]]. 목 아래에 턱이 지지 않게 한다
   돌려주는 값: proj(x,y,z) = 사진 좌표 [u,v] */
export function fitHead(P, verts, eyes, L, hem = []) {
  const M = marks(P), F = M.map((_, i) => [L[i][0], -L[i][1], -L[i][2]]), low = M[152][1], brow = (M[105][1] + M[334][1]) / 2, eye = between(M);
  // 표정에 따라 움직이는 입·턱은 방향을 잴 때 덜 믿는다
  const w = M.map((m, i) => .15 + .85 * smooth(low + .2 * (brow - low), low + .6 * (brow - low), m[1])); let X = F, s, R, t, C, near; const deep = (x, y, z) => R[2][0] * x + R[2][1] * y + R[2][2] * z;
  // 원근을 편다: 카메라에서 먼 점일수록 사진에 작게 찍혔으므로, 화면 가운데(C)에서 그만큼 바깥으로 되돌린다
  for (let it = 0; it < 4; it++) {
    ({ s, R, t } = pose(M, X, w)); const e = deep(...eye); C = [0, 1].map(k => s * (R[k][0] * eye[0] + R[k][1] * eye[1] + R[k][2] * eye[2] + k * CAM.up) + t[k]); near = z => (CAM.far + e - z) / CAM.far;
    if (it < 3) X = F.map((p, i) => { const z = deep(...M[i]), k = near(z + ((p[2] - t[2]) / s - z) * .55); return [C[0] + (p[0] - C[0]) * k, C[1] + (p[1] - C[1]) * k, p[2]] });
  }
  const back = p => { const d = [0, 1, 2].map(k => p[k] - t[k]); return [0, 1, 2].map(k => (R[0][k] * d[0] + R[1][k] * d[1] + R[2][k] * d[2]) / s) };
  const yaw = Math.asin(clamp(R[2][0], -1, 1)), sym = smooth(.08, .45, Math.abs(yaw)) * .75, width = Math.abs(M[454][0] - M[234][0]), lim = width * .2;
  const D0 = M.map((m, i) => { const u = back(X[i]); return [u[0] - m[0], u[1] - m[1], (u[2] - m[2]) * .55] });
  // 옆을 본 사진은 가려진 쪽을 믿기 어려워서 좌우를 섞는다
  const D = D0.map((d, i) => { const o = D0[MIR[i]], q = [(d[0] - o[0]) / 2, (d[1] + o[1]) / 2, (d[2] + o[2]) / 2], r = d.map((v, k) => v + (q[k] - v) * sym), l = Math.hypot(...r); return l > lim ? r.map(v => v * lim / l) : r });
  profile(M, D);
  const f = spread(USE.map(i => M[i]), USE.map(i => D[i]), width * .04), o = [0, 0, 0], chin = M[152], y1 = chin[1] - .05 * width, y0 = chin[1] - .75 * width;
  const move = (i, w) => { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; f(x, y, z, o); const k = smooth(y0, y1, y) * w; for (let q = 0; q < 3; q++) P[i * 3 + q] += o[q] * k };
  for (const i of verts) move(i, 1); for (const [i, w] of hem) move(i, w);
  for (const e of eyes) { const c = [0, 0, 0]; for (const i of e) for (let q = 0; q < 3; q++) c[q] += P[i * 3 + q] / e.length; f(...c, o); for (const i of e) { P[i * 3] += o[0]; P[i * 3 + 1] += o[1]; P[i * 3 + 2] += o[2] - .012 * width } }
  // 사진에 비춘 자리. 얼굴 점마다 남는 작은 차이를 둘레로 나눠서 맞춘다
  const N = marks(P), flat = (x, y, z) => { const k = near(deep(x, y, z)), u = s * (R[0][0] * x + R[0][1] * y + R[0][2] * z) + t[0], v = s * (R[1][0] * x + R[1][1] * y + R[1][2] * z) + t[1]; return [C[0] + (u - C[0]) / k, -(C[1] + (v - C[1]) / k)] };
  const E = Float64Array.from(USE.flatMap(i => { const p = flat(...N[i]); return [...N[i], L[i][0] - p[0], L[i][1] - p[1]] })), g = 1 / (2 * (width * .055) ** 2), far = 10 / g; // 먼 점은 영향이 없으므로 건너뛴다
  const proj = (x, y, z) => { const p = flat(x, y, z); let a = 0, b = 0, c = .35; for (let e = 0; e < E.length; e += 5) { const u = x - E[e], v = y - E[e + 1], w = (z - E[e + 2]) * .5, d = u * u + v * v + w * w; if (d > far) continue; const k = Math.exp(-d * g); a += k * E[e + 3]; b += k * E[e + 4]; c += k } return [p[0] + a / c, p[1] + b / c] };
  return { proj, flat, yaw, pitch: Math.asin(clamp(R[2][1], -1, 1)), scale: s, width, marks: N, eye: between(N) };
}
