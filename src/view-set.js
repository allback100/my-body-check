// '설정' 화면: 화면색, 글자 크기, 시작 화면, 기록 관리, 앱 정보(계산 기준과 출처)
import { $, n1, S, clean, save, reset, toast, choice, onChoice, seedHist, today, saveFile } from './state.js';
import { stageOn } from './view-body.js';
import { ico, bi, IMG } from './img.js';
import { faceSheet, facePic, faceTip, forget } from './face.js';
import { checkUpdate } from './update.js';
import { peopleCard, bindPeople } from './view-people.js';

/* global __VERSION__ */
const A = window.AppSettings;
const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
let refresh = () => {};
export const initSet = f => { refresh = f };

const BASIS = `<h3>100명 중 등수</h3><p>기준 자료에서 내 값보다 앞선 사람의 비율을 100명으로 바꾼 값이에요. 실제로 100명을 줄 세운 결과는 아니에요.</p>
  <h3>3D 몸</h3><p>키를 맞춘 다음, 체중과 체지방률로 계산한 부피와 같아질 때까지 체형을 맞춰요. 골격과 자세는 실제와 달라요. 얼굴은 사진에서 눈·코·입·턱과 얼굴 윤곽을 나타내는 점 400여 개와 머리카락 자리를 찾아 3D 머리에 입혀요. 앞모습 사진으로는 알 수 없는 옆과 뒤는 한국인 평균에 맞춰 짐작해요. 사진은 기기 밖으로 나가지 않아요.</p>
  <h3>근육과 지방</h3><p>2022~2023년 국민건강영양조사에서 인바디로 잰 한국인 10,140명의 나이대별 중간값과 비교해요. 부위별 평균은 전체 중간값을 인바디의 부위별 비율로 나눠 추정했어요. 그래서 결과지에 있는 표준 대비 %와 다를 수 있어요. 몸통 근육에는 장기 무게도 들어 있어요.</p>
  <h3>근력</h3><p>무게와 횟수로 한 번에 들 수 있는 최대 무게를 추정해요. 일반 벤치프레스는 미국 쿠퍼연구소 기준표, 운동선수는 파워리프팅 대회 최고 기록을 써요. 나머지 기구는 여기서 환산한 추정값이에요. 기구 회사마다 무게감이 달라서 오차가 커요.</p>
  <h3>심폐 지구력</h3><p>거리, 시간, 힘든 정도로 심폐 점수를 추정해요. 심폐 점수는 1분 동안 몸무게 1kg당 쓸 수 있는 산소의 양(최대산소섭취량, ml)이에요. 일반은 미국 성인 검사 22,379건, 운동선수는 꾸준히 훈련하는 러너와 사이클 선수 5,260명의 자료예요. 전력으로 달린 기록일수록 정확해요.</p>
  <h3>성장</h3><p>질병관리청 2017 소아청소년 성장도표로 계산해요. 예상 키는 지금 등수가 그대로 이어질 때의 값과, 부모 키의 평균에 남아는 6.5cm를 더하고 여아는 빼는 방법으로 구해요. 부모 키로 본 보통 범위는 앞뒤 8.5cm예요. 기록과 기록 사이의 키는 등수가 고르게 바뀌었다고 보고 어림한 값이에요.</p><p>한 해에 4cm보다 적게 자라거나 등수가 계속 뒤로 갈 때 나오는 알림은 질병관리청의 '성장 장애' 안내를 따랐어요. 병원 진단을 대신하지는 않아요.</p>`;
