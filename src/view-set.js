// '설정' 화면: 화면색, 글자 크기, 시작 화면, 기록 관리, 앱 정보(계산 기준과 출처)
import { $, n1, S, SEX, adultName, clean, save, reset, undemo, toast, choice, onChoice, seedHist, today, saveFile } from './state.js';
import { stageOn } from './view-body.js';
import { ico, IMG, GO } from './img.js';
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
const has = m => !!m && (m.cm != null || m.age != null), real = () => { const d = { ...S }; if (d.demo) undemo(d); return d }; // real: 예시를 보는 중이면 예시 대신 내 값
const filled = a => !!(has(a.me) || a.face || a.hist?.length || a.fit?.items.length);
const summary = s => [has(s.me) && (s.adult ? '몸 정보' : '내 몸 정보'), s.face && '얼굴', s.adults.some(filled) && `다른 가족 ${s.adults.filter(filled).length}명`, s.hist.length > 1 && `변화 기록 ${s.hist.length}개`, s.wt.length && `체중 ${s.wt.length}번`, s.fit.items.length && `체력 기록 ${s.fit.items.length}개`, s.kids.some(k => k.items.length) && `성장 기록 ${s.kids.reduce((a, k) => a + k.items.length, 0)}개`].filter(Boolean).join(', ');
// 파일 내용을 검사해서 쓸 수 있는 기록만 돌려준다. 이 앱의 파일이 아니면 null
export function readBackup(text) {
  let o; try { o = JSON.parse(text) } catch { return null }
  if (o?.app !== 'my-body-check' || !o.data) return null;
  const d = seedHist(clean(o.data)); return summary(d) ? d : null;
}
// 기록이 있는데 30일 넘게 백업하지 않았으면 알려 준다
export const stale = () => !!summary(real()) && (!S.bk || (Date.parse(today()) - Date.parse(S.bk)) / 864e5 > 30);
async function backup() {
  const mine = real(); if (!summary(mine)) return toast('저장할 기록이 아직 없어요');
  const d = new Date(), day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  // 백업한 날은 파일을 저장한 뒤에만 적는다. 파일 안에는 만든 날을 미리 넣어 둔다
  const done = () => { S.bk = today(); save(); renderSet() };
  // 공유 창과 브라우저 다운로드는 저장했는지 알려 주지 않아서 직접 묻는다
  const ask = () => {
    $('#ask').innerHTML = '<div class="note" role="status">백업 파일을 저장했나요? 저장했을 때만 백업한 날로 적어요.<div class="btns"><button class="btn2" id="bkY">저장했어요</button><button class="btn2" id="bkN">안 했어요</button></div></div>';
    $('#bkY').onclick = () => { done(); toast('백업한 날을 적었어요') }; $('#bkN').onclick = () => { $('#ask').textContent = '' }; $('#ask').scrollIntoView({ block: 'center' });
  };
  const text = JSON.stringify({ app: 'my-body-check', version: 1, data: { ...mine, bk: today() } }, null, 1), name = `내몸체크-백업-${day}.json`;
  // 안드로이드 앱 안에서는 다운로드가 안 되므로 앱에 넘겨 휴대폰의 공유 창으로 저장한다
  if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'backup', name, text })); toast('저장할 곳을 골라 주세요'); return ask() }
  const r = await saveFile(name, text); if (r) return r === 'ok' && done();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('백업 파일을 만들었어요. 다운로드 폴더를 확인하세요'); ask();
}
async function restore(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const box = $('#ask'), d = f.size < 9e6 ? readBackup(await f.text()) : null;
  if (!d) { box.innerHTML = '<p class="err" role="alert">내몸체크 백업 파일이 아니거나 기록이 비어 있어요. 다른 파일을 골라 주세요.</p>'; return }
  box.innerHTML = `<div class="note" role="alert">파일에 ${summary(d)}가 들어 있어요. ${summary(real()) ? '불러오면 지금 기록은 지워지고 이 내용으로 바뀌어요.' : ''}<div class="btns"><button class="btn2" id="yes">불러오기</button><button class="btn2" id="no">취소</button></div></div>`;
  $('#no').onclick = () => { box.textContent = '' };
  $('#yes').onclick = () => {
    const old = { ...S }; Object.assign(S, d, { tab: 'info' });
    if (!save()) { Object.assign(S, old); return toast('저장 공간이 막혀 있어서 불러오지 못했어요. 지금 기록은 그대로예요', true) }
    refresh(); toast('백업 파일의 기록을 불러왔어요');
  };
}

