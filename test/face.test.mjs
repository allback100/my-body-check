// 1.9.0: 사진 얼굴(점 468개·머리카락)을 3D 머리에 입히는 계산, 옷 다듬기, 저장 모양
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import b64 from '../src/data/body.b64.js';
import BASE from '../src/data/face-base.js';
import { loadBody, solveBody, lowerArms, shoulders, normals } from '../src/mesh.js';
import { body, bodyShape } from '../src/calc.js';
import { anchors, affine, facing, marks, pose, fitHead, OVAL, EYE_L, EYE_R, LIPS, BROW_L, BROW_R } from '../src/head.js';
import { layers, raster, heal, lum } from '../src/photo.js';
import { photoHair, fitSkull, isEar } from '../src/hairfit.js';
import { tailor, finer, refine, flatten, edge } from '../src/wear.js';
import { clean } from '../src/state.js';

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
function photo({ skin = SKIN, hair = HAIR, extra } = {}) {
  const px = new Uint8ClampedArray(N * N * 4), seg = { n: N, hair: new Uint8Array(N * N), skin: new Uint8Array(N * N) }, face = raster(OVAL.map(i => [L0[i][0] * N, L0[i][1] * N]), N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, cap = ((x / N - .5) / .25) ** 2 + ((y / N - .47) / .3) ** 2 < 1 && y / N < .62, brow = y / N < .43; let c = [150, 165, 175];
    if (cap && hair) { c = hair; seg.hair[i] = 255 } if (face[i] && !(brow && hair)) { c = skin; seg.hair[i] = 0; seg.skin[i] = 255 }
    const e = extra?.(x / N, y / N, face[i]); if (e) { c = e.c; if (e.hair !== undefined) { seg.hair[i] = e.hair ? 255 : 0; seg.skin[i] = e.hair ? 0 : 255 } } px.set([...c, 255], i * 4);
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
test('얼굴 모양: 머리 말고 다른 곳은 건드리지 않는다', () => {
  const m = man(ME), was = m.P.slice(); fitHead(m.P, m.head, [ids('eyeL'), ids('eyeR')], L0); const own = new Set([...m.head, ...ids('eyeL'), ...ids('eyeR')]); for (let i = 0; i < B.N; i++) if (!own.has(i)) for (let k = 0; k < 3; k++) assert.equal(m.P[i * 3 + k], was[i * 3 + k]);
});
test('사진 다듬기: 얼굴 가운데는 진하고 배경은 투명, 밝은 피부와 어두운 피부 모두 정상', () => {
  for (const skin of [[240, 205, 185], SKIN, [95, 62, 48]]) { const { px } = photo({ skin, hair: null }), r = layers(px, N, L0, null); assert.equal(r.hair, null); assert.ok(at(r.skin, ...L0[4])[3] > 250, '코'); assert.equal(at(r.skin, .02, .02)[3], 0); assert.ok(r.tone.skin.every(v => v > 40 && v < 256)); const c = at(r.skin, ...L0[4]); near(lum(...c), lum(...r.tone.skin), 12, '코 색') }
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

const dress = (hairLow = .43, long = false) => { const m = man(ME), f = fitHead(m.P, m.head, [ids('eyeL'), ids('eyeR')], L0), { px, seg } = photo({ extra: long ? (u, v, face) => !face && Math.abs(u - .5) < .3 && Math.abs(u - .5) > .16 && v > .4 && v < .95 ? { c: HAIR, hair: true } : null : null }), r = layers(px, N, L0, seg), eyeY = (m.eL[1] + m.eR[1]) / 2, map = { n: N, ha: r.ha, raw: r.raw, out: [0, 0, 0, 0] }, ear = i => isEar(B.base, i), was = m.crown, crown = fitSkull(m.P, m.tri, ear, { crown: m.crown, eyeY, mouth: m.mouth, top: f.marks[10][1], proj: f.proj, map }); return { m, f, r, was, crown, eyeY, h: photoHair(m.P, m.tri, ear, { crown, eyeY, mouth: m.mouth, proj: f.proj, map }) } };
test('사진 머리카락: 정수리를 덮고 눈앞은 가리지 않는다', () => {
  const { m, h, r, was, crown, eyeY } = dress(); assert.ok(h.pos.every(Number.isFinite) && h.uv.every(Number.isFinite)); assert.ok(h.idx.length > 3000 && h.idx.every(i => i < h.pos.length / 3)); assert.ok(crown <= was + .01 && crown > eyeY + (was - eyeY) * .75, `정수리 ${was} → ${crown}`);
  let top = -1e9, hit = 0; for (let i = 0; i < h.pos.length / 3; i++) { const [x, y, z] = h.pos.slice(i * 3, i * 3 + 3); top = Math.max(top, y); const [u, v, , w] = h.hc.slice(i * 4, i * 4 + 4), a = u > 0 && v > 0 && u < 1 && v < 1 ? r.ha[(v * N | 0) * N + (u * N | 0)] : 1; if (w > .5 && a > .6 && z > m.eL[2] && Math.abs(x) < Math.abs(m.eL[0]) && y < eyeY + .1) hit++ }
  assert.ok(top > crown, '정수리 위'); assert.equal(hit, 0, '눈 앞을 가린 점'); assert.equal(h.long, false); assert.ok(h.under(0, crown - .05, h.center[2]) > .9, '두피는 머리색');
});
test('사진 머리카락: 긴 머리여도 볼과 턱은 살색', () => {
  const { h, m, f, eyeY } = dress(.43, true); assert.equal(h.long, true); for (const i of [152, 148, 377, 172, 397, 205, 425]) { const [x, y, z] = f.marks[i]; assert.ok(h.under(x, y, z) < .25, `점 ${i} ${h.under(x, y, z)}`) } let low = 1e9; for (let i = 1; i < h.pos.length; i += 3) low = Math.min(low, h.pos[i]); assert.ok(low < m.mouth[1], '입보다 아래까지');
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
  const src = fs.readFileSync(new URL('../src/engine.js', import.meta.url), 'utf8'), list = [...src.matchAll(/\['([\w.-]+\.gz)', (\d+), (\d+)\]/g)]; assert.equal(list.length, 3); let sum = 0;
  for (const [, name, size, full] of list) { const b = fs.readFileSync(new URL('../face/' + name, import.meta.url)); assert.equal(b.length, +size, name); assert.equal(gunzipSync(b).length, +full, name); sum += b.length } assert.ok(sum < 10e6, '받는 크기 ' + sum);
});