const SOURCES = `<ul>
  <li>${link('https://knhanes.kdca.go.kr/knhanes/grtcht/main.do', '질병관리청·대한소아청소년과학회, 2017 소아청소년 성장도표')} (출처표시, 상업적 이용금지)</li>
  <li>${link('https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6767', '질병관리청 국가건강정보포털, 성장 장애')}</li>
  <li>${link('https://www.msdmanuals.com/medical-calculators/heightpotential.htm', '부모 키로 예상하는 키, MSD 매뉴얼')}</li>
  <li>${link('https://www.mdpi.com/2072-6643/18/8/1170', '한국인 제지방지수·체지방지수 기준값, Nutrients 2026')}</li>
  <li>${link('https://doi.org/10.1038/s41430-025-01664-4', '인바디 770 부위별 측정 연구, Eur J Clin Nutr 2025')}</li>
  <li>${link('https://doi.org/10.1371/journal.pone.0174180', '부위별 근육·지방의 분포, PLoS ONE 2017')}</li>
  <li>${link('https://doi.org/10.1016/j.mayocp.2021.08.020', 'FRIEND 심폐체력 기준, Mayo Clin Proc 2022')}</li>
  <li>${link('https://doi.org/10.1371/journal.pone.0280897', '지구력 선수 5,260명 심폐 검사, PLoS ONE 2023')}</li>
  <li>쿠퍼연구소 벤치프레스 기준표 (미국운동협회 ACE 배포 자료)</li>
  <li>${link('https://www.openpowerlifting.org', 'OpenPowerlifting')} 공개 대회 기록</li>
  <li>${link('https://github.com/makehumancommunity/makehuman', 'MakeHuman')} 인체 3D 모델 (CC0)</li><li>${link('https://ai.google.dev/edge/mediapipe', 'MediaPipe')} 사진에서 얼굴과 머리카락 찾기 (Apache 2.0)</li></ul>`;

const device = () => `화면 정보: 폭 ${innerWidth}px, 배율 ${n1(devicePixelRatio, 2)}, 기본 글자 ${n1(parseFloat(getComputedStyle(document.documentElement).fontSize))}px, ${A.get().shown === 'dark' ? '어둡게' : '밝게'}, 3D ${stageOn() ? '켜짐' : '꺼짐'}, ${window.ReactNativeWebView ? '앱' : '브라우저'}`;
export const showDevice = () => { const e = $('#device'); if (e) e.textContent = device() };

/* 백업 파일 */
const filled = a => !!(a.me?.cm || a.hist?.length || a.fit?.items.length);
const summary = s => [s.me.cm && (s.adult ? '몸 정보' : '내 몸 정보'), s.adults.some(filled) && `다른 가족 ${s.adults.filter(filled).length}명`, s.hist.length > 1 && `변화 기록 ${s.hist.length}개`, s.fit.items.length && `체력 기록 ${s.fit.items.length}개`, s.kids.some(k => k.items.length) && `성장 기록 ${s.kids.reduce((a, k) => a + k.items.length, 0)}개`].filter(Boolean).join(', ');
// 파일 내용을 검사해서 쓸 수 있는 기록만 돌려준다. 이 앱의 파일이 아니면 null
export function readBackup(text) {
  let o; try { o = JSON.parse(text) } catch { return null }
  if (o?.app !== 'my-body-check' || !o.data) return null;
  const d = seedHist(clean(o.data)); return summary(d) ? d : null;
}
// 기록이 있는데 30일 넘게 백업하지 않았으면 알려 준다
export const stale = () => !!summary(S) && (!S.bk || (Date.parse(today()) - Date.parse(S.bk)) / 864e5 > 30);
async function backup() {
  if (!summary(S)) return toast('저장할 기록이 아직 없어요');
  const d = new Date(), day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  S.bk = today(); save();
  const text = JSON.stringify({ app: 'my-body-check', version: 1, data: S }, null, 1), name = `내몸체크-백업-${day}.json`;
  // 안드로이드 앱 안에서는 다운로드가 안 되므로 앱에 넘겨 휴대폰의 공유 창으로 저장한다
  if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'backup', name, text })); renderSet(); return toast('저장할 곳을 골라 주세요') }
  if (await saveFile(name, text)) return renderSet();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('백업 파일을 만들었어요. 다운로드 폴더를 확인하세요'); renderSet();
}
async function restore(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const box = $('#ask'), d = f.size < 9e6 ? readBackup(await f.text()) : null;
  if (!d) { box.innerHTML = '<p class="err" role="alert">내몸체크 백업 파일이 아니거나 기록이 비어 있어요. 다른 파일을 골라 주세요.</p>'; return }
  box.innerHTML = `<div class="note" role="alert">파일에 ${summary(d)}가 들어 있어요. ${summary(S) ? '불러오면 지금 기록은 지워지고 이 내용으로 바뀌어요.' : ''}<div class="btns"><button class="btn2" id="yes">불러오기</button><button class="btn2" id="no">취소</button></div></div>`;
  $('#no').onclick = () => { box.textContent = '' };
  $('#yes').onclick = () => { Object.assign(S, d, { tab: 'info' }); save(); refresh(); toast('백업 파일의 기록을 불러왔어요') };
}

