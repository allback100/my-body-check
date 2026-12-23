// 머리·귀·목의 각진 윤곽을 둥글게: 휘어진 곳의 변을 반으로 나누고, 양 끝이 바라보는 방향에 맞춰 가운데 점을 살짝 밀어 낸다. three.js 와 무관한 순수 계산.

// 변 a-b 의 가운데가 곡면에서 떨어진 만큼(밀어 낼 양). P: 자리, D: 바라보는 방향
const bulge = (P, D, a, b, o) => { let u = 0, v = 0; for (let k = 0; k < 3; k++) { const d = P[b * 3 + k] - P[a * 3 + k]; u += d * D[a * 3 + k]; v -= d * D[b * 3 + k] } for (let k = 0; k < 3; k++) o[k] = -(u * D[a * 3 + k] + v * D[b * 3 + k]) / 8; return o };
const facing = (P, idx, n) => { const D = new Float32Array(n * 3); for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, e = [0, 1, 2].map(k => P[b + k] - P[a + k]), f = [0, 1, 2].map(k => P[c + k] - P[a + k]), x = e[1] * f[2] - e[2] * f[1], y = e[2] * f[0] - e[0] * f[2], z = e[0] * f[1] - e[1] * f[0]; for (const i of [a, b, c]) { D[i] += x; D[i + 1] += y; D[i + 2] += z } } unit(D); return D };
const unit = D => { for (let i = 0; i < D.length; i += 3) { const l = Math.hypot(D[i], D[i + 1], D[i + 2]) || 1; D[i] /= l; D[i + 1] /= l; D[i + 2] /= l } };

/* 어느 변을 나눌지 기본 몸에서 한 번만 정한다. idx: 삼각형, P: 자리, n: 정점 수, pick(i): 다듬을 곳인지, min: 이만큼 휘었거나 long 보다 긴 변만 나눈다
   돌려주는 값: {n(전체 정점 수), idx, steps: [[새 정점의 양 끝 a, b, 밀어 낼지]…]} */
export function roundPlan(idx, P, n, pick, min = .0014, long = .1, rounds = 2) {
  let I = Array.from(idx), A = Float32Array.from(P.subarray(0, n * 3)), D = facing(A, I, n); const steps = [], o = [0, 0, 0], ok = Array.from({ length: n }, (_, i) => pick(i));
  for (; rounds--;) {
    const edge = new Map(), key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a; for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const q = key(I[t + k], I[t + (k + 1) % 3]); edge.set(q, (edge.get(q) || 0) + 1) }
    const a = [], b = [], mid = new Map(); for (const [q, c] of edge) { const u = Math.floor(q / 1e6), v = q % 1e6; if (c !== 2 || !ok[u] || !ok[v]) continue; bulge(A, D, u, v, o); if (Math.hypot(...o) > min || Math.hypot(A[u * 3] - A[v * 3], A[u * 3 + 1] - A[v * 3 + 1], A[u * 3 + 2] - A[v * 3 + 2]) > long) { mid.set(q, n + a.length); a.push(u); b.push(v) } } if (!a.length) break;
    const J = []; for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], m = v.map((x, k) => mid.get(key(x, v[(k + 1) % 3]))), c = m.filter(x => x != null).length;
      if (!c) J.push(...v); else if (c === 3) J.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]);
      else { let r = 0; while (c === 1 ? m[r] == null : m[(r + 2) % 3] != null) r++; const [p, q, s] = [v[r], v[(r + 1) % 3], v[(r + 2) % 3]], x = m[r], y = m[(r + 1) % 3]; if (c === 1) J.push(p, x, s, x, q, s); else J.push(x, q, y, p, x, y, p, y, s) } }
    const step = [Uint32Array.from(a), Uint32Array.from(b)]; steps.push(step); A = place(A, D, step); D = mixed(D, step); for (let i = 0; i < a.length; i++) ok.push(true); n += a.length; I = J;
  }
  return { n, idx: Uint32Array.from(I), steps };
}
const place = (P, D, [a, b]) => { const n = P.length / 3, A = new Float32Array(P.length + a.length * 3), o = [0, 0, 0]; A.set(P); for (let i = 0; i < a.length; i++) { bulge(P, D, a[i], b[i], o); for (let k = 0; k < 3; k++) A[(n + i) * 3 + k] = (P[a[i] * 3 + k] + P[b[i] * 3 + k]) / 2 + o[k] } return A };
const mixed = (D, step) => { const o = spread(D, step, 3); unit(o); return o };
const spread = (v, [a, b], k) => { const n = v.length / k, o = new Float32Array(v.length + a.length * k); o.set(v); for (let i = 0; i < a.length; i++) for (let q = 0; q < k; q++) o[(n + i) * k + q] = (v[a[i] * k + q] + v[b[i] * k + q]) / 2; return o };
// 몸마다: 자리는 둥글게 밀어 내고, 색 같은 나머지 값은 양 끝의 가운데로. 돌려주는 값: [자리, 바라보는 방향]
export const roundPlace = (R, P, D) => { for (const s of R.steps) { P = place(P, D, s); D = mixed(D, s) } return [P, D] };
export const roundValue = (R, v, k) => { for (const s of R.steps) v = spread(v, s, k); return v };
