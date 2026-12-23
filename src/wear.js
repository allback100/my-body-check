// 옷: 몸에 붙는 옷 메시를 천처럼 다듬고, 옷 경계(목선·소매·밑단)를 곧게 자를 좌표를 만든다. three.js 와 무관한 순수 계산.
import { clamp, smooth } from './mesh.js';

// 옷 정점마다 이웃 정점과 가장 가까운 몸 정점을 한 번만 찾아 둔다
function links(B) {
  if (B._wear) return B._wear;
  const { idx, parts, base: P } = B, ids = k => idx.subarray(parts[k][0], parts[k][0] + parts[k][1]), T = ids('tights'), list = [...new Set(T)], nb = new Map(list.map(i => [i, new Set()]));
  for (let k = 0; k < T.length; k += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { nb.get(T[k + a]).add(T[k + b]); nb.get(T[k + b]).add(T[k + a]) }
  const C = .4, key = (x, y, z) => Math.floor(x / C) * 1e6 + Math.floor(y / C) * 1e3 + Math.floor(z / C), cell = new Map(); for (const i of new Set(ids('body'))) { const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); (cell.get(k) || cell.set(k, []).get(k)).push(i) }
  const near = list.map(i => { let b = -1, m = 1e9; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (let e = -1; e < 2; e++) for (const j of cell.get(key(P[i * 3] + a * C, P[i * 3 + 1] + c * C, P[i * 3 + 2] + e * C)) || []) { const d = (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2; if (d < m) { m = d; b = j } } return b });
  return B._wear = { list, nb: list.map(i => [...nb.get(i)]), near };
}

/* 옷 정점을 다듬는다(P 를 바로 고친다). n: 몸 법선, f(i): 옷 경계 안쪽으로 들어온 거리.
   울퉁불퉁한 곳은 펴고, 살 밖으로 나오게 밀고, 끝단은 살에 가깝게 붙인다 */
export function tailor(B, P, n, f) {
  const { list, nb, near } = links(B), at = new Map(list.map((i, k) => [i, k])); let cur = Float64Array.from(list.flatMap(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]));
  const nbk = B._wear.nbk ??= nb.map(a => a.map(i => at.get(i))), S = list.length;
  for (let it = 0; it < 14; it++) { const o = cur.slice(), l = it % 2 ? -.52 : .5; for (let k = 0; k < S; k++) { const a = nbk[k], m = a.length; if (!m) continue; for (let q = 0; q < 3; q++) { let s = 0; for (const j of a) s += o[j * 3 + q]; cur[k * 3 + q] += (s / m - o[k * 3 + q]) * l } } }
  // 엉덩이 골은 천이 파고들지 않고 덮게 한다
  const { J } = B.region, hip = J['l-upper-leg'][1], over = B._wear.over ??= list.map(i => { const x = Math.abs(B.base[i * 3]), y = B.base[i * 3 + 1], z = B.base[i * 3 + 2]; return smooth(.6, .1, x) * smooth(.2, -.3, z) * smooth(hip - 1.1, hip - .7, y) * smooth(hip + 1.5, hip + .9, y) });
  for (let it = 0; it < 24; it++) { const o = cur.slice(); for (let k = 0; k < S; k++) { const a = nbk[k], w = over[k]; if (w && a.length) for (let q = 0; q < 3; q++) { let s = 0; for (const j of a) s += o[j * 3 + q]; cur[k * 3 + q] += (s / a.length - o[k * 3 + q]) * .6 * w } } }
  const push = () => { for (let k = 0; k < S; k++) { const b = near[k]; if (b < 0) continue; const N = [0, 1, 2].map(q => n[b * 3 + q]), h = [0, 1, 2].reduce((s, q) => s + (cur[k * 3 + q] - P[b * 3 + q]) * N[q], 0), e = f(list[k]), lo = .05, hi = .05 + .12 * smooth(.05, .9, e) + .9 * over[k], t = clamp(h, lo, hi) - h; for (let q = 0; q < 3; q++) cur[k * 3 + q] += N[q] * t } };
  push(); for (let it = 0; it < 4; it++) { const o = cur.slice(); for (let k = 0; k < S; k++) { const a = nbk[k]; if (a.length) for (let q = 0; q < 3; q++) { let s = 0; for (const j of a) s += o[j * 3 + q]; cur[k * 3 + q] += (s / a.length - o[k * 3 + q]) * .4 } } } push();
  list.forEach((i, k) => { for (let q = 0; q < 3; q++) P[i * 3 + q] = cur[k * 3 + q] });
  return list;
}