export function renderSet() {
  const now = A.get(), row = (k, label, note = '') => `<div class="set"><b>${{ text: ico('size'), start: ico('home') }[k] || ''}${label}</b>${choice('s-' + k, A.OPT[k], now[k], label).replace('class="choice"', `class="choice n${A.OPT[k].length}"`)}${note && `<p class="sub">${note}</p>`}</div>`;
  $('#p-info').innerHTML = `<div class="card"><h2>내 얼굴${ico('face')}</h2><div class="facerow">${S.face ? `<img class="facepic" src="${facePic()}" alt="등록한 얼굴">` : ''}<p class="sub">${S.face ? faceTip() || '3D 몸에 이 얼굴과 머리 모양을 입혔어요.' : '사진 한 장으로 3D 몸에 내 얼굴을 입힐 수 있어요.'}</p></div><button type="button" class="btn2 full" id="setFace">${S.face ? '얼굴 바꾸기' : '얼굴 등록하기'}</button></div>${peopleCard()}<div class="card"><h2>화면${ico('moon')}</h2>${row('theme', '화면색')}${row('text', '글자 크기', '글자, 버튼, 3D 화면은 화면 크기에 맞춰 저절로 조절돼요.')}${row('start', '앱을 열 때 처음 보는 화면')}</div>
  <div class="card"><h2>기록 관리${ico('lock')}</h2><p class="sub">입력한 값과 얼굴 사진은 이 기기에만 저장되고 어디로도 보내지 않아요. 기기를 바꾸거나 앱을 지우기 전에 백업 파일을 만들어 두세요. 백업 파일에는 얼굴 사진도 들어 있어요.</p>
  ${stale() ? `<p class="note">${ico('import')}${S.bk ? `마지막 백업이 ${S.bk.replaceAll('-', '.')}이에요.` : '아직 백업한 적이 없어요.'} 폰을 바꾸거나 앱을 지우면 기록이 사라지니 백업 파일을 만들어 두세요.</p>` : ''}
  <div class="btns col"><button class="btn2" id="save">${bi('export')}백업 파일 만들기</button><button class="btn2" id="load">${bi('import')}백업 파일 불러오기</button><input type="file" id="file" accept=".json,application/json" hidden></div><div id="ask"></div>
  <div class="btns col"><button class="btn2 danger" id="wipe">${bi('trash')}<span>입력한 값 모두 지우기</span></button></div><p class="sub" style="margin-top:8px">화면색과 글자 크기는 그대로 남아요.</p></div>
  <div class="card info"><h2>앱 정보${ico('heart')}</h2><p class="ver"><img src="${IMG.logo}" alt="" aria-hidden="true">내몸체크 ${__VERSION__}</p><button type="button" class="btn2 full" id="upd">${bi('update')}새 버전 확인하기</button><details><summary>순위 계산 방법</summary>${BASIS}</details><details><summary>자료 출처</summary>${SOURCES}</details>
  <p class="note">건강 상태를 진단하는 앱이 아니에요. 몸에 이상이 있거나 아이 성장이 걱정되면 병원에서 확인하세요.</p><p class="sub">${link('https://allback100.github.io/my-body-check/privacy.html', '개인정보처리방침')}</p><p class="sub" id="device" style="margin-top:12px"></p></div>`;
  showDevice();
  for (const k in A.OPT) onChoice('s-' + k, v => A.set(k, v));
  bindPeople(refresh); $('#setFace').onclick = faceSheet; $('#upd').onclick = () => checkUpdate(true);
  $('#save').onclick = backup;
  $('#load').onclick = () => $('#file').click();
  $('#file').onchange = restore;
  let sure = 0;
  $('#wipe').onclick = e => {
    const b = e.currentTarget.querySelector('span');
    if (!sure) { b.textContent = '한 번 더 누르면 모두 지워요'; sure = setTimeout(() => { sure = 0; b.textContent = '입력한 값 모두 지우기' }, 4000); return }
    clearTimeout(sure); reset('info'); forget(); refresh(); toast('모두 지웠어요');
  };
}
