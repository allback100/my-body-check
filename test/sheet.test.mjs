// 결과지 글자에서 값 찾기 검사. 실제 결과지 사진이 아니라, 글자 인식이 흔히 돌려주는 모양을 흉내 낸 글이다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSheet, foundNames, settle } from '../src/sheet.js';

const KOR = `InBody
ID 0102  신장 174.0cm  나이 35  성별 남성  검사일시 2026.12.01
체성분분석
체수분 (L) 41.2 (36.8~45.0)
단백질 (kg) 11.1 (9.8~12.0)
체지방량 (kg) 18.7 (9.5~15.2)
체중 (kg) 78.0 (56.6~76.6)
골격근량 (kg) 33.0 (28.4~34.7)
체지방률 (%) 24.0 (10.0~20.0)
적정체중 69.7 kg
체중조절 -8.3 kg
부위별 근육분석
오른팔 3.40kg 105.2%
왼팔 3.10kg 98.1%
몸통 26.2kg 101.0%
오른다리 9.10kg 96.3%
왼다리 8.70kg 94.0%
부위별 체지방분석
오른팔 1.1kg 140.3%
왼팔 1.2kg 150.0%
몸통 10.4kg 170.2%
오른다리 2.6kg 115.4%
왼다리 2.7kg 118.0%`;

test('한국어 결과지', () => {
  const r = parseSheet(KOR);
  assert.deepEqual([r.sex, r.age, r.cm, r.kg, r.smm, r.pbf], ['M', 35, 174, 78, 33, 24]);
  assert.deepEqual(r.seg.lean, { ra: 3.4, la: 3.1, tr: 26.2, rl: 9.1, ll: 8.7 });
  assert.deepEqual(r.seg.fat, { ra: 1.1, la: 1.2, tr: 10.4, rl: 2.6, ll: 2.7 });
  assert.equal(foundNames(r).join(', '), '성별, 나이, 키, 체중, 체지방률, 골격근량, 부위별 값 10개');
});

test('영어 결과지', () => {
  const r = parseSheet(`Height 162.5cm Age 41 Gender Female
Weight 58.3 (46.1~62.3)
SMM Skeletal Muscle Mass 22.1 (21.0~25.6)
Body Fat Mass 17.4
PBF Percent Body Fat 29.8 (18.0~28.0)
Segmental Lean Analysis
Right Arm 2.11kg  Left Arm 2.08kg
Trunk 18.9kg
Right Leg 6.52kg  Left Leg 6.49kg
Segmental Fat Analysis
Right Arm 1.0kg Left Arm 1.1kg
Trunk 8.2kg
Right Leg 2.9kg Left Leg 2.9kg`);
  assert.deepEqual([r.sex, r.age, r.cm, r.kg, r.smm, r.pbf], ['F', 41, 162.5, 58.3, 22.1, 29.8]);
  assert.deepEqual(r.seg.lean, { ra: 2.11, la: 2.08, tr: 18.9, rl: 6.52, ll: 6.49 });
  assert.deepEqual(r.seg.fat, { ra: 1, la: 1.1, tr: 8.2, rl: 2.9, ll: 2.9 });
});

test('글자가 흐트러진 사진', () => {
  // 띄어쓰기가 끼고, 쉼표 소수점, 소수점을 놓친 숫자, 제목을 못 읽은 부위별 값
  const r = parseSheet(`신 장 168 cm   나 이 52   성 별  여
체 중 (kg)  64,5  (50.2~ 67.9)
골 격 근 량 (kg) 228 (19.9~24.3)
체지방량 (kg) 21.9
오른팔 2.0kg
왼팔 1.9 kg
몸통 17.0kg
오른다리 5.9kg
왼다리 5.8kg
오른팔 1.4kg
왼팔 1.5kg
몸통 11.2kg`);
  assert.equal(r.sex, 'F'); assert.equal(r.age, 52); assert.equal(r.cm, 168); assert.equal(r.kg, 64.5);
  assert.equal(r.smm, 22.8, '소수점을 놓친 228 → 22.8');
  assert.equal(r.pbf, 34, '체지방률이 없으면 체지방량 ÷ 체중');
  assert.deepEqual(r.seg.lean, { ra: 2, la: 1.9, tr: 17, rl: 5.9, ll: 5.8 });
  assert.deepEqual(r.seg.fat, { ra: 1.4, la: 1.5, tr: 11.2 });
});

test('모르는 글은 빈 값', () => {
  const r = parseSheet('영수증\n합계 12,000원\n카드 승인');
  assert.deepEqual(foundNames(r), []);
  assert.deepEqual(foundNames(parseSheet('')), []);
});

test('범위 밖 값은 버린다', () => {
  const r = parseSheet('체중 3.2\n신장 999cm\n체지방률 88');
  assert.equal(r.kg, undefined); assert.equal(r.cm, undefined); assert.equal(r.pbf, undefined);
});

