// 1.9.0: 사진 얼굴(점 468개·머리카락)을 3D 머리에 입히는 계산, 옷 다듬기, 저장 모양
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import b64 from '../src/data/body.b64.js';
import BASE from '../src/data/face-base.js';
import { loadBody, solveBody, lowerArms, shoulders, normals } from '../src/mesh.js';
import { body, bodyShape } from '../src/calc.js';
import { anchors, affine, facing, marks, pose, fitHead, lens, hemOf, inMouth, seal, rim, OVAL, EYE_L, EYE_R, LIPS, BROW_L, BROW_R } from '../src/head.js';
import { layers, raster, heal, lum, comb } from '../src/photo.js';
import { photoHair, fitSkull, isEar } from '../src/hairfit.js';
import { tailor, finer, refine, flatten, edge } from '../src/wear.js';
import { clean } from '../src/state.js';
import { fibers, PTS, ROWS } from '../src/fiber.js';
import { roundPlan, roundPlace, roundValue } from '../src/round.js';
import { clearer, parse, tiles } from '../src/clear.js';

const near = (a, b, e, why = '') => assert.ok(Math.abs(a - b) <= e, `${why} ${a} ≈ ${b}`);
const L0 = Array.from({ length: BASE.length / 3 }, (_, i) => [0, 1, 2].map(k => BASE[i * 3 + k] / 1000));
const B = await loadBody(b64);
const jc = (P, n) => { const a = B.joints[n], c = [0, 0, 0]; for (const i of a) for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k] / a.length; return c };
const ids = k => [...new Set(B.idx.subarray(B.parts[k][0], B.parts[k][0] + B.parts[k][1]))], bodyIdx = B.idx.subarray(B.parts.body[0], B.parts.body[0] + B.parts.body[1]);
const man = i => { const P = solveBody(B, bodyShape(i, body(i))).P.slice(), nk = jc(P, 'neck'), head = ids('body').filter(v => B.region.hard[v * 6 + 5] && P[v * 3 + 1] > nk[1]), hs = new Set(head), tri = []; for (let k = 0; k < bodyIdx.length; k += 3) if ([0, 1, 2].every(q => hs.has(bodyIdx[k + q]))) tri.push(bodyIdx[k], bodyIdx[k + 1], bodyIdx[k + 2]);
  const eye = k => { const c = [0, 0, 0], e = ids(k); for (const v of e) for (let q = 0; q < 3; q++) c[q] += P[v * 3 + q] / e.length; return c }, crown = Math.max(...head.map(v => P[v * 3 + 1])); return { P, head, tri, eL: eye('eyeL'), eR: eye('eyeR'), crown, mouth: jc(P, 'mouth') } };
const ME = { sex: 'M', age: 35, cm: 174, kg: 78, pbf: 24 };

/* 시험용 사진: 얼굴 점 자리에 살색을 칠하고 그 위에 머리카락을 얹는다 */
const N = 128, SKIN = [205, 160, 138], HAIR = [38, 30, 26];
function photo({ skin = SKIN, hair = HAIR, extra, N = 128 } = {}) {
  const px = new Uint8ClampedArray(N * N * 4), seg = { n: N, hair: new Uint8Array(N * N), skin: new Uint8Array(N * N) }, face = raster(OVAL.map(i => [L0[i][0] * N, L0[i][1] * N]), N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, cap = ((x / N - .5) / .25) ** 2 + ((y / N - .47) / .3) ** 2 < 1 && y / N < .62, brow = y / N < .43; let c = [150, 165, 175];
    if (cap && hair) { c = hair; seg.hair[i] = 255 } if (face[i] && !(brow && hair)) { c = skin; seg.hair[i] = 0; seg.skin[i] = 255 }
    const e = extra?.(x / N, y / N, face[i]); if (e) { c = e.c; if (e.hair !== undefined) { seg.hair[i] = e.hair ? 255 : 0; seg.skin[i] = e.hair === false ? 255 : 0 } } px.set([...c, 255], i * 4); // e.hair: true 머리카락, false 살, null 배경
  }
  return { px, seg };
}
const at = (a, u, v) => { const i = ((v * N | 0) * N + (u * N | 0)) * 4; return a.slice(i, i + 4) };

