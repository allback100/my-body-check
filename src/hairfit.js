// 사진 속 머리카락의 윤곽·앞머리 끝선을 읽어 3D 머리카락 껍데기를 만든다. three.js 와 무관한 순수 계산.
import { clamp, smooth } from './mesh.js';
import { lens } from './head.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t;
// 귀 정점(기본 몸 좌표). 머리 옆면보다 튀어나온 곳은 2, 귓구멍 둘레까지 넓게는 1
export const isEar = (b, i) => { const x = Math.abs(b[i * 3]), y = b[i * 3 + 1], z = b[i * 3 + 2]; return y < 6.8 || y > 7.46 || z < .1 || z > .76 || x < .45 ? 0 : x > .58 + (y - 6.85) * .275 ? 2 : 1 };
const fillGap = (a, def) => { const n = a.length, o = a.slice(); for (let i = 0; i < n; i++) if (o[i] == null) { let l = i - 1, r = i + 1; while (l >= 0 && a[l] == null) l--; while (r < n && a[r] == null) r++; o[i] = l >= 0 && r < n ? mix(a[l], a[r], (i - l) / (r - l)) : l >= 0 ? a[l] : r < n ? a[r] : def } return o };
const soft = (a, k = 1) => { let s = a; for (; k--;) s = s.map((v, i) => (s[Math.max(0, i - 1)] + 2 * v + s[Math.min(s.length - 1, i + 1)]) / 4); return s };
const lerpAt = (a, u) => { u = clamp(u, 0, a.length - 1); const i = u | 0, j = Math.min(a.length - 1, i + 1); return mix(a[i], a[j], u - i) };
// 매끈한 무작위 결(0~1)
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) };
const noise = (x, y, wrap = 0) => { const X = Math.floor(x), Y = Math.floor(y), u = smooth(0, 1, x - X), v = smooth(0, 1, y - Y), w = k => wrap ? (k % wrap + wrap) % wrap : k; return mix(mix(hash(w(X), Y), hash(w(X + 1), Y), u), mix(hash(w(X), Y + 1), hash(w(X + 1), Y + 1), u), v) };

/* 머리 겉면까지의 거리표: 방향(φ 둘레, θ 위아래)마다 삼각형과 만나는 가장 먼 점 */
function radii(P, tri, c, Yt, Zt, NA, NT) {
  const R = new Float32Array(NA * NT), th = t => (t / (NT - 1) - .5) * Math.PI, dir = (a, t) => { const f = a / NA * TAU, e = th(t), q = Math.cos(e), s = Math.sin(e), x = Math.sin(f) * q, z = Math.cos(f) * q; return [x, Yt[1] * s + Zt[1] * z, Yt[2] * s + Zt[2] * z] };
  const D = []; for (let a = 0; a < NA; a++) for (let t = 0; t < NT; t++) D.push(dir(a, t));
  const ang = i => { const x = P[i * 3] - c[0], y = P[i * 3 + 1] - c[1], z = P[i * 3 + 2] - c[2], r = Math.hypot(x, y, z) || 1, s = (y * Yt[1] + z * Yt[2]) / r, q = (y * Zt[1] + z * Zt[2]) / r; return [Math.atan2(x / r, q) / TAU * NA, (Math.asin(clamp(s, -1, 1)) / Math.PI + .5) * (NT - 1)] };
  for (let k = 0; k < tri.length; k += 3) {
    const [i, j, l] = [tri[k], tri[k + 1], tri[k + 2]], A = [ang(i), ang(j), ang(l)]; let a0 = Math.min(A[0][0], A[1][0], A[2][0]), a1 = Math.max(A[0][0], A[1][0], A[2][0]), t0 = Math.min(A[0][1], A[1][1], A[2][1]), t1 = Math.max(A[0][1], A[1][1], A[2][1]);
    if (a1 - a0 > NA / 2) { const b = A.map(q => q[0] < 0 ? q[0] + NA : q[0]); a0 = Math.min(...b); a1 = Math.max(...b) } if (t1 > NT - 3) { a0 = 0; a1 = NA - 1; t1 = NT - 1 }
    const p = [P[i * 3] - c[0], P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2]], e = [P[j * 3] - P[i * 3], P[j * 3 + 1] - P[i * 3 + 1], P[j * 3 + 2] - P[i * 3 + 2]], f = [P[l * 3] - P[i * 3], P[l * 3 + 1] - P[i * 3 + 1], P[l * 3 + 2] - P[i * 3 + 2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], pn = p[0] * n[0] + p[1] * n[1] + p[2] * n[2], nn = n[0] ** 2 + n[1] ** 2 + n[2] ** 2;
    for (let a = Math.ceil(a0 - .01); a <= a1 + .01; a++) for (let t = Math.max(0, Math.ceil(t0 - .01)); t <= Math.min(NT - 1, t1 + .01); t++) {
      const o = ((a % NA + NA) % NA) * NT + t, d = D[o], dn = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (Math.abs(dn) < 1e-9) continue; const r = pn / dn; if (r < R[o] || r <= 0) continue;
      const h = [d[0] * r - p[0], d[1] * r - p[1], d[2] * r - p[2]], u = ((h[1] * f[2] - h[2] * f[1]) * n[0] + (h[2] * f[0] - h[0] * f[2]) * n[1] + (h[0] * f[1] - h[1] * f[0]) * n[2]) / nn, v = ((e[1] * h[2] - e[2] * h[1]) * n[0] + (e[2] * h[0] - e[0] * h[2]) * n[1] + (e[0] * h[1] - e[1] * h[0]) * n[2]) / nn; if (u > -.02 && v > -.02 && u + v < 1.02) R[o] = r;
    }
  }
  // 빈 칸(귀를 뺀 자리 등)은 이웃 값으로 메운다
  for (let it = 0; it < 40; it++) { let e = 0; const S = R.slice(); for (let a = 0; a < NA; a++) for (let t = 0; t < NT; t++) { const o = a * NT + t; if (R[o]) continue; let s = 0, w = 0; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = t + y; if (q < 0 || q >= NT) continue; const v = R[((a + x + NA) % NA) * NT + q]; if (v) { s += v; w++ } } if (w) S[o] = s / w; else e++ } R.set(S); if (!e) break }
  for (let it = 0; it < 3; it++) { const S = R.slice(); for (let a = 0; a < NA; a++) for (let t = 0; t < NT; t++) { const o = a * NT + t, g = (x, y) => S[((a + x + NA) % NA) * NT + clamp(t + y, 0, NT - 1)]; R[o] = (g(0, 0) * 2 + g(1, 0) + g(-1, 0) + g(0, 1) + g(0, -1)) / 6 } }
  return (f, e) => { const a = ((f / TAU + 1) % 1) * NA, t = clamp((e / Math.PI + .5) * (NT - 1), 0, NT - 1), a0 = a | 0, t0 = Math.min(NT - 2, t | 0), u = a - a0, v = t - t0, g = (x, y) => R[(x % NA) * NT + y]; return mix(mix(g(a0, t0), g(a0 + 1, t0), u), mix(g(a0, t0 + 1), g(a0 + 1, t0 + 1), u), v) };
}

