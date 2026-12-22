import test from 'node:test'; import assert from 'node:assert/strict';
import b64 from '../src/data/body.b64.js'; import { loadBody, solveBody, normals, lowerArms } from '../src/mesh.js'; import { body, bodyShape } from '../src/calc.js';
import { occlusion, face, hair } from '../src/look.js'; import { marks, LIPS } from '../src/head.js';
const B = await loadBody(b64);
const jc = (P, n) => { const a = B.joints[n], c = [0, 0, 0]; for (const i of a) for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k] / a.length; return c };
const pc = (P, k) => { const s = [...new Set(B.idx.subarray(B.parts[k][0], B.parts[k][0] + B.parts[k][1]))], c = [0, 0, 0]; for (const i of s) for (let q = 0; q < 3; q++) c[q] += P[i * 3 + q] / s.length; return c };
const make = i => { const P = lowerArms(B, solveBody(B, bodyShape(i, body(i))).P.slice(), 31), nk = jc(P, 'neck'); const head = [...new Set(B.idx.subarray(B.parts.body[0], B.parts.body[0] + B.parts.body[1]))].filter(v => B.region.hard[v * 6 + 5] && P[v * 3 + 1] > nk[1]); let crown = -1e9; for (const v of head) crown = Math.max(crown, P[v * 3 + 1]); const eL = pc(P, 'eyeL'), eR = pc(P, 'eyeR'); return { P, head, crown, eL, eR, eyeY: (eL[1] + eR[1]) / 2, mouth: jc(P, 'mouth') } };

test('얼굴 기준점(입)이 눈 아래 앞쪽에 있다', () => {
  const m = make({ sex: 'F', age: 30, cm: 162, kg: 56, pbf: 27 });
  assert.ok(B.joints.mouth, '입 관절이 메시에 있어야 해요');
  assert.ok(m.mouth[1] < m.eyeY && m.mouth[1] > m.eyeY - 1.2, `입 높이 ${m.mouth[1]} 눈 ${m.eyeY}`);
});

test('머리카락: 정수리를 덮고, 단발은 짧은 머리보다 길며, 얼굴 앞은 비어 있다', () => {
  for (const i of [{ sex: 'M', age: 35, cm: 174, kg: 72, pbf: 20 }, { sex: 'F', age: 12, cm: 150, kg: 42, pbf: 22 }]) {
    const m = make(i), r = {};
    for (const style of ['short', 'bob']) {
      const h = hair(m.P, m.head, { crown: m.crown, eyeY: m.eyeY, mouth: m.mouth, style }); assert.ok(h.pos.every(Number.isFinite));
      let top = -1e9, low = 1e9, faceHit = 0; for (let k = 0; k < h.pos.length; k += 3) { top = Math.max(top, h.pos[k + 1]); low = Math.min(low, h.pos[k + 1]); if (h.pos[k + 2] > m.eL[2] && Math.abs(h.pos[k]) < Math.abs(m.eL[0]) && h.pos[k + 1] < m.eyeY + .2) faceHit++ }
      assert.ok(top > m.crown, `${style}: 정수리 위 ${top} > ${m.crown}`); assert.equal(faceHit, 0, `${style}: 눈 앞을 가리면 안 돼요`); r[style] = low;
    }
    assert.ok(r.bob < r.short - .1, `단발 끝 ${r.bob} < 짧은 머리 끝 ${r.short}`);
  }
});

test('얼굴 표시: 눈썹은 눈 위, 입술은 눈 아래에 그려진다', () => {
  const m = make({ sex: 'M', age: 40, cm: 170, kg: 70, pbf: 22 }), f = face(m.P, m.head, { eL: m.eL, eR: m.eR, mouth: m.mouth });
  const avgY = a => { let s = 0, w = 0; for (let i = 0; i < a.length; i++) if (a[i] > .3) { s += m.P[i * 3 + 1] * a[i]; w += a[i] } return w ? s / w : NaN };
  assert.ok(avgY(f.brow) > m.eyeY, '눈썹 높이'); assert.ok(avgY(f.lip) < m.eyeY - .4, '입술 높이');
});

test('입술색: 입술 윤곽 안은 채우고 바깥으로 번지지 않는다', () => {
  for (const i of [{ sex: 'M', age: 40, cm: 170, kg: 70, pbf: 22 }, { sex: 'F', age: 25, cm: 162, kg: 54, pbf: 26 }, { sex: 'M', age: 8, cm: 128, kg: 27, pbf: 17 }]) {
    const m = make(i), L = marks(m.P), lips = LIPS.map(k => L[k]), f = face(m.P, m.head, { eL: m.eL, eR: m.eR, mouth: m.mouth, lips }), xs = lips.map(p => p[0]), ys = lips.map(p => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), cy = (Math.max(...ys) + Math.min(...ys)) / 2; let on = 0, out = 0;
    for (const v of m.head) { const x = m.P[v * 3], y = m.P[v * 3 + 1]; if (m.P[v * 3 + 2] < m.eL[2]) continue; if (Math.abs(x) < w * .2 && Math.abs(y - cy) < h * .25 && f.lip[v] > .5) on++; if ((Math.abs(x) > w * .75 || Math.abs(y - cy) > h * 1.2) && f.lip[v] > .1) out++ } assert.ok(on > 3, '입술 ' + on); assert.equal(out, 0, '입술 밖');
  }
});
test('그늘: 0~1 사이이고, 겨드랑이가 가슴보다 어둡다', () => {
  const m = make({ sex: 'M', age: 35, cm: 174, kg: 80, pbf: 25 }), n = normals(B, m.P);
  const ao = occlusion(m.P, n, B.N, [{ pos: m.P, idx: B.idx.subarray(B.parts.body[0], B.parts.body[0] + B.parts.body[1]) }]);
  assert.ok(ao.every(v => v >= 0 && v <= 1));
  const sh = jc(m.P, 'l-shoulder'), ch = jc(m.P, 'neck'); let pit = [1, -1], chest = [1, -1];
  const near = (c, r) => { let s = 0, k = 0; for (const v of new Set(B.idx.subarray(B.parts.body[0], B.parts.body[0] + B.parts.body[1]))) { const d = Math.hypot(m.P[v * 3] - c[0], m.P[v * 3 + 1] - c[1], m.P[v * 3 + 2] - c[2]); if (d < r) { s += ao[v]; k++ } } return s / k };
  const armpit = near([sh[0] - .35, sh[1] - .9, sh[2]], .35), front = near([sh[0] * .5, ch[1] - 1.6, ch[2] + 1.2], .5);
  assert.ok(armpit < front - .05, `겨드랑이 ${armpit.toFixed(2)} 가슴 ${front.toFixed(2)}`);
});