test('얼굴 점: 두 눈과 입을 옮기면 나머지도 따라간다', () => {
  const a = anchors(L0), to = a.map(([x, y]) => [x * .5 + 40, y * .5 - 10]), f = affine(a, to);
  for (const p of L0) { const q = f(p); near(q[0], p[0] * .5 + 40, 1e-6); near(q[1], p[1] * .5 - 10, 1e-6) }
  assert.equal(L0.length, 468); assert.ok(a[0][1] < a[2][1] && a[1][1] < a[2][1] && a[0][0] < a[1][0]);
});
test('방향 찾기: 돌리고 키우고 옮긴 점을 그대로 되찾는다', () => {
  const M = marks(B.base), t = .4, X = M.map(([x, y, z]) => [2 * (x * Math.cos(t) + z * Math.sin(t)) + 5, 2 * y - 1, 2 * (z * Math.cos(t) - x * Math.sin(t)) + 3]), r = pose(M, X, M.map(() => 1));
  near(r.s, 2, 1e-6); near(Math.asin(-r.R[2][0]), t, 1e-6);
});
test('얼굴 모양: 사진 속 얼굴이 넓으면 3D 얼굴도 넓어지고, 사진 자리와 어긋나지 않는다', () => {
  const ratio = k => { const m = man(ME), L = L0.map(([x, y, z]) => [.5 + (x - .5) * k, y, z]), f = fitHead(m.P, m.head, [ids('eyeL'), ids('eyeR')], L), Q = f.marks; let e = 0; for (const i of [...EYE_L, ...EYE_R, ...LIPS]) { const [u, v] = f.proj(...Q[i]); e = Math.max(e, Math.hypot(u - L[i][0], v - L[i][1])) } assert.ok(e < .012, '눈·입이 어긋난 정도 ' + e); assert.ok(m.P.every(Number.isFinite)); return Math.abs(Q[454][0] - Q[234][0]) / (Q[10][1] - Q[152][1]) };
  const a = ratio(.92), b = ratio(1), c = ratio(1.08); assert.ok(a < b * .97 && c > b * 1.03, [a, b, c].join());
});
test('얼굴 비율: 앱 화면에 보이는 3D 얼굴이 사진과 같다(턱이 짧거나 좁아지지 않는다)', () => {
  const d = (a, i, j) => Math.hypot(a[i][0] - a[j][0], a[i][1] - a[j][1]), unit = a => (d(a, 33, 263) + d(a, 133, 362)) / 2;
  for (const i of [ME, { sex: 'F', age: 32, cm: 162, kg: 56, pbf: 27 }, { sex: 'M', age: 9, cm: 134, kg: 31, pbf: 17 }]) {
    const m = man(i), f = fitHead(m.P, m.head, [ids('eyeL'), ids('eyeR')], L0), see = lens(f.eye, f.eye[2]), S = f.marks.map(p => see(...p));
    for (const [n, a, b, e] of [['광대 폭', 234, 454, .03], ['볼 폭', 132, 361, .03], ['턱 모서리 폭', 172, 397, .03], ['턱 끝 폭', 149, 378, .045], ['입에서 턱', 17, 152, .08], ['이마에서 턱', 10, 152, .035], ['코 길이', 168, 2, .04]]) near(d(S, a, b) / unit(S) / (d(L0, a, b) / unit(L0)), 1, e, `${i.age}살 ${n}`); // 견본 얼굴은 4도쯤 숙이고 있어서 턱만 조금 더 넉넉히 본다
  }
});
test('목 이음새: 얼굴 모양을 바꿔도 목 아래에 턱이 지지 않는다', () => {
  for (const i of [ME, { sex: 'F', age: 32, cm: 162, kg: 56, pbf: 27 }, { sex: 'F', age: 50, cm: 158, kg: 98, pbf: 46 }]) {
    const m = man(i), was = m.P.slice(), own = new Uint8Array(B.N); for (const v of m.head) own[v] = 1; fitHead(m.P, m.head, [ids('eyeL'), ids('eyeR')], L0, hemOf(was, bodyIdx, own, m.crown - 4.2));
    const go = v => [0, 1, 2].map(k => m.P[v * 3 + k] - was[v * 3 + k]); let gap = 0, all = 0; for (let k = 0; k < bodyIdx.length; k += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const u = bodyIdx[k + a], v = bodyIdx[k + b]; if (own[u] === own[v]) continue; all++; const p = go(u), q = go(v); gap = Math.max(gap, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])) }
    assert.ok(all > 40 && gap < .04, `${i.sex} ${i.kg}kg 이음새에서 어긋난 거리 ${gap.toFixed(3)}`); let low = 0; for (let v = 0; v < B.N; v++) if (was[v * 3 + 1] < m.crown - 4.3) low = Math.max(low, Math.hypot(...go(v))); assert.equal(low, 0, '가슴 아래는 그대로');
  }
});
test('입: 이를 보이고 웃는 사진에서도 입술 틈으로 입 안쪽이 비치지 않는다', () => {
  const open = [[14, 1], [87, .95], [317, .95], [178, .8], [402, .8], [88, .5], [318, .5], [17, 1], [84, .95], [314, .95], [181, .7], [405, .7]], L = L0.map(p => p.slice()); for (const [i, k] of open) L[i][1] += .02 * k;
  const m = man(ME), base = B.base, bh = ids('body').filter(v => B.region.hard[v * 6 + 5] && base[v * 3 + 1] > B.region.J.neck[1]), inner = inMouth(base, normals(B, base), bh, jc(base, 'mouth')); assert.ok(inner.length > 200);
  const f = fitHead(m.P, m.head, [ids('eyeL'), ids('eyeR')], L); seal(m.P, inner, f.marks); assert.ok(m.P.every(Number.isFinite)); const Q = f.marks, P = m.P, tri = [];
  for (let k = 0; k < bodyIdx.length; k += 3) { const t = [bodyIdx[k], bodyIdx[k + 1], bodyIdx[k + 2]]; if (t.every(v => Math.abs(P[v * 3] - Q[13][0]) < .6 && Math.abs(P[v * 3 + 1] - Q[13][1]) < .4 && P[v * 3 + 2] > .1)) tri.push(t) }
  const front = (x, y) => { let z = -9; for (const [a, b, c] of tri) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = [a, b, c].flatMap(v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (D < 1e-9) continue; const s = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D, t = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D; if (s >= 0 && t >= 0 && s + t <= 1) z = Math.max(z, az + (bz - az) * s + (cz - az) * t) } return z };
  for (const u of [.15, .3, .5, .7, .85]) { const x = Q[78][0] + (Q[308][0] - Q[78][0]) * u, y0 = (Q[13][1] + Q[14][1]) / 2; for (let y = y0 - .12; y < y0 + .12; y += .003) assert.ok(front(x, y) > Q[78][2] - .2, `입 ${u} 자리, 높이 ${(y - y0).toFixed(3)}: 깊이 ${front(x, y).toFixed(2)}`) }
});
test('얼굴 모양: 머리 말고 다른 곳은 건드리지 않는다', () => {
  const m = man(ME), was = m.P.slice(); fitHead(m.P, m.head, [ids('eyeL'), ids('eyeR')], L0); const own = new Set([...m.head, ...ids('eyeL'), ...ids('eyeR')]); for (let i = 0; i < B.N; i++) if (!own.has(i)) for (let k = 0; k < 3; k++) assert.equal(m.P[i * 3 + k], was[i * 3 + k]);
});
test('사진 다듬기: 얼굴 가운데는 진하고 배경은 투명, 밝은 피부와 어두운 피부 모두 정상', () => {
  for (const skin of [[240, 205, 185], SKIN, [95, 62, 48]]) { const { px } = photo({ skin, hair: null }), r = layers(px, N, L0, null); assert.equal(r.hair, null); assert.ok(at(r.skin, ...L0[4])[3] > 250, '코'); assert.equal(at(r.skin, .02, .02)[3], 0); assert.ok(r.tone.skin.every(v => v > 40 && v < 256)); const c = at(r.skin, ...L0[4]); near(lum(...c), lum(...r.tone.skin), 12, '코 색') }
});
test('피부색: 평범한 조명이면 사진 그대로, 색 조명이면 실제 살색 쪽으로 되돌린다', () => {
  const tone = skin => layers(photo({ skin, hair: null }).px, N, L0, null).tone.skin, hue = c => c.map(v => v / lum(...c)), off = (a, b) => Math.hypot(...hue(a).map((v, k) => v - hue(b)[k]));
  for (const skin of [[200, 153, 136], [225, 190, 165], [160, 118, 92]]) { const t = tone(skin); assert.ok(off(t, skin) < .03, `${skin} → ${t.map(Math.round)}`); near(lum(...t), lum(...skin), 6, '밝기') }
  const deep = tone([110, 74, 56]); assert.ok(off(deep, [110, 74, 56]) < .05 && lum(...deep) < 130, '어두운 피부를 희게 만들지 않는다 ' + deep.map(Math.round));
  for (const k of [[1.2, .85, .45], [.95, .85, 1.25]]) { const lit = SKIN.map((v, i) => Math.min(255, v * k[i])), t = tone(lit); assert.ok(off(t, SKIN) < off(lit, SKIN) * .65, `조명 ${k}: ${off(lit, SKIN).toFixed(2)} → ${off(t, SKIN).toFixed(2)}`) }
});
test('사진 다듬기: 머리카락과 살을 나눈다', () => {
  const { px, seg } = photo(), r = layers(px, N, L0, seg); assert.ok(at(r.hair, .5, .25)[3] > 240, '앞머리'); assert.ok(at(r.hair, ...L0[4])[3] < 20, '코'); near(lum(...r.tone.hair), lum(...HAIR), 12, '머리색'); assert.ok(r.skin.every(Number.isFinite) && r.ha.every(v => v >= 0 && v <= 1));
});
test('사진 다듬기: 볼을 가린 머리카락과 옆얼굴의 빛 반사는 둘레 살로 메운다', () => {
  const lock = { c: HAIR, hair: true }, { px, seg } = photo({ extra: (u, v, f) => f && Math.abs(u - .6) < .025 && Math.abs(v - .62) < .06 ? lock : null }), a = layers(px, N, L0, seg); near(lum(...at(a.skin, .6, .62)), lum(...a.tone.skin), 22, '볼');
  const g = photo({ extra: (u, v, f) => f && u < .345 && Math.abs(v - .55) < .05 ? { c: [250, 246, 240] } : null }), b = layers(g.px, N, L0, g.seg); near(lum(...at(b.skin, .34, .55)), lum(...b.tone.skin), 22, '관자놀이');
});
test('사진 다듬기: 앞머리에 가려진 눈썹은 반대쪽에 보이는 눈썹을 옮겨 채운다', () => {
  const [bl, br] = [BROW_L, BROW_R].map(ids => raster(ids.map(i => [L0[i][0] * N, L0[i][1] * N]), N, N)), dark = (r, m) => { let s = 0, n = 0; for (let i = 0; i < N * N; i++) if (m[i]) { s += lum(...r.tone.skin) - lum(...r.skin.slice(i * 4, i * 4 + 3)); n++ } return s / n }; // 눈썹 자리가 살색보다 어두운 정도
  for (const side of [1, -1]) { // 앞머리가 한쪽 눈썹까지 덮었다
    const { px, seg } = photo({ extra: (u, v, f) => { if (!f || v > .485) return null; const i = (v * N | 0) * N + (u * N | 0); return (u - .5) * side < -.02 ? { c: HAIR, hair: true } : { c: bl[i] || br[i] ? [70, 50, 42] : SKIN, hair: false } } }), r = layers(px, N, L0, seg), a = dark(r, bl), b = dark(r, br);
    assert.ok(a > 15 && b > 15, `왼쪽 ${a.toFixed(0)} 오른쪽 ${b.toFixed(0)}`); near(a, b, Math.max(a, b) * .5, '양쪽 눈썹의 진하기');
  }
  const { px, seg } = photo({ extra: (u, v, f) => f && v < .485 ? { c: HAIR, hair: true } : null }), r = layers(px, N, L0, seg); near(dark(r, bl), 0, 25, '둘 다 가려지면 살색');
});
test('앞을 보는 정도: 정면은 1에 가깝고, 돌리면 작아진다', () => {
  const c = L0[1], turn = t => L0.map(([x, y, z]) => [c[0] + (x - c[0]) * Math.cos(t) + (z - c[2]) * Math.sin(t), y, (z - c[2]) * Math.cos(t) - (x - c[0]) * Math.sin(t)]), f = [0, .15, .3, .45].map(t => facing(turn(t))); assert.ok(f[0] > .9, '정면 ' + f[0]); for (let i = 1; i < f.length; i++) assert.ok(f[i] < f[i - 1] - .05, f.join());
});
test('빈 곳 메우기: 아는 색만으로 채우고 아는 곳은 그대로', () => { const w = new Float32Array(64), c = new Float32Array(64); w[0] = 1; c[0] = 80; w[63] = 1; c[63] = 120; const [o] = heal([c], w, 8, 8); near(o[0], 80, .01); near(o[63], 120, .01); assert.ok(o.every(v => v >= 79.9 && v <= 120.1)) });

