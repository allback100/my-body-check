// 3D 몸을 사람답게 보이게 하는 계산: 그늘(AO), 눈썹·입술·볼, 머리카락 모양. three.js 와 무관한 순수 계산.
import { clamp, smooth } from './mesh.js';

/* 그늘: 몸을 작은 칸으로 나누고, 정점마다 바깥으로 쏜 선이 다른 살에 막히는 정도를 센다.
   겨드랑이, 가랑이, 턱 밑, 머리카락 아래가 자연스럽게 어두워진다. */
const DIRS = (() => { const r = [], n = 12; for (let i = 0; i < n; i++) { const z = Math.sqrt((i + .5) / n), a = i * 2.39996, q = Math.sqrt(1 - z * z); r.push([Math.cos(a) * q, Math.sin(a) * q, z]) } return r })();
export function occlusion(P, n, count, occ, s = .15, far = 20) {
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const { pos } of occ) for (let i = 0; i < pos.length; i += 3) { x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]); z0 = Math.min(z0, pos[i + 2]); z1 = Math.max(z1, pos[i + 2]) }
  const pad = far * s; x0 -= pad; y0 -= pad; z0 -= pad;
  const X = Math.ceil((x1 + pad - x0) / s) + 1, Y = Math.ceil((y1 + pad - y0) / s) + 1, Z = Math.ceil((z1 + pad - z0) / s) + 1, G = new Uint8Array(X * Y * Z);
  const cell = (x, y, z) => ((Math.floor((x - x0) / s) * Y + Math.floor((y - y0) / s)) * Z + Math.floor((z - z0) / s));
  for (const { pos, idx } of occ) for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const L = Math.max(Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]), Math.hypot(pos[a] - pos[c], pos[a + 1] - pos[c + 1], pos[a + 2] - pos[c + 2]));
    const k = Math.max(1, Math.ceil(L / (s * .6)));
    for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const u = i / k, v = j / k, w = 1 - u - v; G[cell(pos[a] * w + pos[b] * u + pos[c] * v, pos[a + 1] * w + pos[b + 1] * u + pos[c + 1] * v, pos[a + 2] * w + pos[b + 2] * u + pos[c + 2] * v)] = 1 }
  }
  const ao = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
    // 법선에 수직인 두 축
    const ux = Math.abs(nx) < .9 ? 1 : 0, uy = ux ? 0 : 1; let tx = uy * nz, ty = -ux * nz, tz = ux * ny - uy * nx; const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    let o = 0;
    const px = (P[i * 3] - x0) / s, py = (P[i * 3 + 1] - y0) / s, pz = (P[i * 3 + 2] - z0) / s;
    for (let q = 0; q < DIRS.length; q++) {
      const a = DIRS[q][0], b = DIRS[q][1], c = DIRS[q][2], dx = tx * a + bx * b + nx * c, dy = ty * a + by * b + ny * c, dz = tz * a + bz * b + nz * c;
      for (let k = 2; k <= far; k++) if (G[((px + dx * k | 0) * Y + (py + dy * k | 0)) * Z + (pz + dz * k | 0)]) { o += 1 - k / (far + 1); break }
    }
    ao[i] = 1 - clamp(o / DIRS.length * 1.25);
  }
  return ao;
}

/* 얼굴 표시: 눈썹, 입술, 볼. 눈 중심과 입 관절을 기준으로 크기에 비례해 그린다. lips: 입술 둘레 점([x,y][], 있으면 그 안쪽을 입술로 칠한다) */
export function face(P, verts, { eL, eR, mouth, lips }) {
  const N = P.length / 3, brow = new Float32Array(N), lip = new Float32Array(N), cheek = new Float32Array(N);
  const d = Math.abs(eL[0] - eR[0]), ey = (eL[1] + eR[1]) / 2, ez = (eL[2] + eR[2]) / 2, ex = Math.abs(eL[0]);
  // 입술 둘레까지의 거리(+면 안쪽)
  const hw = lips ? Math.max(...lips.map(q => Math.abs(q[0]))) : 1, inside = (x, y) => { let r = 9e9, odd = false; for (let a = 0, b = lips.length - 1; a < lips.length; b = a++) { const [x0, y0] = lips[a], [x1, y1] = lips[b], vx = x1 - x0, vy = y1 - y0, t = clamp(((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy || 1)); r = Math.min(r, Math.hypot(x - x0 - t * vx, y - y0 - t * vy)); if ((y0 > y) !== (y1 > y) && x < x0 + (y - y0) * vx / vy) odd = !odd } return odd ? r : -r };
  // 입술 앞면 z: 입 높이 가운데에서 가장 앞으로 나온 점
  const my = mouth[1] - .55 * d; let fz = -1e9; for (const i of verts) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (Math.abs(x) < .12 * d && Math.abs(y - my) < .1 * d) fz = Math.max(fz, z) }
  for (const i of verts) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ax = Math.abs(x);
    if (z < ez - .1 * d) continue;
    // 눈썹: 눈 위쪽, 안쪽은 굵고 바깥은 가늘며 살짝 아래로
    const bx = (ax - (ex - .38 * d)) / (.78 * d);
    if (bx > -.08 && bx < 1.08) { const t = clamp(bx), cy = ey + .27 * d + Math.sin(t * Math.PI * .85) * .06 * d - t * .03 * d, w = (.15 - .08 * t) * d; brow[i] = smooth(1.1, .55, Math.abs(y - cy) / w) * smooth(-.08, .06, bx) * (1 - smooth(.96, 1.08, bx)) }
    // 입술: 가로로 긴 타원, 윗입술은 조금 얇다
    if (z > fz - .22 * d && z < fz + .05 * d) { const ry = y > my ? .11 * d : .13 * d, e = (x / (.36 * d)) ** 2 + ((y - my) / ry) ** 2; lip[i] = smooth(1.15, .5, e) * smooth(fz - .22 * d, fz - .1 * d, z) }
    if (lips) lip[i] = smooth(-.03 * d, .045 * d, inside(x, y) + .05 * d * smooth(.7, 1, ax / hw));
    // 볼: 눈 아래 바깥쪽을 아주 옅게
    const ce = Math.hypot(ax - ex * 1.12, (y - (ey - .5 * d)) * 1.2) / (.42 * d); cheek[i] = smooth(1, 0, ce) * .55;
  }
  return { brow, lip, cheek, d };
}