/* 사진에서 머리카락 바깥 윤곽을 잰다: 가운데 c 에서 바깥으로 가며 머리카락이 이어지는 데까지. [거리, 사진 끝에서 잘렸는지] */
function reader(map, proj, zs, H) {
  const { n, raw, out } = map, tap = (m, u, v) => { u = u * n - .5; v = v * n - .5; if (u < 0 || v < 0 || u > n - 1 || v > n - 1) return null; const x = u | 0, y = v | 0, x1 = Math.min(n - 1, x + 1), y1 = Math.min(n - 1, y + 1), a = u - x, b = v - y; return mix(mix(m[y * n + x], m[y * n + x1], a), mix(m[y1 * n + x], m[y1 * n + x1], a), b) };
  const gone = (u, v) => u < out[0] + .012 || v < out[1] + .012 || u > 1 - out[2] - .012 || v > 1 - out[3] - .012; // 사진 밖
  // 흐릿한 끝(.45~.75)은 확실한 머리카락에서 이어질 때만 친다. 흐릿한 띠가 넓으면 뒤쪽 배경의 어두운 물건이 섞인 것이라, 확실한 머리카락에서 조금만 더 나간 데를 끝으로 본다
  const line = (x0, y0, dx, dy, r0, r1) => { let last = null, sure = null, lost = false, on = true; for (let r = r0; r < r1; r += .02 * H) { const [u, v] = proj(x0 + dx * r, y0 + dy * r, zs); if (gone(u, v)) { lost = last != null && r - last < .12 * H; break } const a = tap(raw, u, v); if (a > .75) { on = true; sure = r } else if (a <= .45) on = false; if (on) last = r; else if (last != null && r - last > .14 * H && r > r0 + .2 * H) break } return [last == null || sure == null ? last : Math.min(last, sure + .03 * H), lost] };
  return { tap, line };
}
const NB = 73; // 정면에서 본 둘레를 5도씩 나눈 칸(가운데 36이 꼭대기)
// see: 카메라로 본 자리(lens). 주지 않으면 앞에서 똑바로 본 자리
const rim = (P, ids, cy, wide, see = (x, y) => [x, y]) => { const rs = new Array(NB).fill(null); for (const i of ids) { const p = see(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), x = p[0], y = p[1] - cy, k = Math.round(Math.atan2(x, y) / Math.PI * 36 + 36), r = Math.hypot(x, y); if (rs[k] == null || r > rs[k]) rs[k] = r } return soft(fillGap(rs, wide), 2) };
const skullBox = (P, ids, H, eyeY) => { let zb = 1e9, zf = -1e9, wide = 0; for (const i of ids) { const y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y > eyeY + .1 * H) { zb = Math.min(zb, z); if (y > eyeY + .4 * H) zf = Math.max(zf, z); wide = Math.max(wide, Math.abs(P[i * 3])) } } return [zb, zf, wide] };

/* 사진은 앞모습뿐이라 뒤통수가 얼마나 나왔는지 알 수 없다. 기본 몸의 머리통은 앞뒤로 길어서(높이의 .95배) 짧은 머리를 얹으면 도토리처럼 보인다.
   한국 성인 평균(머리 앞뒤 길이 19.2cm ÷ 머리 높이 22.8cm)에 맞춰 귀 뒤쪽만 앞으로 당긴다. 목으로 내려가며 서서히 원래 자리로 돌아간다 */