const LONG = (u, v, face) => !face && Math.abs(u - .5) < .3 && Math.abs(u - .5) > .16 && v > .4 && v < .95 ? { c: HAIR, hair: true } : null;
const dress = (extra, tweak) => {
  const m = man(ME), f = fitHead(m.P, m.head, [ids('eyeL'), ids('eyeR')], L0), { px, seg } = photo({ extra }); tweak?.(seg); const r = layers(px, N, L0, seg), eyeY = (m.eL[1] + m.eR[1]) / 2, map = { n: N, ha: r.ha, raw: r.raw, out: [0, 0, 0, 0], ears: r.ears }, ear = i => isEar(B.base, i), lobe = () => { const y = [...new Set(m.tri)].filter(i => ear(i) > 1).map(i => m.P[i * 3 + 1]); return Math.max(...y) - Math.min(...y) }, ear0 = lobe(), was = m.crown;
  const crown = fitSkull(m.P, m.tri, ear, { crown: m.crown, eyeY, mouth: m.mouth, top: f.marks[10][1], eye: f.eye, proj: f.proj, map }); return { m, f, r, was, crown, eyeY, ears: [ear0, lobe()], h: photoHair(m.P, m.tri, ear, { crown, eyeY, mouth: m.mouth, eye: f.eye, proj: f.proj, map }) };
};
// 짧은 머리 사진: 눈썹 아래 옆쪽은 배경. more: 그 위에 더 그릴 것
const FW = L0[454][0] - L0[234][0], EYE = (L0[33][1] + L0[263][1]) / 2, short = more => (u, v, face) => more?.(u, v, face) || (!face && v > EYE - .1 * FW ? { c: [150, 165, 175], hair: null } : null);
test('사진 머리카락: 정수리를 덮고 눈앞은 가리지 않는다', () => {
  const { m, h, r, was, crown, eyeY } = dress(); assert.ok(h.pos.every(Number.isFinite) && h.uv.every(Number.isFinite)); assert.ok(h.idx.length > 3000 && h.idx.every(i => i < h.pos.length / 3)); assert.ok(crown <= was + .01 && crown > eyeY + (was - eyeY) * .75, `정수리 ${was} → ${crown}`);
  let top = -1e9, hit = 0; for (let i = 0; i < h.pos.length / 3; i++) { const [x, y, z] = h.pos.slice(i * 3, i * 3 + 3); top = Math.max(top, y); const [u, v, , w] = h.hc.slice(i * 4, i * 4 + 4), a = u > 0 && v > 0 && u < 1 && v < 1 ? r.ha[(v * N | 0) * N + (u * N | 0)] : 1; if (w > .5 && a > .6 && z > m.eL[2] && Math.abs(x) < Math.abs(m.eL[0]) && y < eyeY + .1) hit++ }
  assert.ok(top > crown, '정수리 위'); assert.equal(hit, 0, '눈 앞을 가린 점'); assert.equal(h.long, false); assert.ok(h.under(0, crown - .05, h.center[2]) > .9, '두피는 머리색');
});
test('사진 머리카락: 바깥 둘레가 사진 속 머리카락 둘레와 겹친다', () => {
  const { h } = dress(), far = new Array(13).fill(0); for (const i of new Set(h.idx)) { const u = (h.hc[i * 4] - .5) / .25, v = (.47 - h.hc[i * 4 + 1]) / .3, k = Math.round(Math.atan2(u, v) / Math.PI * 18 + 6); if (k >= 0 && k <= 12) far[k] = Math.max(far[k], Math.hypot(u, v)) } // 시험 사진의 머리카락은 타원이라 둘레에서 1이 된다
  far.forEach((r, k) => near(r, 1, .07, `${(k - 6) * 10}도 둘레`));
});
test('사진 머리카락: 뒤쪽 배경의 흐릿하게 어두운 물건은 머리카락으로 치지 않는다', () => {
  const side = t => { const { h } = dress(null, t); let r = 0; for (const i of new Set(h.idx)) { const u = (h.hc[i * 4] - .5) / .25, v = (.47 - h.hc[i * 4 + 1]) / .3; if (u > .5 && Math.abs(v) < .5) r = Math.max(r, Math.hypot(u, v)) } return r };
  const plain = side(), blur = side(seg => { for (let y = N * .3 | 0; y < N * .6; y++) for (let x = N * .77 | 0; x < N * .85; x++) seg.hair[y * N + x] = 140 }); near(blur, plain, .04, '배경이 있어도 둘레가 그대로');
});
test('구레나룻: 귀 앞의 가는 검은 자국(이어폰, 그늘)은 지우고 머리카락과 긴 머리는 남긴다', () => {
  const read = (r, u, v) => r.ha[(v * N | 0) * N + (u * N | 0)], c = Math.round(L0[454][0] * N) - 3, x = (c + 1) / N, line = short((u, v) => Math.abs(u * N + .01 - c - .5) < 1 && v > EYE - .12 * FW && v < EYE + .22 * FW ? { c: [18, 18, 20], hair: true } : null), { r } = dress(line);
  for (const t of [.08, .14, .2]) assert.ok(read(r, x, EYE + t * FW) < .3, `이어폰 자리 ${t}: ${read(r, x, EYE + t * FW).toFixed(2)}`); assert.ok(read(r, .5, .25) > .9, '정수리 머리카락'); assert.ok(read(r, x, EYE - .4 * FW) > .8, '관자놀이 위 머리카락');
  const l = dress(LONG).r; for (const v of [.5, .6, .7]) assert.ok(read(l, .5 + .22, v) > .9, '긴 머리 ' + v);
});
test('구레나룻: 사진에서 얼굴 끝에 가늘게 붙어 보여도 눈 옆이 아니라 귀 앞에 그린다', () => {
  const strip = (u, v) => { const k = Math.abs(u - .5) - (L0[454][0] - .5); return k > -.055 * FW && k < .05 * FW && v < EYE + .12 * FW && v > EYE - .4 * FW ? { c: HAIR, hair: true } : null }, { m, h, r, eyeY } = dress(short(strip)), H = m.crown - eyeY;
  for (const s of [-1, 1]) { let far = -9; for (const i of new Set(h.idx)) { const [x, y, z] = h.pos.slice(i * 3, i * 3 + 3), [u, v, , w] = h.hc.slice(i * 4, i * 4 + 4); if (x * s > 0 && y < eyeY + .02 * H && y > eyeY - .2 * H && w * r.ha[(v * N | 0) * N + (u * N | 0)] + (1 - w) * (h.uv[i * 3 + 2] > 0 ? 1 : 0) > .5) far = Math.max(far, (z - h.ear[s].z1) / H) }
    assert.ok(far < .2, `귀 앞에서 눈 쪽으로 ${far.toFixed(2)} (눈까지 ${((m.eL[2] - h.ear[s].z1) / H).toFixed(2)})`) }
});
test('사진 다듬기: 얼굴 옆쪽의 어두운 얼룩은 옅어지고, 앞쪽 그늘은 사진대로 남는다', () => {
  const q = L0[454][0] - .5, v0 = EYE + .3 * FW, left = l => { const { px, seg } = photo({ extra: (u, v, face) => face && Math.hypot(u - .5 - q * l, v - v0) < .07 * FW ? { c: SKIN.map((c, k) => c * [.72, .7, .82][k]), hair: false } : null }), r = layers(px, N, L0, seg); return lum(...at(r.skin, .5 + q * l, v0)) / lum(...at(r.skin, .5 - q * l, v0)) };
  assert.ok(left(.8) > .8, `옆 ${left(.8)}`); near(left(.3), .72, .05, '앞');
});
test('귀: 사진에서 보이는 높이에 맞춰 3D 귀의 길이도 달라진다', () => {
  const T = anchors(L0)[2][1] - EYE, wear = (top, low) => dress(short((u, v, face) => !face && Math.abs(u - .5) < FW * .66 && v > EYE + top * T && v < EYE + low * T ? { c: SKIN, hair: false } : null)), none = dress(short()), big = wear(-.15, .6), small = wear(-.02, .5);
  assert.deepEqual(none.r.ears, [null, null], '안 보이는 귀는 재지 않는다'); near(none.ears[1], none.ears[0], 1e-9, '귀가 안 보이면 그대로'); for (const [w, t, l] of [[big, -.15, .6], [small, -.02, .5]]) for (const e of w.r.ears) { assert.ok(e, '귀를 찾음'); near(e[0][1], EYE + t * T, .02, '귀 위'); near(e[1][1], EYE + l * T, .02, '귀 아래') }
  assert.ok(small.ears[1] < big.ears[1] * .93 && small.ears[1] >= small.ears[0] * .75, [none, small, big].map(w => w.ears[1].toFixed(3)).join()); assert.ok(small.h.ear[1].y1 < big.h.ear[1].y1, '귀 위로 머리카락이 더 내려온다');
});
test('사진 머리카락: 긴 머리여도 볼과 턱은 살색', () => {
  const { h, m, f, eyeY } = dress(LONG); assert.equal(h.long, true); for (const i of [152, 148, 377, 172, 397, 205, 425]) { const [x, y, z] = f.marks[i]; assert.ok(h.under(x, y, z) < .25, `점 ${i} ${h.under(x, y, z)}`) } let low = 1e9; for (let i = 1; i < h.pos.length; i += 3) low = Math.min(low, h.pos[i]); assert.ok(low < m.mouth[1], '입보다 아래까지');
});