/* 옷 메시를 한 번 더 촘촘하게 나눈다(어깨·엉덩이가 각져 보이지 않게). 새 점은 이웃 점의 가중 평균(Loop 방식)이라 비율을 한 번만 구해 두면 자리·색·좌표에 똑같이 쓸 수 있다 */
export function finer(B) {
  if (B._fine) return B._fine;
  const { list } = links(B), { idx, parts } = B, T = idx.subarray(parts.tights[0], parts.tights[0] + parts.tights[1]), S = list.length, at = new Map(list.map((i, k) => [i, k])), E = new Map(), tri = [], nb = Array.from({ length: S }, () => new Set()), rim = Array.from({ length: S }, () => []);
  const mid = (a, b, c) => { const k = a < b ? a * S + b : b * S + a; let e = E.get(k); if (!e) E.set(k, e = { i: S + E.size, a, b, o: [] }); e.o.push(c); nb[a].add(b); nb[b].add(a); return e.i };
  for (let k = 0; k < T.length; k += 3) { const [a, b, c] = [T[k], T[k + 1], T[k + 2]].map(i => at.get(i)), x = mid(a, b, c), y = mid(b, c, a), z = mid(c, a, b); tri.push(a, x, z, x, b, y, z, y, c, x, y, z) }
  for (const { a, b, o } of E.values()) if (o.length < 2) { rim[a].push(b); rim[b].push(a) }
  const W = []; for (let v = 0; v < S; v++) { const n = nb[v].size, r = rim[v]; if (r.length === 2) W.push([[v, .75], [r[0], .125], [r[1], .125]]); else if (r.length || !n) W.push([[v, 1]]); else { const q = n === 3 ? 3 / 16 : 3 / (8 * n); W.push([[v, 1 - n * q], ...[...nb[v]].map(j => [j, q])]) } }
  for (const { a, b, o } of E.values()) W.push(o.length === 2 ? [[a, .375], [b, .375], [o[0], .125], [o[1], .125]] : [[a, .5], [b, .5]]);
  const at0 = new Uint32Array(W.length + 1), ids = [], w = []; W.forEach((r, i) => { for (const [j, q] of r) { ids.push(list[j]); w.push(q) } at0[i + 1] = ids.length });
  return B._fine = { n: W.length, idx: Uint16Array.from(tri), at: at0, ids: Uint32Array.from(ids), w: Float32Array.from(w) };
}
// 정점마다 k 개씩 든 배열을 촘촘한 옷 메시로 옮긴다
export function refine(F, a, k) { const o = new Float32Array(F.n * k); for (let i = 0; i < F.n; i++) for (let e = F.at[i]; e < F.at[i + 1]; e++) for (let q = 0; q < k; q++) o[i * k + q] += a[F.ids[e] * k + q] * F.w[e]; return o }

/* 옷 경계를 재는 좌표: 팔을 내리기 전 자세의 정점(A)을 기본 몸의 뼈대 자리로 곧게 옮긴다. 관절 사이를 직선으로 옮겨서 밑단과 소매가 반듯하게 잘린다.
   jc: 그 자세의 관절 자리, ids: 옮길 정점(없으면 전부), o: 결과를 담을 배열 */
export function flatten(B, A, jc, o = new Float32Array(B.N * 3), ids = null) {
  const { N, region: { J, skin: S } } = B, c = {}; for (const k of ['l-ankle', 'l-knee', 'l-upper-leg', 'neck', 'l-shoulder', 'r-shoulder', 'l-elbow', 'r-elbow']) c[k] = jc(k);
  const ys = ['l-ankle', 'l-knee', 'l-upper-leg', 'neck'].map(k => [c[k][1], J[k][1]]), my = y => { if (y <= ys[0][0]) return ys[0][1] + y - ys[0][0]; for (let i = 1; i < 4; i++) if (y <= ys[i][0]) return ys[i - 1][1] + (y - ys[i - 1][0]) * (ys[i][1] - ys[i - 1][1]) / (ys[i][0] - ys[i - 1][0]); return ys[3][1] + y - ys[3][0] };
  const kx = J['l-shoulder'][0] / Math.max(.3, c['l-shoulder'][0]);
  const arm = ['l', 'r'].map(s => { const a = c[s + '-shoulder'], b = c[s + '-elbow'], A = J[s + '-shoulder'], E = J[s + '-elbow'], u = [b[0] - a[0], b[1] - a[1]], v = [E[0] - A[0], E[1] - A[1]], k = Math.hypot(...v) / (Math.hypot(...u) || 1), t = Math.atan2(v[1], v[0]) - Math.atan2(u[1], u[0]); return { a, A, k, C: Math.cos(t) * k, D: Math.sin(t) * k } });
  for (let q = 0, m = ids ? ids.length : N; q < m; q++) {
    const i = ids ? ids[q] : q, x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2]; let X = x * kx, Y = my(y), Z = (z - c.neck[2]) * kx + J.neck[2];
    const w = smooth(.2, .7, S[i * 6 + 1] + S[i * 6 + 2]); if (w) { const { a, A: T, k, C, D } = arm[x >= 0 ? 0 : 1], dx = x - a[0], dy = y - a[1]; X += (T[0] + dx * C - dy * D - X) * w; Y += (T[1] + dx * D + dy * C - Y) * w; Z += (T[2] + (z - a[2]) * k - Z) * w }
    o[i * 3] = X; o[i * 3 + 1] = Y; o[i * 3 + 2] = Z;
  }
  return o;
}

/* 옷 경계까지의 거리(+면 옷 안쪽). 화면을 그리는 코드(stage.js 의 coverF)와 같은 식이다 */
export function edge(J, minor) {
  const nk = J.neck, sh = J['l-shoulder'], e = J[minor ? 'l-hand' : 'l-elbow'], hip = J['l-upper-leg'][1], knee = J['l-knee'][1], d = [e[0] - sh[0], e[1] - sh[1]], dd = d[0] ** 2 + d[1] ** 2, low = minor ? J['l-ankle'][1] + .55 : hip - (hip - knee) * .5;
  return (x, y, z, arm) => { const ax = Math.abs(x), a = ax + .001, b = Math.max(nk[1] - .06 - y, 0), rx = .8, ry = .2 + ((minor ? .55 : .72) - .2) * smooth(-.15, .65, z - nk[2]), l = Math.hypot(a / rx, b / ry); let f = Math.min((l - 1) * l / Math.hypot(a / rx / rx, b / ry / ry), y - low); if (arm > (minor ? .5 : .3)) { const t = ((ax - sh[0]) * d[0] + (y - sh[1]) * d[1]) / dd; f = Math.min(f, minor ? (.9 - t) * 4 : (.42 - t) * 2.6) } return f };
}
