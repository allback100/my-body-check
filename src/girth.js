// 3D 몸을 잘라 둘레를 잰다. 줄자를 두르듯 자른 면의 바깥을 잇는 길이. 메시의 1칸은 10cm
const center = (P, ids) => { const c = [0, 0, 0]; for (const i of ids) for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k] / ids.length; return c };
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const half = L => { const r = []; for (const p of L) { while (r.length > 1 && cross(r.at(-2), r.at(-1), p) <= 0) r.pop(); r.push(p) } r.pop(); return r };

// 점 o 를 지나고 방향 d 에 수직인 면으로 자른다. ok(정점 번호, 자리)인 곳만 잰다
function cut(B, P, o, d, ok) {
  const l = Math.hypot(...d), n = d.map(v => v / l), I = B.idx, [s, c] = B.parts.body, up = Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 0, 1], k = up.reduce((a, v, i) => a + v * n[i], 0);
  let u = up.map((v, i) => v - k * n[i]); const ul = Math.hypot(...u); u = u.map(v => v / ul);
  const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], q0 = o[0] * n[0] + o[1] * n[1] + o[2] * n[2], f = i => P[i * 3] * n[0] + P[i * 3 + 1] * n[1] + P[i * 3 + 2] * n[2] - q0, pts = [];
  for (let t = s; t < s + c; t += 3) {
    const a = I[t], b = I[t + 1], e = I[t + 2], x = f(a), y = f(b), z = f(e); if ((x > 0) === (y > 0) && (y > 0) === (z > 0)) continue;
    for (const [i, j, g, h] of [[a, b, x, y], [b, e, y, z], [e, a, z, x]]) {
      if ((g > 0) === (h > 0)) continue; const q = g / (g - h), p = [0, 1, 2].map(m => P[i * 3 + m] + (P[j * 3 + m] - P[i * 3 + m]) * q);
      if (ok(i, p)) pts.push([p.reduce((a, v, m) => a + (v - o[m]) * u[m], 0), p.reduce((a, v, m) => a + (v - o[m]) * w[m], 0), p]);
    }
  }
  if (pts.length < 6) return null;
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const H = half(pts).concat(half(pts.slice().reverse()));
  return { cm: H.reduce((a, p, i) => { const q = H[(i + 1) % H.length]; return a + Math.hypot(p[0] - q[0], p[1] - q[1]) }, 0) * 10, pts: H.map(p => p[2]) };
}

export const GIRTH = [['chest', '가슴'], ['waist', '허리'], ['hip', '엉덩이'], ['arm', '팔뚝'], ['thigh', '허벅지'], ['calf', '종아리']];
// side: 'l' 이면 왼팔·왼다리, 'r' 이면 오른쪽. only 를 주면 그 자리만 잰다
export function girths(B, P, side = 'l', only) {
  const J = k => center(P, B.joints[k]), S = B.region.skin, sg = side === 'l' ? 1 : -1, ai = side === 'l' ? 1 : 2, hip = J(side + '-upper-leg'), kn = J(side + '-knee'), an = J(side + '-ankle'), nk = J('neck'), sh = J(side + '-shoulder'), el = J(side + '-elbow'), len = nk[1] - hip[1], leg = hip[1] - kn[1], shin = kn[1] - an[1];
  const noArm = i => S[i * 6 + 1] + S[i * 6 + 2] < .35, oneLeg = (i, p) => p[0] * sg > 0 && noArm(i), at = (y, ok = noArm) => cut(B, P, [0, y, 0], [0, 1, 0], ok);
  const best = (a, b, ok, m) => { let r = null; for (let t = 0; t <= 8; t++) { const c = at(a + (b - a) * t / 8, ok); if (c && (!r || m * c.cm > m * r.cm)) r = c } return r };
  const o = sh.map((v, i) => v + (el[i] - v) * .55), F = {
    chest: () => at(hip[1] + len * .7), waist: () => best(hip[1] + len * .22, hip[1] + len * .42, noArm, -1), hip: () => best(hip[1] - .9, hip[1] + .7, noArm, 1),
    arm: () => cut(B, P, o, sh.map((v, i) => el[i] - v), i => S[i * 6 + ai] > .5), thigh: () => at(hip[1] - leg * .36, oneLeg), calf: () => best(kn[1] - shin * .2, kn[1] - shin * .5, oneLeg, 1),
  };
  return Object.fromEntries(GIRTH.filter(([k]) => !only || only.includes(k)).map(([k]) => [k, F[k]()]));
}