test('팔 내리기는 되돌릴 수 있다', () => { const P = man(ME).P, A = P.slice(), c = shoulders(B, A), D = lowerArms(B, P.slice(), 31), U = lowerArms(B, D.slice(), -31, c); let e = 0; for (let i = 0; i < P.length; i++) e = Math.max(e, Math.abs(U[i] - A[i])); assert.ok(e < .02, '되돌린 뒤 어긋남 ' + e) });
test('옷: 살 밖에 있고, 촘촘하게 나눠도 자리와 색이 그대로', () => {
  for (const [i, minor] of [[ME, false], [{ sex: 'F', age: 45, cm: 160, kg: 85, pbf: 42 }, false], [{ sex: 'M', age: 9, cm: 133, kg: 30, pbf: 18 }, true]]) {
    const A = solveBody(B, bodyShape(i, body(i))).P.slice(), P = lowerArms(B, A.slice(), 31), n = normals(B, P), S = B.region.skin, c = {}; for (const k in B.joints) c[k] = jc(A, k);
    const flat = flatten(B, A, k => c[k]), cf = edge(B.region.J, minor), f = v => cf(flat[v * 3], flat[v * 3 + 1], flat[v * 3 + 2], S[v * 6 + 1] + S[v * 6 + 2]), list = tailor(B, P, n, f); assert.ok(P.every(Number.isFinite)); assert.ok(list.length > 500);
    const F = finer(B), Q = refine(F, P, 3), one = refine(F, new Float32Array(B.N).fill(1), 1); assert.equal(F.idx.length, B.parts.tights[1] * 4); assert.ok(one.every(v => Math.abs(v - 1) < 1e-4)); assert.ok(F.idx.every(v => v < F.n)); const r = a => [Math.min(...a), Math.max(...a)], ys = v => v.filter((_, k) => k % 3 === 1), a = r(ys(Q)), b = r(list.map(v => P[v * 3 + 1])); near(a[0], b[0], .05); near(a[1], b[1], .05);
  }
});
test('옷 경계: 가슴은 옷 안, 얼굴·손은 옷 밖', () => { const { J } = B.region; for (const minor of [false, true]) { const f = edge(J, minor); assert.ok(f(0, J.neck[1] - 3, 1, 0) > .3); assert.ok(f(0, J.neck[1] + 1, .5, 0) < 0); const h = J['l-hand']; assert.ok(f(h[0], h[1], h[2], 1) < 0) } });
test('몸통 옆구리를 팔로 잘못 나누지 않는다', () => {
  // 팔로 나뉜 점은 팔 가운데에서 바깥을 본다. 거꾸로 팔 쪽을 보고 있으면 옆구리다
  const n = normals(B, B.base), { J, hard } = B.region, P = B.base; for (const [part, most] of [['body', 20], ['tights', 12]]) { let bad = 0, all = 0; for (const i of ids(part)) { const s = P[i * 3] >= 0 ? 'l' : 'r'; if (!hard[i * 6 + (s === 'l' ? 1 : 2)]) continue; all++; const a = J[s + '-shoulder'], b = J[s + '-elbow'], v = b.map((q, k) => q - a[k]), t = v.reduce((m, q, k) => m + (P[i * 3 + k] - a[k]) * q, 0) / v.reduce((m, q) => m + q * q, 0); if (t > 1) continue; const o = v.map((q, k) => P[i * 3 + k] - a[k] - Math.max(0, t) * q), d = Math.hypot(...o); if (o.reduce((m, q, k) => m + q * n[i * 3 + k], 0) / d < -.1) bad++ } assert.ok(all > 100 && bad <= most, `${part}: 팔 ${all}개 가운데 잘못 ${bad}개`) }
});