const DEEP = .845;
export function fitDepth(P, tri, ear, { crown, eyeY, mouth, chin }) {
  const H = crown - eyeY, V = [...new Set(tri)], lobe = V.filter(i => ear(i) > 1), [zb, zf] = skullBox(P, V.filter(i => ear(i) < 2), H, eyeY), ze = lobe.length ? lobe.reduce((s, i) => s + P[i * 3 + 2] / lobe.length, 0) : (zb + zf) / 2;
  const k = clamp((DEEP * (crown - chin) - (zf - ze)) / (ze - zb), .7, 1); if (k === 1) return 1;
  for (const i of V) { const d = ze - P[i * 3 + 2]; if (d > 0) P[i * 3 + 2] += d * (1 - k) * smooth(0, .3 * H, d) * smooth(chin, mouth[1] + .1 * H, P[i * 3 + 1]) }
  return k;
}

/* 가까이서 찍은 사진은 얼굴보다 머리통이 작게 나온다. 사진 윤곽보다 큰 머리통(정수리·옆·귀)을 사진만큼 줄인다. P 를 바로 고치고 새 정수리 높이를 돌려준다.
   top: 이마 맨 위 점의 높이(여기까지는 얼굴 점으로 이미 맞췄다) */
export function fitSkull(P, tri, ear, { crown, eyeY, mouth, top, chin, eye, proj, map }) {
  if (chin != null) fitDepth(P, tri, ear, { crown, eyeY, mouth, chin });
  const H = crown - eyeY, V = [...new Set(tri)], head = V.filter(i => ear(i) < 2), [zb, zf, wide] = skullBox(P, head, H, eyeY), cy = eyeY + .14 * H, zs = (zb + zf) / 2 + .05 * H, RS = rim(P, head, cy, wide, lens(eye, zs)), { line } = reader(map, proj, zs, H);
  const K = RS.map((R, k) => { const a = (k - 36) / 36 * Math.PI; if (Math.abs(a) > 95 * DEG) return null; const [r, lost] = line(0, cy, Math.sin(a), Math.cos(a), R * .5, 3 * H); return r == null || lost ? null : clamp((r - .1 * H) / R, .8, 1) });
  // 귀: 사진에서 보이는 높이에 맞춰 줄이고 옮긴다. 귓불 끝은 볼에 붙어 있어 사진에서 덜 보이므로 그만큼 아래로 늘려 본다. 머리카락에 덮인 윗부분은 머리카락이 내려와 채운다
  const seen = (map.ears || []).flatMap((e, k) => e ? [e.map(q => { let x = (k ? 1 : -1) * wide, y = eyeY; for (let it = 0; it < 4; it++) { const p = proj(x, y, zs), a = proj(x + .01, y, zs), b = proj(x, y + .01, zs), j = [a[0] - p[0], b[0] - p[0], a[1] - p[1], b[1] - p[1]], d = j[0] * j[3] - j[1] * j[2] || 1e-9, u = q[0] - p[0], v = q[1] - p[1]; x += (u * j[3] - v * j[1]) / d * .01; y += (v * j[0] - u * j[2]) / d * .01 } return y })] : []);
  if (seen.length) { const lobe = V.filter(i => ear(i) > 1), a = Math.max(...lobe.map(i => P[i * 3 + 1])), b = Math.min(...lobe.map(i => P[i * 3 + 1])), m = [0, 1].map(k => seen.reduce((s, e) => s + (e[k] - (k ? .12 * (e[0] - e[1]) : 0)) / seen.length, 0)), k = clamp((m[0] - m[1]) / (a - b), .66, 1.1), go = clamp((m[0] + m[1]) / 2 - (a + b) / 2, -.12 * H, .12 * H); for (const i of V) if (ear(i)) P[i * 3 + 1] += ((P[i * 3 + 1] - (a + b) / 2) * (k - 1) + go) * (ear(i) > 1 ? 1 : .5) }
  // 귓불: 아래가 칼로 자른 듯 평평하지 않게 끝으로 갈수록 오므려 둥글린다
  for (const s of [-1, 1]) { const e = V.filter(i => ear(i) > 1 && P[i * 3] * s > 0), y0 = Math.min(...e.map(i => P[i * 3 + 1])), tall = Math.max(...e.map(i => P[i * 3 + 1])) - y0, q = e.filter(i => P[i * 3 + 1] < y0 + .3 * tall); if (q.length < 3) continue; const xs = q.map(i => P[i * 3] * s), zs2 = q.map(i => P[i * 3 + 2]), x0 = Math.min(...xs), zc = (Math.min(...zs2) + Math.max(...zs2)) / 2;
    for (const i of q) { const t = (P[i * 3 + 1] - y0) / (.3 * tall), k = Math.sqrt(Math.max(0, 1 - (1 - t) ** 2)); P[i * 3] = s * (x0 + (P[i * 3] * s - x0) * mix(.45, 1, k)); P[i * 3 + 2] = zc + (P[i * 3 + 2] - zc) * mix(.55, 1, k) } }
  if (!K.some(v => v != null)) return crown; const S = soft(fillGap(K, 1), 5); let y1 = -1e9;
  for (const i of V) { const x = P[i * 3], y = P[i * 3 + 1] - cy, z = P[i * 3 + 2], a = Math.atan2(x, y), k = lerpAt(S, a / Math.PI * 36 + 36), Y = P[i * 3 + 1];
    const w = Math.max(smooth(top - .05 * H, crown - .12 * H, Y), 1 - smooth(zs - .05 * H, zs + .45 * H, z)) * smooth(mouth[1] - .3 * H, mouth[1] + .35 * H, Y), f = 1 + (k - 1) * w; P[i * 3] = x * f; P[i * 3 + 1] = cy + y * (y > 0 ? f : 1); y1 = Math.max(y1, P[i * 3 + 1]) }
  return y1;
}

