// 3.3.4: 저장 직전 충돌, 보는 아이만 바뀐 창, 영문 결과지의 목표 체중, 세 아이의 공동 1위
import test from 'node:test';
import assert from 'node:assert/strict';
const box = { v: null }; globalThis.localStorage = { getItem: () => box.v, setItem: (_, t) => { box.v = t } };
globalThis.document = { querySelector: () => ({}) };
const { clean, S, save, pull } = await import('../src/state.js'), { parseSheet } = await import('../src/sheet.js'), { sibTitle } = await import('../src/view-sibs.js');
const set = o => Object.assign(S, clean(o)), kid = (name, cm) => ({ name, sex: 'M', items: [{ m: 48, cm }] });

test('아직 읽지 못한 다른 창의 기록은 덮지 않고, 읽은 뒤에는 저장한다', () => {
  set({}); assert.ok(save()); const other = JSON.stringify({ ...S, me: { ...S.me, age: 42 } }); box.v = other;
  S.me = { ...S.me, age: 32 }; assert.equal(save(), false); assert.equal(box.v, other);
  // 그사이 저장본이 처음으로 돌아와도 거절한 값은 남지 않는다
  box.v = JSON.stringify({ ...S, me: { ...S.me, age: null } }); assert.equal(pull(), true); assert.equal(S.me.age, null); box.v = other;
  assert.equal(pull(), true); assert.equal(S.me.age, 42); assert.ok(save()); box.v = null; assert.ok(save());
});
test('다른 창이 보는 아이만 바꿨으면 그대로 두고, 아이 기록을 바꿨으면 읽는다', () => {
  set({ kids: [kid('가', 105), kid('나', 100)] }); save(); const at = (kid, kids = S.kids) => JSON.stringify({ ...S, kids, kid, grow: kids[kid] });
  box.v = at(1); assert.equal(pull(), false); assert.equal(S.kid, 0); assert.ok(save());
  box.v = at(1, [S.kids[0], { ...S.kids[1], items: [] }]); assert.equal(pull(), true);
});
test('영문 결과지: 목표·표준 체중은 실제 체중이 아니다', () => {
  for (const w of ['Target', 'Standard', 'Ideal Body']) { assert.equal(parseSheet(`${w} Weight 65.0 kg\nWeight 72.0 kg`).kg, 72); assert.equal(parseSheet(`${w} Weight 65.0 kg`).kg, undefined) }
  assert.equal(parseSheet('Weight Control 5.0 kg\nBody Weight 72.0 kg').kg, 72);
  for (const s of ['Weight Control (kg) Body Weight (kg) 72.0', 'Ideal Weight 65.0 kg Weight 72.0 kg', '55 85 115 145 175 190 205\nIdeal Weight 65.0 kg\nWeight 72.0 kg', '적정체중 65.0 체중 72.0']) assert.equal(parseSheet(s).kg, 72, s);
});
test('세 아이 가운데 둘이 똑같이 크면 둘 다 가장 크다고 한다', () => { set({ kids: [kid('가', 105), kid('나', 105), kid('다', 100)] }); assert.equal(sibTitle()[0], '가, 나가 가장 커요') });