test('저장한 얼굴: 새 모양은 그대로, 망가진 값은 버린다', () => {
  const jpg = 'data:image/jpeg;base64,/9j/AAAA', L = BASE.map(v => v * 10), f = { v: 2, img: jpg, n: 384, L, seg: jpg, out: [0, 12, 0, 0], pic: jpg, w: 210, old: false, skin: '#d1a48e', hair: '#25211e', style: 'auto' }, o = clean({ face: f });
  assert.deepEqual(clean(JSON.parse(JSON.stringify(o))).face, o.face); assert.equal(o.face.L.length, 1404); assert.equal(o.face.seg, jpg);
  assert.equal(clean({ face: { ...f, L: L.slice(3) } }).face.L, undefined); assert.equal(clean({ face: { ...f, L: L.map((v, i) => i ? v : NaN) } }).face.L, undefined); assert.equal(clean({ face: { ...f, n: 9e9 } }).face.L, undefined);
  assert.equal(clean({ face: { ...f, seg: 'javascript:1', pic: '"><img src=x>' } }).face.seg, ''); assert.equal(clean({ face: { ...f, pic: '"><img src=x>' } }).face.pic, ''); assert.equal(clean({ face: { ...f, img: jpg + 'A'.repeat(1e6) } }).face, null); assert.equal(clean({ face: { ...f, skin: 'red;x', style: 'mohawk' } }).face.style, 'auto');
  const v1 = clean({ face: { img: jpg, pts: Array(136).fill(500), skin: '#c39679', hair: '', style: 'bob' } }).face; assert.equal(v1.pts.length, 136); assert.equal(v1.style, 'bob');
});
test('얼굴 찾기 파일: 이름·크기가 코드와 같고 풀린다', () => {
  const src = fs.readFileSync(new URL('../src/engine.js', import.meta.url), 'utf8'), list = [...src.matchAll(/\['([\w.-]+\.gz)', (\d+), (\d+)\]/g)]; assert.equal(list.length, 4); let sum = 0;
  for (const [, name, size, full] of list) { const b = fs.readFileSync(new URL('../face/' + name, import.meta.url)); assert.equal(b.length, +size, name); assert.equal(gunzipSync(b).length, +full, name); sum += b.length } assert.ok(sum < 10.5e6, '받는 크기 ' + sum);
});