/* P: 얼굴 모양까지 맞춘 몸 정점, tri: 머리 삼각형(정점 번호), ear(i): 귀 정점인지, proj: 사진 좌표, map: {n(한 변), ha, raw, out}
   돌려주는 값: pos·idx, uv(결 좌표 u, 길이 v, 끝선 안쪽 정도 e), hc(사진 u,v, 사진 색을 쓰는 정도, 사진 윤곽으로 자르는 정도) */
export function photoHair(P, tri, ear, { crown, eyeY, mouth, eye, proj, map }) {
  const H = crown - eyeY, V = [...new Set(tri)], head = V.filter(i => ear(i) < 2), [zb, zf, wide] = skullBox(P, head, H, eyeY);
  const c = [0, eyeY + .14 * H, (zb + zf) / 2], zs = c[2] + .05 * H, tilt = 24 * DEG, Yt = [0, Math.cos(tilt), -Math.sin(tilt)], Zt = [0, Math.sin(tilt), Math.cos(tilt)];
  const noEar = []; for (let k = 0; k < tri.length; k += 3) if (ear(tri[k]) < 2 && ear(tri[k + 1]) < 2 && ear(tri[k + 2]) < 2) noEar.push(tri[k], tri[k + 1], tri[k + 2]);
  const { ha, raw } = map, { tap, line } = reader(map, proj, zs, H);
  /* 1) 정면 윤곽: 가운데에서 바깥으로 가며 머리카락이 어디까지 있는지 */
  const DY = .05 * H, NY = 90, see = lens(eye, zs), sides = f => { const a = new Array(NY).fill(null); for (const i of head) { const [x, y] = f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), j = Math.round((c[1] - y) / DY); if (j >= 0 && j < NY && y > mouth[1] - .3 * H) a[j] = Math.max(a[j] || 0, Math.abs(x)) } return soft(fillGap(a, wide), 2) };
  const RS = rim(P, head, c[1], wide, see), HS = sides(see); // 화면에 보이는 머리통의 둘레와 높이별 폭
  const R0 = rim(P, head, c[1], wide), HX = sides((x, y) => [x, y]), half = y => y >= c[1] ? Math.min(wide, lerpAt(R0, 36 + Math.acos(clamp((y - c[1]) / (H * .95), -1, 1)) / Math.PI * 36)) : lerpAt(HX, (c[1] - y) / DY); // 실제 머리통
  const top = [], least = new Array(NB).fill(0); let cut = 0; for (let k = 0; k < NB; k++) { const a = (k - 36) / 36 * Math.PI; if (Math.abs(a) > 100 * DEG) { top.push(null); continue } const [r, lost] = line(c[0], c[1], Math.sin(a), Math.cos(a), RS[k] * .55, 3.2 * H); if (lost) { cut++; if (r != null) least[k] = clamp(r - RS[k], 0, .6 * H) } top.push(r == null || lost ? null : clamp(r - RS[k], 0, 1.3 * H)) }
  const have = top.filter(v => v != null), typical = have.length ? have.slice().sort((a, b) => a - b)[have.length >> 1] : .16 * H;
  /* 정수리가 사진 위쪽에서 잘렸으면 그 높이는 알 수 없지만, 사진 끝까지 보이는 만큼은 확실히 있다. 머리는 둥글게 솟으므로 잘린 폭이 넓을수록 가운데를 조금 더 높인다.
     양옆 두께로만 이으면 윗머리가 자른 듯 납작해진다 */
  for (let a = 0; a < NB; a++) if (least[a]) { let b = a; while (b + 1 < NB && (least[b + 1] || (top[b + 1] == null && least[b + 2]))) b++; const e = [top[a - 1], top[b + 1]].map(v => v ?? typical); for (let k = a; k <= b; k++) { const t = (k - a + 1) / (b - a + 2); top[k] = Math.max(mix(e[0], e[1], t), least[k]) + Math.sin(Math.PI * t) * Math.min(.07, .008 * (b - a + 1)) * H } a = b }
  const T0 = soft(fillGap(top, Math.max(.14 * H, typical)), 3).map((v, k) => v + RS[k]), T1 = soft(T0, 3), T2 = soft(T0, 30), T = T1.map((v, k) => Math.max(.05 * H, mix(v, T2[k], .85 * (1 - smooth(9, 17, Math.abs(k - 36)))) - RS[k])); // 정수리 쪽 둘레는 더 매끈하게(작은 들쭉날쭉이 뾰족한 꼭대기로 보인다)
  const side = s => { const w = []; let end = null, miss = 0; for (let j = 0; j < NY; j++) { const y = c[1] - j * DY, [r, lost] = line(0, y, s, 0, j < 24 ? HS[j] * .86 : .35 * H, 2.6 * H); if (r == null || r < HS[Math.min(j, NY - 1)] * .985) { w.push(null); miss += DY; if (miss > .16 * H) break } else { const o = w.findLast(v => v != null) ?? HS[0] + lerpAt(T, 36 + s * 18) + .06 * H; w.push(lost ? null : Math.min(r, o + DY * .9)); end = y; miss = 0 } }
    if (end == null) { let k = 20; while (k > 2 && top[36 + s * k] == null) k--; end = c[1] + Math.cos(k * 5 * DEG) * RS[36 + s * k] } return { W: w.some(v => v != null) ? soft(fillGap(w, null), 3) : null, end } };
  const SD = { '-1': side(-1), 1: side(1) };
  // 긴 머리는 목 중간까지만 그린다(어깨 위에 얹히면 어색하다)
  const low = mouth[1] - .75 * H, long = Math.min(SD[1].end, SD[-1].end) < mouth[1] - .25 * H; for (const s of [-1, 1]) SD[s].end = Math.max(low, SD[s].end);
  /* 귀: 사진에서 귀가 보이면 머리카락이 귀를 돌아 나가고, 덮여 있으면 귀까지 덮는다 */
  const E = {}; for (const s of [-1, 1]) { let y1 = -1e9, y0 = 1e9, z0 = 1e9, z1 = -1e9; for (const i of V) if (ear(i) && P[i * 3] * s > 0) { if (ear(i) > 1) { y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]) } } const tall = y1 - y0; let hit = 0, all = 0; for (let k = .25; k < .8; k += .1) for (const q of [.02, .08, .14]) { const y = y1 - tall * k, [u, v] = proj(s * (half(y) + q * H), y, (z0 + z1) / 2), a = tap(raw, u, v); if (a != null) { all++; if (a > .5) hit++ } } E[s] = { y0, y1, z0, z1, covered: long || hit > all * .5, tall };
    // 구레나룻: 얼굴 옆선을 따라 내려가며 머리카락이 끝나는 높이
    let b = null; for (let y = c[1] + .3 * H; y > mouth[1]; y -= .03 * H) { let a = 0; for (const q of [.9, .94, .98]) { const [u, v] = proj(s * half(y) * q, y, zs + (zf - zs) * Math.sqrt(1 - q * q)); a = Math.max(a, tap(ha, u, v) ?? 0) } if (a > .5) b = y; else if (b != null && b - y > .1 * H) break } E[s].edge = b ?? SD[s].end; E[s].burn = clamp(Math.min(E[s].edge, y1 - .4 * tall), y0 + .3 * tall, 9e9) }
  // 귀가 보이는 짧은 머리(1)는 뒷목을 층내어 자른 것으로, 귀를 덮은 단발과 긴 머리(0)는 끝을 맞춰 자른 것으로 본다
  const crop = long ? 0 : [1, -1].filter(s => !E[s].covered).length / 2;
  // 뒷목 끝선: 짧은 머리는 귓불보다 2~3cm 아래(입술 높이)에서 끝나고, 양쪽 모서리는 귀 뒤로 둥글게 올라간다
  const back = long ? Math.min(SD[1].end, SD[-1].end) : mouth[1] - mix(.12, .32, crop) * H, nape = x => back + H * crop * (.2 * smooth(.42, .85, Math.abs(x) / wide) + .018 * Math.sin(x / wide * 8 + 1) + .014 * Math.sin(x / wide * 19));
  const floor = (x, z) => { const s = x < 0 ? -1 : 1, e = E[s], b = smooth(-.02 * H, .15 * H, e.z0 - z); if (e.covered) return mix(SD[s].end, back, smooth(0, .34 * H, e.z0 - z)); const k = (z - e.z1) / (.36 * H); return mix(mix(e.y1 - .06 * H, mix(e.burn, Math.max(e.edge, e.burn + .26 * H), smooth(.5, 1.05, k) + .06 * clamp(k)), smooth(e.z1 - .12 * H, e.z1 + .05 * H, z)), nape(x), b) }; // 구레나룻은 귀 앞 2.5cm 폭으로 거의 곧게 내려오고, 그 앞에서 관자놀이로 둥글게 올라간다
  const rad = radii(P, E[1].covered && E[-1].covered ? tri : noEar, c, Yt, Zt, 72, 37);
  const thick = (d, y) => { const f = s => { const t = lerpAt(T, 36 + s * Math.acos(clamp(d[1], -1, 1)) / Math.PI * 36), W = SD[s].W, k = smooth(.2 * H, -.3 * H, y - c[1]); if (!k) return t; const h = lerpAt(HS, Math.max(0, (c[1] - y) / DY)), w = W ? clamp(lerpAt(W, (c[1] - y) / DY) - mix(h, Math.max(.4 * H, h * .8), smooth(mouth[1] + .1 * H, mouth[1] - .6 * H, y)), .04 * H, 1.1 * H) : Math.min(t, .1 * H); return mix(t, w, k) }; return mix(f(-1), f(1), smooth(-.55, .55, d[0])) };
  /* 2) 앞쪽: 살이 보이는 창에서 얼마나 떨어졌는지. 머리선에서는 얇고 안쪽으로 갈수록 두툼하게 */
  const G = .05 * H, gx = Math.ceil(1.7 * H / G), gy0 = c[1] - 1.7 * H, gy = Math.ceil(3.3 * H / G), GW = gx * 2 + 1, dist = new Float32Array(GW * gy).fill(9);
  for (let j = 0; j < gy; j++) for (let i = 0; i < GW; i++) { const x = (i - gx) * G, y = gy0 + j * G, e = (x / (wide * .97)) ** 2 + ((y - c[1]) / (H * .92)) ** 2; if (e > 1) continue; const [u, v] = proj(x, y, zs + (zf - zs) * Math.sqrt(1 - e)), a = tap(ha, u, v); if (a != null && a < .5) dist[j * GW + i] = 0 }
  for (const [a, b, s] of [[0, gy, 1], [gy - 1, -1, -1]]) for (let j = a; j !== b; j += s) for (let q = 0; q < GW; q++) { const i = s > 0 ? q : GW - 1 - q, o = j * GW + i; let m = dist[o]; for (const [x, y, w] of [[-s, 0, 1], [0, -s, 1], [-s, -s, 1.41], [s, -s, 1.41]]) { const k = i + x, l = j + y; if (k >= 0 && k < GW && l >= 0 && l < gy) m = Math.min(m, dist[l * GW + k] + w * G) } dist[o] = m }
  const far = (x, y) => { const u = clamp(x / G + gx, 0, GW - 1.01), v = clamp((y - gy0) / G, 0, gy - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j; return mix(mix(dist[j * GW + i], dist[j * GW + i + 1], a), mix(dist[(j + 1) * GW + i], dist[(j + 1) * GW + i + 1], a), b) };
  // 사진 윤곽을 믿는 정도: 앞을 볼수록 1, 옆면에서는 0(옆은 끝선으로 자른다)
  // 얼굴 끝에 가늘게 붙어 보이는 구레나룻은 실제로는 귀 바로 앞에 있다. 사진대로 두면 눈 옆에 이빨처럼 그려지므로, 얼굴 쪽으로 넓게 들어온 머리카락만 사진을 따르고 가는 띠는 옆면 끝선을 따른다
  const reach = (s, y) => { let q = .98; for (; q > .5; q -= .03) { const [u, v] = proj(s * half(y) * q, y, zs + (zf - zs) * Math.sqrt(1 - q * q)); if ((tap(ha, u, v) ?? 0) < .5) break } return q };
  const slim = {}; for (const s of [-1, 1]) { const a = [], b = []; for (let j = 0; j < NY; j++) { const y = c[1] - j * DY, q = reach(s, y); a.push(E[s].covered ? 0 : smooth(.68, .8, Math.min(q, reach(s, y + DY), reach(s, y + 2 * DY)))); b.push(q) } slim[s] = [soft(a, 2), soft(b, 2)] } // 바로 위까지 넓은 앞머리였다면 그 끝선이므로 띠로 보지 않는다(띠로 보면 앞머리 아랫선이 톱니처럼 파인다)
  // 관자놀이에서 머리카락이 얼굴 쪽으로 넓게 이어지지 않으면 1(가는 띠이거나 그 바로 옆의 살): 그 자리는 사진이 아니라 옆머리 끝선을 따른다
  const strip = (x, y, z) => {
    const h = half(y), q = Math.abs(x) / h, s = Math.sign(x), hairy = (dx, dy) => { const [u, v] = proj(x + s * dx, y + dy, z); return (tap(ha, u, v) ?? 0) >= .5 }; if (E[x < 0 ? -1 : 1].covered || q < .5) return 0;
    // 그 자리(살이면 바로 옆 머리카락)와 조금 위의 폭 가운데 넓은 쪽을 쓴다. 넓은 앞머리의 끝선과 그 바로 아래 살은 사진을 따라야 끝선이 톱니처럼 파이지 않는다
    const run = (dx, dy) => { let k = 0; while (k < 12 && hairy(dx - k * .03 * h, dy)) k++; return k }, k = Math.max(...[0, .04, .08, .12].map((d, i) => Math.max(run(0, d * H), i ? hairy(0, 0) ? 0 : run(d * H, 0) : 0))); return k ? smooth(.5, .62, q) * smooth(.33, .2, k * .03) : 0;
  };
  const ahead = (x, y, z) => { const w = Math.min(smooth(zs + .05 * H, zs + .32 * H, z), 1 - smooth(.9, .985, Math.abs(x) / half(y))); if (!w) return 0; const [a, b] = slim[x < 0 ? -1 : 1], j = (c[1] - y) / DY; const d = (y - floor(x, z)) / H; return w * (1 - (d < .06 ? Math.max(lerpAt(a, j) * smooth(-.18, -.07, Math.abs(x) / half(y) - lerpAt(b, j)) * smooth(.06, -.02, d), strip(x, y, z) * smooth(.025, -.03, d)) : 0)) }, front = (x, y, z) => ahead(x, y, z) * smooth(mouth[1] - .5 * H, mouth[1], y);
  /* 3) 가닥 기둥: 정수리 뒤쪽 가마에서 사방으로 내려간다 */
  const M = 112, K = 40, S = (M + 1) * (K + 1), pos = new Float32Array(S * 3), uv = new Float32Array(S * 3), hc = new Float32Array(S * 4), idx = [], fall = (long ? 0 : -58) * DEG, cols = [];
  for (let j = 0; j < M; j++) {
    const f = j / M * TAU, sf = Math.sin(f), cf = Math.cos(f), pts = []; let last = 0, bare = 0, x = 0, y = 0, z = 0, d = null, down = false;
    for (let k = 0; k < 150; k++) {
      if (!down) { const e = Math.PI / 2 - k * 2.5 * DEG, q = Math.cos(e), s = Math.sin(e), dz = cf * q; d = [sf * q, Yt[1] * s + Zt[1] * dz, Yt[2] * s + Zt[2] * dz]; const r = rad(f, e); x = c[0] + d[0] * r; y = c[1] + d[1] * r; z = c[2] + d[2] * r; if (Math.asin(d[1]) < fall) { down = true; const h = Math.hypot(d[0], d[2]) || 1; d = [d[0] / h, 0, d[2] / h] } } else { y -= .05 * H; if (long && z > zs) z -= .028 * H }
      const t = thick(d, y), w = front(x, y, z), [u, v] = proj(x + d[0] * t * .3, y + d[1] * t * .3, z + d[2] * t * .3), a = tap(ha, u, v) ?? 1, e = (y - floor(x, z)) / H; pts.push([x, y, z, ...d, t, w, e]);
      if (w > .5 ? a > .3 : e > -.03) { last = k; bare = 0 } else if (last) { bare += down ? .05 * H : .045 * Math.hypot(x - c[0], y - c[1], z - c[2]); if (bare > .3 * H) break } if (y < mouth[1] - 2.6 * H) break;
    }
    cols.push(pts.slice(0, Math.max(3, last + 3)));
  }
  cols.push(cols[0]);
  for (let j = 0; j <= M; j++) {
    const p = cols[j], L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2])); const all = L[L.length - 1]; let q = 0;
    for (let i = 0; i <= K; i++) {
      const s = i / K * all; while (q < L.length - 2 && L[q + 1] < s) q++; const w = clamp((s - L[q]) / (L[q + 1] - L[q] || 1)), a = p[q], b = p[q + 1], o = j * (K + 1) + i, g = k => mix(a[k], b[k], w), x = g(0), y = g(1), z = g(2), dx = g(3), dy = g(4), dz = g(5), fr = g(7), e = g(8), u = j / M;
      const q1 = E[x < 0 ? -1 : 1], over = q1.covered ? 0 : smooth(q1.z0 - .08 * H, q1.z0 + .06 * H, z) * smooth(q1.z1 - .02 * H, q1.z1 - .16 * H, z);
      const e1 = (long || e <= 0 ? e : e * mix(1, mix(.75, .42, crop), smooth(-.05 * H, .2 * H, q1.z0 - z))) + .12 * over; // 짧은 머리의 뒷목은 층을 내어 자른 것처럼 넓게 옅어진다. 귀 바로 위(over)는 귀 뒤로 숨는 자리라 끝까지 빽빽해야 머리와 귀 사이로 뒤가 비치지 않는다
      const lobe = q1.covered ? 0 : smooth(q1.z0 - .02 * H, q1.z0 + .1 * H, z) * smooth(q1.z1 + .3 * H, q1.z1 + .08 * H, z), ex = mix(e, Math.min(e, (y - q1.y1) / H + .03), lobe); // 구레나룻은 귀 위 머리와 같은 두께로 얇아진다. 끝선(귀 중간)만 보고 두께를 정하면 앞에서 볼 때 귀 앞에 다발이 떠서 매달린다
      const rel = mix(1, .16 + .84 * smooth(0, .42 * H, far(x + dx * .05, y)), smooth(.1, .7, fr)), end = mix(long ? 1 : mix(mix(1, smooth(-.02, .42, ex), mix(.9, .98, lobe)), .05 + .95 * smooth(-.1, 1, e), smooth(.15, -.6, dz)), 1, smooth(.2, .7, fr)); // 짧은 머리는 뒤통수에서 뒷목으로 갈수록 서서히 얇아진다
      // 다발마다 두께를 조금씩 달리해 통짜 헬멧처럼 보이지 않게. 기둥이 촘촘한 가마 둘레는 뾰족해지므로 매끈하게 둔다
      const base = g(6) * rel * end, lump = (noise(u * 26, s / H * 2.2, 26) - .5) * .34 * smooth(.2, 1.1, s / H) + (noise(u * 60 + 9, s / H * 3.4, 60) - .5) * .2 * smooth(.8, 1.7, s / H), t = Math.max(mix(.008, .02, smooth(-.02, .12, ex)) * H, base + Math.min(base, .3 * H) * lump);
      pos.set([x + dx * t, y + dy * t, z + dz * t], o * 3); uv.set([u, s / H, e1], o * 3); hc.set([0, 0, smooth(zs - .1 * H, zs + .3 * H, z), fr], o * 4);
    }
  }
  // 다발과 두께를 더한 뒤 화면에 보이는 둘레를 다시 재서, 사진 둘레보다 크거나 작은 만큼 고친다. 짧은 머리의 끝단은 두피에 붙은 채로 둔다(같이 키우면 귀 위에서 떠서 틈으로 뒤가 비친다)
  const every = Array.from({ length: S }, (_, o) => o).filter(o => uv[o * 3 + 2] > 0), F = rim(pos, every, c[1], wide, see), fix = soft(F.map((r, k) => Math.abs(k - 36) > 20 ? 1 : clamp((RS[k] + T[k]) / r, .85, 1.1)), 3);
  for (let o = 0; o < S; o++) { const x = pos[o * 3], y = pos[o * 3 + 1] - c[1], k = 1 + (lerpAt(fix, Math.atan2(x, y) / Math.PI * 36 + 36) - 1) * (long ? 1 : smooth(0, .35, uv[o * 3 + 2])); pos[o * 3] = x * k; pos[o * 3 + 1] = c[1] + y * (y > 0 ? k : 1); hc.set(proj(pos[o * 3], pos[o * 3 + 1], pos[o * 3 + 2]), o * 4) }
  // 층을 내어 자른 머리처럼 다발이 겹치는 얕은 턱을 준다. 둘레를 사진에 맞춘 뒤에 더해야 매끈한 공처럼 보이지 않는다
  const LOCK = 26, tuft = (u, s) => { let t = 0; for (const [n, w, l] of [[LOCK, .62, .52], [LOCK * 1.7 | 0, .38, .36]]) { const a = u * n, i = Math.floor(a), f = a - i, side = Math.sin(Math.PI * f) ** .8, p = noise(i * 7.31 + n, .5, 9999) * 3, q = s / l + p, v = q - Math.floor(q); t += w * side * (Math.sin(Math.PI * v ** 1.5) - .5) * (.5 + noise(i * 3.17 + 5, Math.floor(q) * 1.7, 9999)) } return t };
  if (!long) for (let j = 0; j <= M; j++) for (let i = 0; i <= K; i++) { const o = j * (K + 1) + i, e = uv[o * 3 + 2], s = uv[o * 3 + 1], w = smooth(.12, .5, e) * smooth(.12, .5, s) * (1 - .55 * hc[o * 4 + 2]); if (!w) continue; const a = [pos[o * 3] - c[0], pos[o * 3 + 1] - c[1], pos[o * 3 + 2] - c[2]], l = Math.hypot(...a) || 1, d = tuft(j % M / M, s) * .05 * H * w * (1 - .6 * smooth(.8, .97, a[1] / l)); for (let q = 0; q < 3; q++) pos[o * 3 + q] += a[q] / l * d }
  // 가마(기둥이 모이는 곳)가 뾰족해지지 않게 둘레와 고르게 섞는다
  const at = (j, i) => (((j % M) + M) % M) * (K + 1) + i; for (let it = 0; it < 10; it++) { const o = pos.slice(); for (let k = 0; k < 3; k++) { let m = 0; for (let j = 0; j < M; j++) m += o[at(j, 1) * 3 + k] / M; for (let j = 0; j <= M; j++) { pos[(j * (K + 1)) * 3 + k] = m; for (let i = 1; i < 7; i++) pos[(j * (K + 1) + i) * 3 + k] = (o[at(j, i - 1) * 3 + k] + o[at(j, i + 1) * 3 + k] + o[at(j - 3, i) * 3 + k] + o[at(j + 3, i) * 3 + k] + 2 * o[at(j, i) * 3 + k]) / 6 } } }
  const vis = o => { const w = hc[o * 4 + 3], a = w > 0 ? tap(ha, hc[o * 4], hc[o * 4 + 1]) ?? 1 : 1; return w * a + (1 - w) * (uv[o * 3 + 2] > -.1 ? 1 : 0) > .012 };
  // 꼭짓점이 모두 머리카락 밖이어도 칸 안쪽에는 머리카락이 걸쳐 있을 수 있다. 한 칸 더 넓게 그린다(안 그러면 앞머리 아랫선이 세모로 파인다. 밖으로 나간 부분은 그릴 때 투명해진다)
  const lit = Uint8Array.from({ length: S }, (_, o) => vis(o) ? 1 : 0), wide1 = (j, i) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (i + b >= 0 && i + b <= K && lit[at(j + a, i + b)]) return true; return false }, show = Uint8Array.from({ length: S }, (_, o) => wide1(o / (K + 1) | 0, o % (K + 1)) ? 1 : 0);
  for (let j = 0; j < M; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, b = a + K + 1; for (const t of [[a, a + 1, b], [b, a + 1, b + 1]]) if (t.some(o => show[o])) idx.push(...t) }
  // 머리카락 속에 깊이 묻힌 두피인지(0~1). 틈으로 살색이 비치지 않게 머리색으로 칠할 때 쓴다
  // 머리카락이 귀를 덮은 긴 머리라도 귀 앞쪽 볼과 턱은 살이다(머리색으로 칠하면 수염처럼 보인다)
  const cheek = (x, y, z) => { const e = E[x < 0 ? -1 : 1]; return e.covered ? 1 - smooth(e.z1 - .08 * H, e.z1 + .06 * H, z) * smooth(eyeY + .12 * H, eyeY - .1 * H, y) : 1 };
  const under = (x, y, z) => { const w = ahead(x, y, z), [u, v] = w ? proj(x, y, z) : [0, 0]; return w * (w && y > mouth[1] ? smooth(.8, 1, tap(ha, u, v) ?? 1) * smooth(.05 * H, .16 * H, far(x, y)) : 0) + (1 - w) * smooth(.02, long ? .12 : mix(.12, mix(.2, .52, crop), smooth(-.05 * H, .2 * H, E[x < 0 ? -1 : 1].z0 - z)), (y - floor(x, z)) / H) * cheek(x, y, z) };
  return { pos, uv, hc, under, idx: new Uint32Array(idx), M, K, H, center: c, long, crop, cut, ear: E, ends: [SD[-1].end, SD[1].end], T };
}