/* 머리카락: 머리 둘레를 방향별 반지름 표로 재고, 그 바깥에 머리 모양 껍데기를 만든다.
   style 'short' = 짧은 머리, 'bob' = 턱 아래 단발(앞머리 포함) */
export function hair(P, headVerts, { crown, eyeY, mouth, style }) {
  const H = crown - eyeY;
  let zb = 1e9, zf = -1e9; for (const i of headVerts) { const y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y > eyeY) zb = Math.min(zb, z); if (y > eyeY + .45 * H) zf = Math.max(zf, z) }
  const c = [0, eyeY + .1 * H, (zb + zf) / 2];
  // 방향별 최대 반지름 (φ: 0=뒤, θ: 위아래)
  const NA = 48, NT = 24, R = new Float32Array(NA * NT);
  for (const i of headVerts) {
    const dx = P[i * 3] - c[0], dy = P[i * 3 + 1] - c[1], dz = P[i * 3 + 2] - c[2], r = Math.hypot(dx, dy, dz); if (P[i * 3 + 1] < mouth[1] - .1 * H) continue;
    const a = ((Math.atan2(dx, -dz) / (2 * Math.PI) + 1) % 1) * NA, t = (Math.asin(clamp(dy / r, -1, 1)) / Math.PI + .5) * (NT - 1);
    const k = (Math.floor(a) % NA) * NT + Math.round(t); if (r > R[k]) R[k] = r;
  }
  // 빈 칸은 이웃으로 채우고 부드럽게
  for (let it = 0; it < 30; it++) { const S = R.slice(); let empty = 0; for (let a = 0; a < NA; a++) for (let t = 0; t < NT; t++) { const k = a * NT + t; let s = 0, w = 0; for (const [da, dt] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const tt = t + dt; if (tt < 0 || tt >= NT) continue; const v = R[((a + da + NA) % NA) * NT + tt]; if (v) { s += v; w++ } } if (!R[k]) { if (w) S[k] = s / w; else empty++ } else if (it > 25 && w) S[k] = R[k] * .5 + s / w * .5 } R.set(S); if (!empty && it > 27) break }
  const rad = (phi, th) => { const a = ((phi / (2 * Math.PI) + 1) % 1) * NA, t = clamp((th / Math.PI + .5) * (NT - 1), 0, NT - 1), a0 = Math.floor(a), t0 = Math.floor(t), fa = a - a0, ft = t - t0, g = (p, q) => R[((p % NA + NA) % NA) * NT + Math.min(q, NT - 1)]; return (g(a0, t0) * (1 - fa) + g(a0 + 1, t0) * fa) * (1 - ft) + (g(a0, t0 + 1) * (1 - fa) + g(a0 + 1, t0 + 1) * fa) * ft };
  const bob = style === 'bob', thick = (bob ? .2 : .1) * H / 1.15, chin = mouth[1] - .42 * H;
  // 앞에서 잰 각도 f(0=얼굴 정면, 1=뒤통수)에 따른 머리끝 높이
  const hairline = eyeY + .64 * H;
  const endY = f => bob
    ? f < .13 ? hairline + .1 * H - .3 * H * smooth(0, .12, f) /* 앞머리는 가운데를 살짝 갈라 이마가 보인다 */ : f < .4 ? hairline - .2 * H + (chin - hairline + .2 * H) * smooth(.13, .4, f) : chin - .05 * H * smooth(.4, 1, f)
    : f < .6 ? hairline + .15 * H + (eyeY + .02 * H - hairline - .15 * H) * smooth(.1, .36, f) : eyeY + .02 * H + (mouth[1] - .1 * H - eyeY - .02 * H) * smooth(.6, .95, f);
  const M = 144, K = 36, thH = bob ? -.08 : -.75; // thH: 이 높이 아래로는 곧게 떨어진다
  const pos = new Float32Array((M + 1) * (K + 1) * 3), uv = new Float32Array((M + 1) * (K + 1) * 2), idx = [];
  for (let j = 0; j <= M; j++) {
    const phi = j / M * 2 * Math.PI, f = Math.abs(phi - Math.PI) / Math.PI, ye = endY(f) + (bob && f > .3 ? (Math.sin(j * 1.15) + Math.sin(j * 2.55 + 1)) * .012 * H : 0) + (bob ? 0 : (Math.sin(phi * 17) + Math.sin(phi * 29 + 1)) * .009 * H);
    const sx = Math.sin(phi), sz = -Math.cos(phi);
    // 구면 위를 내려가다가(θ), 끝 높이가 그보다 아래면 수직으로 떨어진다
    const ySph = th => c[1] + rad(phi, th) * Math.sin(th);
    let thEnd = thH; if (ye > ySph(thH)) { let lo = thH, hi = Math.PI / 2; for (let q = 0; q < 20; q++) { const m = (lo + hi) / 2; ySph(m) > ye ? hi = m : lo = m } thEnd = hi }
    const r0 = rad(phi, thH), arc1 = (Math.PI / 2 - thEnd) * r0, drop = Math.max(0, ySph(thH) - ye), L = arc1 + drop;
    for (let i = 0; i <= K; i++) {
      const sLen = i / K * L, o = ((j * (K + 1)) + i);
      // 머리 다발: 칸마다 두께를 조금씩 달리해 통짜 헬멧처럼 보이지 않게
      // 짧은 머리는 끝으로 갈수록 두피에 붙는다
      const tip = i / K;
      // 머리 다발: 칸마다 두께를 조금씩 달리해 통짜 헬멧처럼 보이지 않게
      let x, y, z, t = thick * (1 + (Math.sin(j * .85 + tip * 2) * .5 + Math.sin(j * 2.15 + 2) * .3) * .28 * Math.min(1, tip * 3));
      // 짧은 머리: 앞머리를 한쪽으로 넘겨 세우고, 정수리는 도톰하고 옆은 짧게
      if (!bob) t = t * (.55 + .9 * smooth(eyeY + .55 * H, eyeY + H, c[1] + rad(phi, Math.PI / 2 - sLen / r0) * Math.sin(Math.PI / 2 - Math.min(sLen, arc1) / r0))) + .2 * H * smooth(.42, .05, f) * smooth(.25, .72, tip) * (1 - .55 * smooth(.9, 1, tip)) * (.8 + .5 * sx + .22 * Math.sin(phi * 23 + tip * 5));
      if (!bob) t *= (.12 + .88 * (1 - smooth(f < .2 ? .88 : .6, 1, tip))) * (.75 + .5 * (1 - tip)); else if (f < .2) t *= .5 + .5 * (1 - smooth(.6, 1, tip));
      if (sLen <= arc1) { const th = Math.PI / 2 - sLen / r0, r = rad(phi, th) + t, cq = Math.cos(th); x = c[0] + sx * cq * r; y = c[1] + Math.sin(th) * r; z = c[2] + sz * cq * r }
      else { const dd = sLen - arc1, cq = Math.cos(thH), r = (r0 + t) * cq * (1 + .06 * dd / (H * .5)) * (1 - .05 * smooth(.85, 1, tip)); x = c[0] + sx * r; y = c[1] + Math.sin(thH) * (r0 + t) - dd; z = c[2] + sz * r }
      pos.set([x, y, z], o * 3); uv.set([j / M, tip], o * 2);
    }
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, b = a + K + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  return { pos, uv, idx: new Uint32Array(idx), center: c };
}

// 이웃 정점끼리 평균을 내서 얼룩을 없앤다
export function blur(v, idx, passes = 2) {
  let a = v;
  for (let p = 0; p < passes; p++) {
    const s = new Float32Array(a.length), c = new Float32Array(a.length);
    for (let t = 0; t < idx.length; t += 3) { const i = idx[t], j = idx[t + 1], k = idx[t + 2], m = (a[i] + a[j] + a[k]) / 3; s[i] += m; s[j] += m; s[k] += m; c[i]++; c[j]++; c[k]++ }
    const n = new Float32Array(a.length); for (let i = 0; i < a.length; i++) n[i] = c[i] ? (a[i] + s[i] / c[i]) / 2 : a[i]; a = n;
  }
  return a;
}