/* 1.10.0: 작은 얼굴 또렷하게, 실제 머리카락 가닥, 둥근 윤곽 */
test('또렷하게 키우기: 신경망 계산이 정의대로 곱하고 더한 값과 같고, 망가진 파일은 알아챈다', async () => {
  let q = 7; const rnd = () => (q = q * 16807 % 2147483647) / 1073741823.5 - 1, spec = [[3, 16, 1], [16, 48, 0]], bin = [Buffer.from('CLR1')], u32 = v => { const b = Buffer.alloc(4); b.writeUInt32LE(v); bin.push(b) }, f32 = a => { bin.push(Buffer.from(Float32Array.from(a).buffer)); return a };
  u32(spec.length); spec.flat().forEach(u32); const T = spec.map(([ci, co, act]) => ({ ci, co, m: f32(Array.from({ length: co }, () => .001 + .0004 * rnd())), b: f32(Array.from({ length: co }, () => .1 * rnd())), s: act ? f32(Array.from({ length: co }, () => .3 * rnd())) : null })); for (const t of T) { t.w = Int8Array.from({ length: t.ci * t.co * 9 }, () => 127 * rnd()); bin.push(Buffer.from(t.w.buffer)) }
  const raw = new Uint8Array(Buffer.concat(bin)), W = 7, H = 5, rgb = Float32Array.from({ length: W * H * 3 }, () => .5 + .5 * rnd()), out = await (await clearer(raw))(rgb, W, H); let x = rgb;
  for (const { ci, co, m, b, s, w } of T) { const y = new Float32Array(W * H * co); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let o = 0; o < co; o++) { let v = b[o]; for (let c = 0; c < ci; c++) for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) { const Y = j + dy - 1, X = i + dx - 1; if (Y >= 0 && X >= 0 && Y < H && X < W) v += x[(Y * W + X) * ci + c] * w[((o * ci + c) * 3 + dy) * 3 + dx] * m[o] } y[(j * W + i) * co + o] = s && v <= 0 ? v * s[o] : v } x = y }
  assert.equal(out.length, W * H * 64); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let c = 0; c < 3; c++) for (let k = 0; k < 16; k++) near(out[((j * 4 + (k >> 2)) * W * 4 + i * 4 + (k & 3)) * 4 + c], Math.min(255, Math.max(0, (rgb[(j * W + i) * 3 + c] + x[(j * W + i) * 48 + c * 16 + k]) * 255)), .6, `${i},${j}`);
  assert.throws(() => parse(new Uint8Array(64))); const real = parse(gunzipSync(fs.readFileSync(new URL('../face/clear-1.bin.gz', import.meta.url)))); assert.equal(real.length, 34); assert.ok(real.every(l => l.w.length === l.ci * l.co * 9 && l.m.every(Number.isFinite) && l.b.every(Number.isFinite)));
});
test('또렷하게 키우기: 조각은 그림을 빈틈없이 한 번씩만 맡고, 둘레를 넉넉히 읽는다', () => {
  for (const [W, H] of [[101, 77], [40, 200], [8, 8]]) { const n = new Uint8Array(W * H); for (const t of tiles(W, H, 2, 2)) { for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) n[(t.y + y) * W + t.x + x]++; assert.ok(t.X === Math.max(0, t.x - 14) && t.Y === Math.max(0, t.y - 14) && t.X + t.W === Math.min(W, t.x + t.w + 14) && t.Y + t.H === Math.min(H, t.y + t.h + 14)) } assert.ok(n.every(v => v === 1), `${W}×${H}`) }
});
test('머릿결 읽기: 비스듬한 결의 방향을 찾고, 머리카락이 없으면 비워 둔다', () => {
  const M = 256, one = new Float32Array(M * M).fill(1); for (const deg of [20, 75, 130]) { const a = deg * Math.PI / 180, Y = Float32Array.from(one, (_, i) => 60 + 30 * Math.sin(((i / M | 0) * Math.cos(a) - i % M * Math.sin(a)) * 1.1)), f = comb(Y, one, M, 100), o = (f.n / 2 | 0) * f.n + (f.n / 2 | 0), t = (Math.atan2(f.s[o], f.c[o]) * 90 / Math.PI + 180) % 180; near(t, deg, 4, '결 방향'); assert.ok(Math.hypot(f.s[o], f.c[o]) > .8, '뚜렷한 정도') }
  assert.equal(comb(new Float32Array(M * M).fill(90), new Float32Array(M * M), M, 100), null);
});
test('머리카락 가닥: 늘 같은 자리에 정상인 값으로 심고, 눈과 볼 앞은 가리지 않는다', () => {
  for (const [name, x] of [['짧은 머리', short()], ['긴 머리', LONG]]) {
    const { m, h, r, crown, eyeY } = dress(x), H = crown - eyeY, map = { n: N, ha: r.ha, flow: r.flow }, go = () => fibers(h, map, { data: r.hair, w: N }, { dark: r.tone.dark, light: r.tone.light }, H), a = go(), b = go(); assert.ok(r.flow, name + ' 결');
    assert.equal(a.pos.length, ROWS * PTS * 4); assert.ok(a.pos.every(Number.isFinite), name); assert.deepEqual(a.pos, b.pos); assert.deepEqual(a.col, b.col);
    let seen = 0, hit = 0, far = 0; for (let i = 0; i < ROWS; i++) { let w = 0; for (let k = 0; k < PTS; k++) { const [X, Y, Z, half] = a.pos.subarray((i * PTS + k) * 4, (i * PTS + k) * 4 + 4); w = Math.max(w, half); if (half > .0006 * H) { if (Z > m.eL[2] - .1 && Math.abs(X) < Math.abs(m.eL[0]) * 1.2 && Y < eyeY + .1 * H && Y > m.mouth[1]) hit++; far = Math.max(far, Math.hypot(X - h.center[0], Z - h.center[2]) / H) } } if (w > 0) seen++ }
    assert.ok(seen > ROWS * .6, `${name}: 보이는 가닥 ${seen}`); assert.equal(hit, 0, name + ': 눈앞을 가린 마디'); assert.ok(far < 3.2, `${name}: 머리에서 너무 먼 가닥 ${far.toFixed(2)}`);
  }
});
test('이마와 머리카락 경계: 사진에서 서서히 어두워지면 3D에서도 서서히 바뀐다', () => {
  const M = 384, steps = wide => { const { px, seg } = photo({ N: M, extra: (u, v) => { const t = (v - .41) / wide + .5; return Math.abs(u - .5) < .2 && v > .3 && v < .5 ? { c: SKIN.map((c, k) => HAIR[k] + (c - HAIR[k]) * Math.min(1, Math.max(0, t))), hair: t < .5 } : null } }), { ha } = layers(px, M, L0, seg), a = Array.from({ length: M }, (_, y) => ha[y * M + M / 2]); assert.ok(a[M * .3 | 0] > .97 && a[M * .5 | 0] < .03, '머리카락 안쪽과 이마는 분명하게'); return a.filter((v, y) => y > .3 * M && y < .5 * M && v > .08 && v < .92).length };
  const a = steps(.09), b = steps(.001); assert.ok(a > b * 1.4, `중간 단계 ${b}칸 → ${a}칸`);
});
test('눈동자: 붉게 찍힌 어두운 눈은 갈색으로, 원래 갈색 눈과 흰자는 그대로', () => {
  const c = EYE_L.reduce((s, i) => [s[0] + L0[i][0] / EYE_L.length, s[1] + L0[i][1] / EYE_L.length], [0, 0]), eye = col => { const { px, seg } = photo({ extra: (u, v) => Math.hypot(u - c[0], v - c[1]) < .02 ? { c: col, hair: false } : null }), s = layers(px, N, L0, seg).skin; return at(s, ...c) }, red = p => p[0] / lum(...p);
  assert.ok(red(eye([78, 22, 26])) < 1.5 && red([78, 22, 26]) > 1.9, '붉은 눈 ' + red(eye([78, 22, 26]))); for (const k of [[62, 46, 36], [225, 215, 210]]) { const o = eye(k); near(red(o), red(k), .08, '그대로 ' + k) }
});
test('둥근 윤곽: 원래 점은 그대로 두고 머리·귀·목만 잘게 나누며, 틈이 없고 덜 각진다', () => {
  const ny = B.region.J.neck[1], T = roundPlan(bodyIdx, B.base, B.N, i => B.base[i * 3 + 1] > ny - 1.3 && Math.abs(B.base[i * 3]) < 2.4);
  const border = I => { const e = new Map(); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3], q = Math.min(a, b) * 1e6 + Math.max(a, b); e.set(q, (e.get(q) || 0) + 1) } return [...e.values()].filter(v => v === 1).length }, bend = (P, I) => { const F = new Map(); let s = 0, n = 0; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map(i => P.subarray(i * 3, i * 3 + 3)); if (a[1] < ny + .3) continue; const u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => c[k] - a[k]), N0 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N0) || 1; for (let k = 0; k < 3; k++) { const x = I[t + k], y = I[t + (k + 1) % 3], q = Math.min(x, y) * 1e6 + Math.max(x, y), w = F.get(q); if (w) { const d = Math.min(1, w.reduce((r, z, j) => r + z * N0[j] / l, 0)); s += Math.acos(d); n++ } else F.set(q, N0.map(z => z / l)) } } return s / n };
  assert.ok(T.n > B.N + 2000 && T.n < B.N + 12000, '나눈 점 ' + (T.n - B.N)); assert.ok(T.idx.every(i => i < T.n)); assert.equal(border(T.idx), border(bodyIdx), '벌어진 틈');
  for (const i of [ME, { sex: 'F', age: 50, cm: 158, kg: 98, pbf: 46 }, { sex: 'M', age: 9, cm: 134, kg: 31, pbf: 17 }]) { const { P } = man(i), [Q, D] = roundPlace(T, P, normals(B, P)); assert.equal(Q.length, T.n * 3); assert.ok(Q.every(Number.isFinite) && D.every(Number.isFinite)); assert.deepEqual(Q.slice(0, B.N * 3), P.slice(0, B.N * 3)); const a = bend(P, bodyIdx), b = bend(Q, T.idx); assert.ok(b < a * .75, `각진 정도 ${a.toFixed(3)} → ${b.toFixed(3)}`) }
  const v = roundValue(T, Float32Array.from({ length: B.N }, (_, i) => i % 7), 1); assert.equal(v.length, T.n); assert.ok(v.every(x => x >= 0 && x <= 6));
});
test('사진 가장자리: 사진과 맞닿은 점은 모두 제자리 사진 좌표를 갖는다(목에 네모난 선이 생기지 않게)', () => {
  const { P, head } = man(ME), top = Math.max(...head.map(i => P[i * 3 + 1])), at = i => [.5 + P[i * 3] * .1, .1 + (top - P[i * 3 + 1]) * .1], C = new Float32Array(B.N * 4);
  for (const i of head) if (P[i * 3 + 2] > .6 && P[i * 3 + 1] > top - 2.3) C.set([...at(i), .7, 1], i * 4);
  // 사진을 입히는 삼각형에서 사진 좌표가 한 번에 건너뛰는 가장 큰 거리
  const jump = () => { let m = 0; for (let t = 0; t < bodyIdx.length; t += 3) { const q = [0, 1, 2].map(k => bodyIdx[t + k]); if (q.some(i => C[i * 4 + 2])) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) m = Math.max(m, Math.hypot(C[q[a] * 4] - C[q[b] * 4], C[q[a] * 4 + 1] - C[q[b] * 4 + 1])) } return m };
  const was = C.slice(), before = jump(); assert.ok(before > .4, `고치기 전 ${before}`); rim(C, bodyIdx, at); assert.ok(jump() < .08, `고친 뒤 ${jump()}`);
  let edge = 0; for (let i = 0; i < B.N; i++) { if (was[i * 4 + 2]) assert.deepEqual(C.slice(i * 4, i * 4 + 4), was.slice(i * 4, i * 4 + 4)); else { assert.equal(C[i * 4 + 2], 0); if (C[i * 4 + 3]) edge++ } } assert.ok(edge > 20 && edge < 600, `맞닿은 점 ${edge}개`);
});
