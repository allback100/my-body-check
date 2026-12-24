// 머리카락 가닥: 앞쪽은 사진에서 읽은 결 방향을 따라, 옆과 뒤는 머리카락 껍데기의 결을 따라 다발로 심는다. three.js 와 무관한 순수 계산.
import { clamp, smooth } from './mesh.js';

export const PTS = 8, KIDS = 12; // 가닥 하나의 마디 수, 다발 하나의 가닥 수
const FRONT = 420, TIPS = 60, BACK = 420, Q = 128, mix = (a, b, t) => a + (b - a) * t;
export const ROWS = (FRONT + BACK) * KIDS;
// 언제나 같은 순서로 나오는 무작위 수(같은 사진이면 가닥도 늘 같은 자리에 난다)
const dice = seed => { let a = seed; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } };
const tap = (m, n, u, v) => { const x = clamp(u * n - .5, 0, n - 1.001), y = clamp(v * n - .5, 0, n - 1.001), i = x | 0, j = y | 0, a = x - i, b = y - j, o = j * n + i; return mix(mix(m[o], m[o + 1], a), mix(m[o + n], m[o + n + 1], a), b) };
const blur = (a, n, r) => { // 네모 평균을 가로, 세로로 한 번씩
  const pass = (s, dx, dy) => { const o = new Float32Array(n * n); for (let j = 0; j < n; j++) { let sum = 0; const at = i => s[(dx ? j * n + clamp(i, 0, n - 1) : clamp(i, 0, n - 1) * n + j)]; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < n; i++) { o[dx ? j * n + i : i * n + j] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r) } } return o }; return pass(pass(a, 1), 0, 1) };

/* h: photoHair 의 결과, map: {n, ha, flow{n, c, s}}, pic: {data, w} 머리카락 사진, tone: {hair, dark, light}(0~255), H: 눈에서 정수리까지
   돌려주는 값: pos = 마디마다 [x, y, z, 반폭], col = 마디마다 [r, g, b, 사진 색을 쓰는 정도] */