// 실제 글자 인식 결과(결과지처럼 만든 그림을 사진처럼 망가뜨려 읽은 글). 숫자와 이름 사이에 빈칸이 아주 길다
const REAL_CLEAN = "T       =i\n체성분 결과지\n신장 174.000 나이 35 _ 성별 남성 _ 검사일 2026.12.01\n체성분분석\n체수분 (4)                                             41.2                  (36.8~45.0)\n체지방량 (kg)                                          18.7                  (9.5~15.2)\n체중 (kg)                                    78.0              (56.6~76.6)\n골격근량 (kg)                                       33.0                 (28.4~34.7)\n체지방률 (%)                                       24.0                 (10.0~20.0)\n부위별 근육분석\n오른팔                          3.40kg                             105.2%\n왼팔                            3.10kg                             98.1%\n몸통                            26.2kg                             101.0%\n오른다리                       9.10kg                             96.3%\n왼다리                          8.70kg                             94.0%\n부위별 체지방분석\n오른팔                          1.1kg                               140.3%\n왼팔                            1.2kg                               150.0%\n몸통                            10.4kg                             170.2%\n오른다리                       2.6kg                               115.4%\n왼다리                          2.7kg                               118.0%\nMMH ZS 69.7kg 체중조절 -83kg\n";
const REAL_DARK = "체성분 결과지\n신장 174.000ㅁ 나이 35 _ 성별 남성    검사일 2026.12.01\n체수분 (UL)                                   41.2              (36.8~45.0)\n체지방량 (9)                                              18.7                    (9.5~15.2)\n체중 (ko)                                    78.0              (56.6~76.6)\n골격근량 (ko)                                                           33.0                          (28.4~34.7)\n체지방률 (%)                                24.0              (10.0~20.0)\nTE SRL pT A ys) I ann ha /개\n오른팔                   3.40kg                      105.2%\n왼팔                     3.10kg                      98.1%                         :\n몸통                   26.2kg                    101.0%                       0\n오른다리                 9.10kg                      96.3%                   2...\n왼다리                 8.70kg                   94.0%            a\nDG    oar es te 557 AIL Jy nA ie U1 ns RST oa eee Re ra\n22... EE eB\n부위별체지방분석 、 eee ㆍ\nse                   ide                       Momo\noa a\n=                                    co                                    wow .,.,,,,2.른\n~ 2,\n오쁜다리                 200                  omsaw 2  .\nge                   i        Co ome\nLE SR CR ae 0 . Se\nGer ee aE Gea\n;      GE ve Gg a\nee Sota 2. _ ㅣ\n:     ie oo 0 00008》0120000 oo\n";
test('실제 인식 글: 반듯한 사진', () => {
  const r = parseSheet(REAL_CLEAN);
  assert.deepEqual([r.sex, r.age, r.cm, r.kg, r.smm, r.pbf], ['M', 35, 174, 78, 33, 24]);
  assert.deepEqual(r.seg.fat, { ra: 1.1, la: 1.2, tr: 10.4, rl: 2.6, ll: 2.7 });
});
test('실제 인식 글: 어둡고 그림자 진 사진', () => {
  const r = parseSheet(REAL_DARK);
  assert.deepEqual([r.sex, r.age, r.cm, r.kg, r.smm, r.pbf], ['M', 35, 174, 78, 33, 24]);
  assert.deepEqual(r.seg.lean, { ra: 3.4, la: 3.1, tr: 26.2, rl: 9.1, ll: 8.7 });
  assert.deepEqual(r.seg.fat, {}, '못 읽은 지방 칸은 비워 둔다');
});

test('이름 아랫줄에 값이 있는 결과지, 막대그래프 눈금', () => {
  const r = parseSheet(`InBody
ID 신장 연령 성별 검사일시
0102 174.5cm 35 남성 2026.12.01 10:23
골격근 지방분석
체중 (kg) 55 70 85 100 115 130 145 160 175 190 205
78.0
골격근랑 (kg) 70 80 90 100 110 120 130 140 150
~~ EE 33.0
비만분석
BMI (kg/m²) 10.0 15.0 18.5 21.0 25.0 30.0 35.0
25.6
체지방를 (%) 0.0 5.0 10.0 15.0 20.0 25.0 30.0 35.0 40.0
24.0
적정체중 69.7 kg`);
  assert.deepEqual([r.sex, r.age, r.cm, r.kg, r.smm, r.pbf], ['M', 35, 174.5, 78, 33, 24]);
});
test('아랫줄이 다른 항목이면 값을 가져오지 않는다', () => {
  const r = parseSheet(`체중
체지방량 18.7
체지방률
BMI 25.6
나이
검사일 2026.12.01`);
  assert.deepEqual([r.kg, r.pbf, r.age], [undefined, undefined, undefined]);
  assert.equal(parseSheet('체중 (kg) 55 70 85 100 115').kg, undefined);
  assert.equal(parseSheet('체중 78.0 kg').kg, 78); assert.equal(parseSheet('체중 780 kg').kg, 78); assert.equal(parseSheet('체중 69 kg').kg, undefined);
});

test('계산이 서로 안 맞는 값은 넣지 않고 비워 둔다', () => {
  const seg = { lean: {}, fat: {} }, A = { cm: 174, kg: 78, bmi: 25.8, fat: 18.7, pbf: 24, seg };
  assert.equal(settle([{ ...A, kg: 18 }]).kg, undefined); // 78 을 18 로 잘못 읽음
  assert.equal(settle([{ ...A, kg: 73 }, A]).kg, 78); // 두 번 가운데 맞는 쪽
  const r = settle([{ ...A, pbf: 42 }]); assert.deepEqual([r.kg, r.pbf], [78, undefined]);
  assert.equal(settle([{ kg: 78, fat: 18.7, seg }]).pbf, 24);
});