// 접힌 줄 오른쪽에 보이는 지금 값
const nowOf = k => A.OPT[k].find(o => o[0] === A.get()[k])[1], opened = new Set();
// 이 창이나 다른 창에서 설정을 바꾸면 고른 단추와 접힌 줄의 값을 맞춘다
export const syncSet = () => { for (const k in A.OPT) { const v = $('#v-' + k); if (!v) return; v.textContent = nowOf(k); for (const b of $('#s-' + k).children) b.setAttribute('aria-pressed', b.dataset.v === A.get()[k]) } };
export function renderSet() {
  const m = real().me, row = (id, pic, t, v = '', x = '') => `<button type="button" class="srow ${x}" id="${id}">${ico(pic)}<b>${t}</b><span>${v}</span>${GO}</button>`;
  const fold = (id, pic, t, v, body) => `<details class="sfold" id="${id}"${opened.has(id) ? ' open' : ''}><summary class="srow">${ico(pic)}<b>${t}</b><span>${v}</span>${GO}</summary><div class="sin">${body}</div></details>`;
  const pick = (k, pic, t, note = '') => fold('f-' + k, pic, t, `<i id="v-${k}">${nowOf(k)}</i>`, choice('s-' + k, A.OPT[k], A.get()[k], t).replace('class="choice"', `class="choice n${A.OPT[k].length}"`) + (note && `<p class="sub">${note}</p>`));
  const who = m.age != null ? `${m.age}세 ${SEX[m.sex]}${m.cm ? `, ${n1(m.cm)}cm` : ''}` : '아직 몸 정보가 없어요', group = (t, h) => `<div class="sg"><h2>${t}</h2><div class="card">${h}</div></div>`;
  $('#p-info').innerHTML = `<div class="sg"><div class="card pf"><img src="${S.face ? facePic() : IMG[m.sex === 'F' ? 'hellof' : 'hellom']}" class="${S.face ? 'my' : ''}" alt=""><div><b>${adultName()}</b><small>${who}</small></div><button type="button" class="chip" id="setFace">${S.face ? '얼굴 바꾸기' : '얼굴 등록'}</button>${S.face && faceTip() ? `<p class="sub">${faceTip()}</p>` : ''}</div>
  ${stale() ? `<div class="card bkw">${ico('lock')}<div><b>${S.bk ? `마지막 백업 ${S.bk.replaceAll('-', '.')}` : '아직 백업 파일이 없어요'}</b><small>폰을 바꾸면 기록이 사라져요</small></div><button type="button" class="chip" id="save2">만들기</button></div>` : ''}</div>
  ${group('화면', pick('theme', 'moon', '화면색') + pick('text', 'size', '글자 크기', '글자, 버튼, 3D 화면은 화면 크기에 맞춰 저절로 조절돼요.') + pick('start', 'home', '처음 보는 화면', '앱을 열 때 이 화면이 먼저 나와요.'))}
  ${group('가족과 기록', fold('f-people', 'people', '어른 가족', S.adults.length > 1 ? S.adults.length + '명' : adultName(), peopleCard()) + row('save', 'export', '백업 파일 만들기') + row('load', 'import', '백업 파일 불러오기') + '<input type="file" id="file" accept=".json,application/json" hidden><div id="ask"></div>' + row('wipe', 'trash', '입력한 값 모두 지우기', '', 'red') + '<p class="sub">입력한 값과 얼굴 사진은 이 기기에만 저장되고 어디로도 보내지 않아요. 백업 파일에는 얼굴 사진도 들어 있어요.</p>')}
  ${group('앱 정보', row('upd', 'update', '새 버전 확인하기', __VERSION__) + fold('f-basis', 'cards', '순위 계산 방법', '', `<div class="info">${BASIS}</div>`) + fold('f-src', 'folder', '자료 출처', '', `<div class="info">${SOURCES}</div>`) + `<a class="srow" href="https://allback100.github.io/my-body-check/privacy.html" target="_blank" rel="noopener">${ico('heart')}<b>개인정보처리방침</b><span></span>${GO}</a><p class="note">건강 상태를 진단하는 앱이 아니에요. 몸에 이상이 있거나 아이 성장이 걱정되면 병원에서 확인하세요.</p>`+ fold('f-dev', 'size', '기기 정보', '', '<p class="sub" id="device"></p>'))}`;
  showDevice();
  for (const k in A.OPT) onChoice('s-' + k, v => A.set(k, v));
  $('#p-info').querySelectorAll('.sfold').forEach(d => d.ontoggle = () => opened[d.open ? 'add' : 'delete'](d.id));
  bindPeople(refresh); $('#setFace').onclick = faceSheet; $('#upd').onclick = () => checkUpdate(true);
  $('#save').onclick = backup; $('#save2')?.addEventListener('click', backup);
  $('#load').onclick = () => $('#file').click();
  $('#file').onchange = restore;
  let sure = 0;
  $('#wipe').onclick = e => {
    const b = e.currentTarget.querySelector('b');
    if (!sure) { b.textContent = '한 번 더 누르면 모두 지워요'; sure = setTimeout(() => { sure = 0; b.textContent = '입력한 값 모두 지우기' }, 4000); return }
    clearTimeout(sure); const old = { ...S };
    if (!reset('info')) { Object.assign(S, old); sure = 0; b.textContent = '입력한 값 모두 지우기'; return toast('저장 공간이 막혀 있어서 지우지 못했어요. 지금 기록은 그대로예요', true) }
    forget(); window.ReactNativeWebView?.postMessage('{"type":"wipe"}'); // 앱이 공유하고 남긴 백업·사진 파일도 지운다
    refresh(); toast('모두 지웠어요');
  };
}