export function fibers(h, map, pic, tone, H) {
  const { pos: P, uv, hc, M, K, center: c, long, crop } = h, R = K + 1, { n, ha, flow } = map, pos = new Float32Array(ROWS * PTS * 4), col = new Uint8Array(ROWS * PTS * 4), W = pic.w;
  // 사진에서 똑바로 보이는 앞쪽인지(0~1): 머리 가운데에서 본 방향과, 그 자리의 면이 앞을 보는 정도로 잰다. 옆과 꼭대기는 사진에서 눌려 보여 껍데기의 결을 쓴다(눌린 면에 사진 결로 심으면 가닥이 꾸깃꾸깃해진다)
  let lead = new Float32Array(M * R); for (let j = 0; j < M; j++) for (let i = 0; i <= K; i++) {
    const p = (a, b) => ((a + M) % M * R + clamp(b, 0, K)) * 3, a = p(j - 1, i), b = p(j + 1, i), e = p(j, i - 1), f = p(j, i + 1), o = p(j, i), d = [0, 1, 2].map(k => P[b + k] - P[a + k]), t = [0, 1, 2].map(k => P[f + k] - P[e + k]), w = [0, 1, 2].map(k => P[o + k] - c[k]);
    const x = d[1] * t[2] - d[2] * t[1], y = d[2] * t[0] - d[0] * t[2], z = d[0] * t[1] - d[1] * t[0], l = Math.hypot(x, y, z) || 1; lead[j * R + i] = smooth(.18, .5, w[2] / (Math.hypot(...w) || 1)) * smooth(.2, .5, z / l * Math.sign(x * w[0] + y * w[1] + z * w[2]));
  }
  for (let it = 0; it < 4; it++) { const o = lead, at = (j, i) => o[(j + M) % M * R + clamp(i, 0, K)]; lead = Float32Array.from(o, (v, q) => { const j = q / R | 0, i = q % R; return (2 * v + at(j - 1, i) + at(j + 1, i) + at(j, i - 1) + at(j, i + 1)) / 6 }) }
  /* 1) 사진의 자리마다 껍데기의 어느 곳이 보이는지: 자리 x,y,z · 껍데기 결의 방향 · 사진 색을 쓰는 정도 · 앞쪽인 정도 */
  const G = [0, 1, 2, 3, 4, 5, 6].map(() => new Float32Array(Q * Q)), Z = new Float32Array(Q * Q).fill(-1e9), pt = i => [hc[i * 4] * Q - .5, hc[i * 4 + 1] * Q - .5];
  for (let j = 0; j < M; j++) for (let i = 0; i < K; i++) {
    const a = j * R + i; if (hc[a * 4 + 2] < .02 && hc[(a + 1) * 4 + 2] < .02) continue; const d = [hc[(a + 1) * 4] - hc[a * 4], hc[(a + 1) * 4 + 1] - hc[a * 4 + 1]], l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l;
    for (const t of [[a, a + 1, a + R], [a + R, a + 1, a + R + 1]]) {
      const [A, B, C] = t.map(pt), D = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(D) < 1e-6) continue;
      for (let y = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]) - .05)); y <= Math.min(Q - 1, Math.max(A[1], B[1], C[1]) + .05); y++) for (let x = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]) - .05)); x <= Math.min(Q - 1, Math.max(A[0], B[0], C[0]) + .05); x++) {
        const v = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / D, w = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / D, u = 1 - v - w; if (u < -.05 || v < -.05 || w < -.05) continue;
        const o = y * Q + x, z = P[t[0] * 3 + 2] * u + P[t[1] * 3 + 2] * v + P[t[2] * 3 + 2] * w; if (z <= Z[o]) continue; Z[o] = z; for (let k = 0; k < 3; k++) G[k][o] = P[t[0] * 3 + k] * u + P[t[1] * 3 + k] * v + P[t[2] * 3 + k] * w; G[3][o] = d[0]; G[4][o] = d[1]; G[5][o] = hc[t[0] * 4 + 2] * u + hc[t[1] * 4 + 2] * v + hc[t[2] * 4 + 2] * w; G[6][o] = lead[t[0] % (M * R)] * u + lead[t[1] % (M * R)] * v + lead[t[2] % (M * R)] * w;
      }
    }
  }
  const has = (u, v) => { const x = Math.floor(u * Q - .5), y = Math.floor(v * Q - .5); return x >= 0 && y >= 0 && x < Q - 1 && y < Q - 1 && Z[y * Q + x] > -1e8 && Z[y * Q + x + 1] > -1e8 && Z[(y + 1) * Q + x] > -1e8 && Z[(y + 1) * Q + x + 1] > -1e8 };
  let un = 0, seen = 0; for (let y = 1; y < Q; y++) for (let x = 1; x < Q; x++) { const o = y * Q + x; if (Z[o] > -1e8 && Z[o - 1] > -1e8 && G[5][o] > .8) { un += Math.abs(G[0][o] - G[0][o - 1]); seen++ } } un = seen ? H * seen / (un * Q) : 1; // 사진 좌표로 H 만큼의 길이
  /* 2) 결 방향(두 배 각): 사진의 결이 뚜렷할수록 사진을, 아니면 껍데기의 결을 따른다. 머리선 가까이서는 머리선을 따라 눕는다(머리선과 거의 직각인 앞머리는 그대로 둔다) */
  const ma = new Float32Array(Q * Q); for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) ma[y * Q + x] = tap(ha, n, (x + .5) / Q, (y + .5) / Q); const near = blur(blur(ma, Q, Math.max(1, Math.round(un * Q * .05))), Q, Math.max(1, Math.round(un * Q * .05))), dc = new Float32Array(Q * Q), ds = new Float32Array(Q * Q);
  for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) {
    const o = y * Q + x, u = (x + .5) / Q, v = (y + .5) / Q, a = G[3][o], b = G[4][o], fc = tap(flow.c, flow.n, u, v), fs = tap(flow.s, flow.n, u, v), T = Z[o] > -1e8 ? G[6][o] : 1, m = Math.min(1, Math.hypot(fc, fs) * 1.8) * T; let C = fc * 1.8 * T + (a * a - b * b) * (1 - m), S = fs * 1.8 * T + 2 * a * b * (1 - m), l = Math.hypot(C, S) || 1; C /= l; S /= l;
    const gx = near[y * Q + Math.min(Q - 1, x + 1)] - near[y * Q + Math.max(0, x - 1)], gy = near[Math.min(Q - 1, y + 1) * Q + x] - near[Math.max(0, y - 1) * Q + x], g = gx * gx + gy * gy;
    if (g > 1e-5) { const tc = (gy * gy - gx * gx) / g, ts = -2 * gx * gy / g, k = smooth(.97, .6, near[o]) * smooth(-.35, .45, C * tc + S * ts) * T; C = mix(C, tc, k); S = mix(S, ts, k) } dc[o] = C; ds[o] = S;
  }
  const dir = (u, v, was) => { const t = .5 * Math.atan2(tap(ds, Q, u, v), tap(dc, Q, u, v)), d = [Math.cos(t), Math.sin(t)], o = clamp(v * Q | 0, 0, Q - 1) * Q + clamp(u * Q | 0, 0, Q - 1), w = was || [G[3][o], G[4][o]]; return d[0] * w[0] + d[1] * w[1] < 0 ? [-d[0], -d[1]] : d };
  // 마디의 색: 앞은 사진 색, 옆과 뒤는 머리색. 배경빛이 섞여 뿌옇게 밝은 자리는 머리색만큼만 밝게
  const top = (tone.light[0] + tone.light[1] + tone.light[2]) * 1.35 + 24, paint = (o, u, v, w, k) => {
    let r = 0, g = 0, b = 0; if (w > 0) { const i = (clamp(v * W | 0, 0, W - 1) * W + clamp(u * W | 0, 0, W - 1)) * 4, f = Math.min(1, top / (pic.data[i] + pic.data[i + 1] + pic.data[i + 2] + 1)); r = pic.data[i] * f; g = pic.data[i + 1] * f; b = pic.data[i + 2] * f }
    const t = [0, 1, 2].map(q => mix(tone.dark[q], tone.light[q], k.mix)), lum = k.lum * mix(k.lock, 1, .35 * w); col[o * 4] = clamp(mix(t[0], r, w) * lum, 0, 255); col[o * 4 + 1] = clamp(mix(t[1], g, w) * lum, 0, 255); col[o * 4 + 2] = clamp(mix(t[2], b, w) * lum, 0, 255); col[o * 4 + 3] = w * 255 };
  const put = (o, x, y, z, up, half) => { const a = x - c[0], b = y - c[1], d = z - c[2], l = Math.hypot(a, b, d) || 1; if (up > 0) up *= 1 - .8 * smooth(.75, .97, b / l); pos[o * 4] = x + a / l * up; pos[o * 4 + 1] = y + b / l * up; pos[o * 4 + 2] = z + d / l * up; pos[o * 4 + 3] = half };
  const deepen = 1 - .65 * smooth(45, 130, .15 * (tone.dark[0] + tone.light[0]) + .295 * (tone.dark[1] + tone.light[1]) + .055 * (tone.dark[2] + tone.light[2])), lock = r => 1 + (.7 + .62 * r() - 1) * deepen, kin = (r, l) => ({ mix: .12 + .76 * r() ** 1.4, lum: .86 + r() * .28, lock: l }), slim = t => smooth(0, .2, t) * (1 - .85 * smooth(.4, 1, t)), WIDE = .0044 * H, stray = up => 1 - .7 * smooth(.012, .032, up / H); // stray: 두피에서 멀리 뜬 가닥일수록 가늘다(굵으면 머리 둘레에 따로 노는 선으로 보인다)
  /* 3) 앞쪽: 사진 위에 고르게 씨를 뿌리고 결을 따라간다. 옆으로 돌아가는 곳에서는 앞쪽 가닥을 드물게, 옆쪽 가닥을 그만큼 배게 심어 두 가지가 섞이게 한다 */
  // 눈썹 가까이까지 내려온 앞머리의 끝자락(아래가 살인 자리)
  const hem = []; for (let y = 2; y < Q - 2; y++) for (let x = 2; x < Q - 2; x++) { const o = y * Q + x; if (Z[o] < -1e8 || Math.abs(near[o] - .5) > .12 || G[1][o] > c[1] + .2 * H || G[1][o] < c[1] - .12 * H) continue; const gx = near[o + 1] - near[o - 1], gy = near[o + Q] - near[o - Q], l = Math.hypot(gx, gy); if (l > .02 && -gy / l > .3) hem.push([(x + .5) / Q, (y + .5) / Q]) }
  const tips = hem.length > 12 ? TIPS : 0;
  let row = 0; const r = dice(7), cells = [], g = 40; for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) { const u = (x + r()) / g, v = (y + r()) / g, k = r(), w = .05 + .95 * r(); if (tap(ha, n, u, v) > .6 && has(u, v) && smooth(.45, .95, tap(G[6], Q, u, v)) > w) cells.push([k, u, v]) } cells.sort((a, b) => a[0] - b[0]);
  for (let q = 0; q < FRONT - tips; q++) {
    const s = cells[q % Math.max(1, cells.length)], len = (.45 + r() * .75) * un, step = len / (PTS - 1); if (!s) break;
    // 씨에서 뿌리 쪽으로 조금, 끝 쪽으로 길게
    const go = (sg, k) => { const o = []; let u = s[1], v = s[2], d = dir(u, v), a = sg < 0 ? [-d[0], -d[1]] : d; for (let i = 0; i < k; i++) { const m = dir(u + a[0] * step / 2, v + a[1] * step / 2, a); u += m[0] * step; v += m[1] * step; a = dir(u, v, m); o.push([u, v]) } return o }, back = 2, path = [...go(-1, back).reverse(), [s[1], s[2]], ...go(1, PTS - 1 - back)];
    // 살이 보이는 곳이나 껍데기 밖으로 나가면 거기서 끝낸다
    let stop = PTS - 1, from = 0; for (let i = back + 1; i < PTS; i++) if (!has(...path[i]) || tap(ha, n, ...path[i]) < .5) { stop = i - (has(...path[i]) ? .5 : 1); break } for (let i = back - 1; i >= 0; i--) if (!has(...path[i]) || tap(ha, n, ...path[i]) < .5) { from = i + 1; break }
    const brim = smooth(.97, .78, tap(near, Q, ...path[Math.min(stop | 0, 4)])); // 이 다발이 머리선에 얼마나 가까운지
    // 다발마다 밝기, 물결, 들린 정도가 다르다. 다발 안의 가닥은 함께 움직여 한 뭉치로 보인다
    const shade = lock(r), ph = r() * 6.283, wl = (.45 + r() * .35) * un, wa = (.012 + r() * .034) * un, lift = r() ** 2 * .045 * H, curl = (r() - .4) * .09 * H, temple = 1 - smooth(.35, .75, tap(G[6], Q, s[1], s[2]));
    for (let q = 0; q < KIDS; q++) {
      let fan = 0; const wisp = r() < .7 * brim * (1 - temple), oa = (r() - .5) * (wisp ? mix(.11, .3, brim) : .11) * un, ob = (r() - .5) * .16, up = (.004 + r() ** 2 * .02) * H + lift, tip = (r() - .4) * .02 * H + curl, k = kin(r, shade), rim = r(), end = Math.max(from + .5, stop - r() * .9);
      // 뿌리에서 끝까지 t(0~1) 만큼 간 자리의 사진 좌표
      const spot = t => { const w = clamp(mix(from, end, t) + ob * (1 - t), 0, PTS - 1), a = Math.min(PTS - 2, w | 0), e = w - a, A = path[a], B = path[a + 1], tx = B[0] - A[0], ty = B[1] - A[1], tl = Math.hypot(tx, ty) || 1, off = oa * (1 - .72 * t ** 1.5) + fan * (t - .5) + (wisp ? 0 : wa * (1 - .8 * brim)) * Math.sin(ph + t * (end - from) * step / wl * 6.283) * smooth(0, .25, t); return [mix(A[0], B[0], e) - ty / tl * off, mix(A[1], B[1], e) + tx / tl * off] };
      const fine = wisp && tap(near, Q, ...spot(.55)) < .82, least = fine ? .2 : .5; // fine: 사진에서 살이 비쳐 보이는 머리선에는 짧고 가는 잔머리를 흘린다. 없으면 번진 그늘만 남아 얼룩처럼 보인다
      // 잔머리가 머리선과 나란히 누우면 그려 놓은 줄처럼 보인다. 끝이 살 쪽으로 살짝 벌어지게 비스듬히 뻗는다
      if (fine) { const [a, b] = spot(.45), [e, f] = spot(.55), gx = tap(near, Q, a + 1 / Q, b) - tap(near, Q, a - 1 / Q, b), gy = tap(near, Q, a, b + 1 / Q) - tap(near, Q, a, b - 1 / Q); fan = Math.sign((f - b) * gx - (e - a) * gy) * (.04 + .1 * rim) * un }
      // 머리선 밖으로 곧장 떨어지는 가닥(앞머리 끝)은 머리선까지 내려오고, 머리선과 나란히 눕는 가닥은 안쪽에서 끝난다(나란한 가닥이 경계에 놓이면 그려 놓은 테두리처럼 보인다)
      const out = (() => { let t = clamp((back - from) / (end - from)); while (t < 1 && tap(near, Q, ...spot(t)) > .6) t = Math.min(1, t + .06); const A = spot(Math.max(0, t - .06)), B = spot(t), d = [B[0] - A[0], B[1] - A[1]], g = [tap(near, Q, B[0] + 1 / Q, B[1]) - tap(near, Q, B[0] - 1 / Q, B[1]), tap(near, Q, B[0], B[1] + 1 / Q) - tap(near, Q, B[0], B[1] - 1 / Q)]; return -(d[0] * g[0] + d[1] * g[1]) / (Math.hypot(...d) * Math.hypot(...g) || 1) })();
      const edge = fine ? .16 + rim * .4 : mix(.64 + rim ** .9 * .32, .47 + rim * .28, smooth(.3, .8, out)), deep = (u, v) => has(u, v) ? smooth(edge - .06, edge + .06, tap(near, Q, u, v)) * smooth(least - .1, least + .3, tap(ha, n, u, v)) : 0; // 머리선 안쪽이면 1, 넘어가면 0
      // 머리선에 닿는 자리를 촘촘히 찾아 그 앞에서 끝낸다. 마디 사이가 길어서 마디에서만 보면 이마 위로 삐져나온다
      const t2 = clamp((back - from) / (end - from)); let t0 = t2, t1 = t2; if (deep(...spot(t2)) < .05) continue; while (t1 < 1 && deep(...spot(Math.min(1, t1 + .04))) > .05) t1 = Math.min(1, t1 + .04); while (t0 > 0 && deep(...spot(Math.max(0, t0 - .04))) > .05) t0 = Math.max(0, t0 - .04); if (fine) t0 = Math.max(t0, t1 - .4 - .25 * rim); if (t1 - t0 < (fine ? .1 : .16)) continue;
      const way = Array.from({ length: PTS }, (_, i) => spot(mix(t0, t1, i / (PTS - 1)))); if (way.some(p => !has(...p))) continue; // 껍데기에 빈칸이 있으면 마디가 엉뚱한 곳으로 튀어 긴 줄이 된다
      let run = 0, turn = 0; for (let i = 1; i < PTS; i++) { const [a, b] = way[i - 1], [e, f] = way[i]; run += Math.hypot(e - a, f - b); if (i > 1) { const [y, z] = way[i - 2], p = a - y, m = b - z, v = e - a, w = f - b; turn += Math.abs(Math.atan2(p * w - m * v, p * v + m * w)) } } if (run < (fine ? .06 : .16) * un || turn > 1.9) continue; // 머리선 모서리에서 꼬부라진 토막은 뺀다
      for (let i = 0; i < PTS; i++) { // 사진의 머리선은 서서히 옅어진다. 머리선에 가까운 가닥일수록 가늘게 해서 그 부드러운 바탕이 비쳐 보이게 한다
        const t = i / (PTS - 1), [u, v] = way[i], o = (row + q) * PTS + i, on = deep(u, v), rimmed = tap(near, Q, u, v), f = tap(G[5], Q, u, v), x = tap(G[0], Q, u, v), y = tap(G[1], Q, u, v), z = tap(G[2], Q, u, v); put(o, x, y, z, (mix(-.03 * H, up, smooth(0, .3, t)) + tip * t ** 2) * (.3 + .7 * on), WIDE * (fine ? .12 + .3 * smooth(.25, .8, rimmed) : mix(.35, 1, smooth(.5, .9, rimmed))) * slim(t) * stray(up - lift * .8) * smooth(.2, .5, tap(G[6], Q, u, v)) * on); paint(o, u, v, smooth(.15, .6, f), k);
      }
    }
    row += KIDS;
  }
  /* 앞머리 끝자락: 짧은 가닥이 결을 따라 흐르다 아래로 휘며 저마다 다른 길이로 끝난다. 끝선을 넘으면 가늘어진다. 없으면 앞머리 아래가 자로 그은 선처럼 보인다 */
  for (let q = 0; q < tips; q++) {
    const [hu, hv] = hem[Math.min(hem.length - 1, (q + r()) / tips * hem.length | 0)], shade = lock(r), lean = .35 + r() * .75, reach = r();
    for (let k = 0; k < KIDS; k++) {
      const kid = kin(r, shade), u0 = hu + (r() - .5) * .13 * un, len = (.16 + r() * .16) * un, past = (-.02 + .075 * reach * r() ** .7) * un, bend = lean + (r() - .5) * .35, up = (.006 + r() * .016) * H, o0 = (row + k) * PTS;
      let v0 = hv + .06 * un; while (v0 > hv - .1 * un && !(has(u0, v0) && tap(near, Q, u0, v0) > .5)) v0 -= .5 / Q; if (!has(u0, v0)) continue; // 이 자리의 끝선 높이
      let bend1 = bend; const d = dir(u0, clamp(v0 - .05 * un, 0, 1), [0, 1]), sx = Math.sign(d[0] || 1) * Math.min(1, Math.abs(d[0]) + .2), at = t => { const s = 1 - t; return [u0 - sx * bend1 * len * s ** 1.35, v0 + past - len * s * (.35 + .65 * s) * .9] };
      while (bend1 > .05 && [0, .2, .4, .6].some(t => !(tap(near, Q, ...at(t)) > .55))) bend1 -= .12; if ([0, .3].some(t => !(tap(near, Q, ...at(t)) > .55))) continue; // 시작하는 쪽이 살 위로 나가면 더 곧게 세운다
      const way = Array.from({ length: PTS }, (_, i) => { const [u, v] = at(i / (PTS - 1)); let a = v; for (let w = 0; w < 14 && !has(u, a); w++) a -= .5 / Q; return [u, v, a] }); if (way.some(([u, , a]) => !has(u, a))) continue; // 껍데기 아래로 넘어간 만큼(v - a)은 곧게 내린다
      for (let i = 0; i < PTS; i++) { const t = i / (PTS - 1), [u, v, a] = way[i], o = o0 + i;
        put(o, tap(G[0], Q, u, a), tap(G[1], Q, u, a) - (v - a) / un * H, tap(G[2], Q, u, a), mix(.3, 1, smooth(0, .4, t)) * up, WIDE * .8 * slim(t) * mix(.5, 1, smooth(.12, .7, tap(ha, n, u, v)))); paint(o, u, Math.min(v, v0 - .05 * un), .8, kid) }
    }
    row += KIDS;
  }
  /* 4) 옆과 뒤: 껍데기 기둥을 따라 내려온다. 끝은 저마다 다른 높이에서 끝나 자연스럽게 흩어진다 */
  row = FRONT * KIDS; const cum = []; let sum = 0; for (let j = 0; j < M; j++) for (let i = 0; i < K; i++) { const a = j * R + i, b = a + 1, e = a + R, x = [0, 1, 2].map(k => P[b * 3 + k] - P[a * 3 + k]), y = [0, 1, 2].map(k => P[e * 3 + k] - P[a * 3 + k]); sum += Math.hypot(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]) * (1.001 - .75 * lead[a]) * (uv[a * 3 + 2] > -.05 ? 1 : 0); cum.push(sum) }
  const grid = (k, m, j, i) => { const a = Math.floor(j), b = Math.min(K - 1, Math.floor(i)), u = j - a, v = i - b, A = ((a % M + M) % M) * R + b, B = (((a + 1) % M + M) % M) * R + b; return mix(mix(k[A * m.n + m.o], k[B * m.n + m.o], u), mix(k[(A + 1) * m.n + m.o], k[(B + 1) * m.n + m.o], u), v) };
  const X = { n: 3, o: 0 }, Y = { n: 3, o: 1 }, Zz = { n: 3, o: 2 }, E = { n: 3, o: 2 }, Sg = { n: 3, o: 1 }, Fz = { n: 4, o: 2 }, Uc = { n: 4, o: 0 }, Wc = { n: 4, o: 3 }, Vc = { n: 4, o: 1 }, Ld = { n: 1, o: 0 };
  for (let q = 0; q < BACK; q++) {
    const t = (q + r()) / BACK * sum; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (cum[m] < t) lo = m + 1; else hi = m } const j0 = (lo / K | 0) + r(), i0 = lo % K + r(), len = (.5 + r() * .8) * H, drift = (r() - .5) * 2.2;
    // 이 기둥에서 한 칸의 길이
    const unit = Math.max(1e-3, (grid(uv, Sg, j0, K) - grid(uv, Sg, j0, 0)) * H / K), lie = i => .12 + .88 * smooth(.1, .75, grid(uv, Sg, j0, clamp(i, 0, K))); // lie: 가마 가까이에 심은 가닥일수록 두피에 눕는다
    const shade = lock(r), ph = r() * 6.283, wa = .3 + r() * .7, lift = r() ** 2 * .045 * H, curl = (r() - .4) * .09 * H;
    for (let k = 0; k < KIDS; k++) {
      const oj = (r() - .5) * 3.4, oi = (r() - .5) * 3, up = (.004 + r() ** 2 * .018) * H + lift, tip = (r() - .4) * .02 * H + curl, kid = kin(r, shade), nape = long ? 0 : smooth(.05, -.4, Math.cos((j0 + oj) / M * Math.PI * 2)), low = mix(-.045 + r() ** .8 * .2, r() ** 1.2 * mix(.3, .4, crop) + mix(-.02, .06, crop), nape), long1 = len / unit * (.7 + r() * .5), sway = drift * (1 - .7 * nape), last = j0 + oj * .4 + sway; let to = clamp(i0 + oi - len / unit * .35 + long1, 1.5, K);
      for (let it = 0; it < 9; it++) { const m = Math.min(grid(uv, E, last, to), grid(uv, E, j0 + oj, to) + .06); if (m >= low) break; to = Math.max(1.5, to - Math.max(.4, (low - m) * H / unit * .8)) } const from = Math.max(.5, to - long1), flat = lie(from + len / unit * .35); // 끝나는 기둥(last)에서 끝나는 높이를 먼저 찾고, 길이는 지킨 채 위로 올려 심는다
      // 뿌리에서 끝까지 t(0~1) 만큼 간 자리, 그 자리가 머리카락인 정도(귀와 사진 속 살 위에서는 0). 앞쪽 가닥처럼 머리선에 닿기 전에 끝낸다
      const low1 = smooth(.55, .15, grid(uv, E, last, to)), spot = t => [j0 + oj * (1 - (.6 + .25 * low1) * t ** 1.4) + sway * t * t + wa * (1 - .85 * Math.max(nape, low1)) * Math.sin(ph + t * (to - from) * unit / H / .5 * 6.283) * smooth(0, .3, t), mix(from, to, t)], hairy = (j, s) => { const x = grid(P, X, j, s), y = grid(P, Y, j, s), z = grid(P, Zz, j, s), ea = h.ear[x < 0 ? -1 : 1]; return !ea.covered && y < ea.y1 && z > ea.z0 && z < ea.z1 - .12 * H ? 0 : smooth(.2, .8, mix(1, smooth(.3, .7, tap(ha, n, grid(hc, Uc, j, s), grid(hc, Vc, j, s))), smooth(0, .5, grid(hc, Wc, j, s)))) };
      let t1 = 1; for (let t = .28; t < 1.01; t += .04) if (hairy(...spot(Math.min(1, t))) < .05 || grid(uv, E, ...spot(Math.min(1, t))) < low - .03) { t1 = t - .04; break } if (t1 < .3) continue;
      for (let i = 0; i < PTS; i++) { const t = i / (PTS - 1), [j, s] = spot(t * t1), o = (row + k) * PTS + i, e = grid(uv, E, j, s), thin = smooth(-.08, .4, e), f = grid(hc, Fz, j, s), pu = grid(hc, Uc, j, s), pv = grid(hc, Vc, j, s), x = grid(P, X, j, s), y = grid(P, Y, j, s), z = grid(P, Zz, j, s), ea = h.ear[x < 0 ? -1 : 1], lay = ea.covered ? 1 : mix(1, .1 + .9 * smooth(ea.y1 - .05 * H, ea.y1 + .35 * H, y), smooth(ea.z0 - .02 * H, ea.z0 + .1 * H, z) * smooth(ea.z1 + .3 * H, ea.z1 + .08 * H, z)), on = hairy(j, s); put(o, x, y, z, (mix(-.03 * H, up, smooth(0, .3, t)) + tip * t ** 2) * (.25 + .75 * thin) * flat * lay, WIDE * slim(t) * stray(up - lift * .8) * (1 - smooth(.6, .95, grid(lead, Ld, j, s))) * on * (e < -.12 ? 0 : 1) * (1 - .5 * crop * nape * smooth(.75, .2, e))); paint(o, pu, pv, smooth(.3, .8, f) * smooth(.05, .6, grid(lead, Ld, j, s)), kid) }
    }
    row += KIDS;
  }
  // 마디 사이가 꺾이지 않게 가닥마다 고르게 편다(양 끝은 그대로). 껍데기의 울퉁불퉁함과 사진 결의 흔들림이 꼬불거리는 선으로 보이지 않게 한다
  for (let i = 0; i < ROWS; i++) for (let it = 0; it < 3; it++) for (let k = 0; k < 3; k++) { let was = pos[i * PTS * 4 + k]; for (let q = 1; q < PTS - 1; q++) { const o = (i * PTS + q) * 4 + k, v = pos[o]; pos[o] = (was + 2 * v + pos[o + 4]) / 4; was = v } }
  return { pos, col };
}
