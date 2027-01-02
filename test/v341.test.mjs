// 3.4.1: 제미나이 점검에서 나온 것들
import test from 'node:test';
import assert from 'node:assert/strict';
import { vo2max } from '../src/calc.js';
import { settle } from '../src/sheet.js';

test('경사가 어떻든 더 빨리 가면 심폐 점수가 내려가지 않고, 갑자기 뛰지도 않는다', () => {
  for (const type of ['treadmill', 'walk', 'run']) for (const incline of [0, 1, 5, 10, 15, 30]) {
    let was = 0; for (let k = 30; k <= 200; k++) { const { vo2 } = vo2max({ type, km: k / 20, min: 30, incline, bw: 75 }); assert.ok(vo2 >= was, `${type} ${incline}% 시속 ${k / 10}km`); if (was) assert.ok(vo2 - was < 2, '한 칸에 2보다 많이 뛰지 않는다'); was = vo2 }
  }
});
test('팔 근육이 많은 사람의 몸통 값은 남기고, 지방 줄에서 온 값은 버린다', () => {
  const tr = (arm, tr) => settle([{ kg: 80, seg: { lean: { la: arm, ra: arm, tr }, fat: {} } }]).seg.lean.tr;
  assert.equal(tr(4.5, 22), 22); assert.equal(tr(3.4, 10.4), undefined);
});
