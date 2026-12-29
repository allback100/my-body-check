// 어른 가족: 사람 고르기, 추가, 이름 바꾸기, 지우기
import { $, S, ADULTS, adultName, switchAdult, addAdult, dropAdult, cleanName, save, toast, choice, onChoice } from './state.js';
import { sheet, closeSheet } from './ui.js';
import { ico } from './img.js';
import { forget } from './face.js';

const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4L16.5 4.5l3 3L9 18z"/></svg>';
const chips = () => `<div class="chips">${S.adults.map((_, i) => `<button type="button" data-who="${i}" aria-pressed="${i === S.adult}">${adultName(i)}</button>`).join('')}${S.adults.length < ADULTS ? '<button type="button" class="ghost" data-who="new">+ 가족 추가</button>' : ''}</div>`;
const pen = () => `<button type="button" class="pen" data-who="edit" aria-label="${adultName()} 정보 고치기">${PEN}</button>`;
const bind = (el, done) => { el.onclick = e => {
  const v = e.target.closest('[data-who]')?.dataset.who; if (!v) return;
  if (v === 'new' || v === 'edit') return person(v === 'new', done);
  if (+v !== S.adult) { switchAdult(+v); done(); toast(`${adultName()} 기록이에요`) }
} };

// 내 몸·체력 화면 위쪽. 두 사람부터 보인다
export function peopleBar(el, on, done) { el.hidden = !on || S.adults.length < 2; if (el.hidden) { el.textContent = ''; return } el.innerHTML = chips() + pen(); bind(el, done) }
// 설정 화면
export const peopleCard = () => `<div class="card"><h2>어른 가족${ico('people')}</h2><p class="sub">배우자나 부모님의 몸과 체력 기록을 따로 보관해요. ${ADULTS}명까지 넣을 수 있어요. 아이는 아이 성장 화면에서 추가해요.</p><div class="kids pbar" id="setPeople">${chips()}${pen()}</div></div>`;
export const bindPeople = done => bind($('#setPeople'), done);

function person(isNew, done) {
  let sex = isNew ? 'F' : S.me.sex, sure = 0;
  sheet(isNew ? '가족 추가' : '이름 바꾸기', `<form id="fw" novalidate><div class="grid"><label class="f wide"><span>이름이나 별명 (8자까지)</span><div class="in"><input id="wName" maxlength="8" autocomplete="off" value="${isNew ? '' : S.adults[S.adult].name}" placeholder="${isNew ? '예: 엄마' : adultName()}"></div></label>${isNew ? `<div class="wide"><span class="lab">성별</span>${choice('wSex', [['M', '남성'], ['F', '여성']], sex, '성별')}</div>` : ''}</div><button class="btn">${isNew ? '추가하기' : '저장하기'}</button>${!isNew && S.adults.length > 1 ? '<button type="button" class="btn2 danger full" id="wDel">이 사람 기록 지우기</button>' : ''}</form>`);
  if (isNew) onChoice('wSex', v => { sex = v });
  $('#fw').addEventListener('submit', e => {
    e.preventDefault(); const name = cleanName($('#wName').value);
    if (isNew) addAdult(name, sex); else { S.adults[S.adult].name = name; save() }
    closeSheet(); done(); toast(isNew ? `${adultName()} 기록을 만들었어요. 인바디 값을 넣어 보세요` : '저장했어요');
  });
  $('#wDel')?.addEventListener('click', e => { if (!sure) { sure = 1; e.target.textContent = '한 번 더 누르면 지워요'; return } dropAdult(); forget(); closeSheet(); done(); toast('기록을 지웠어요') });
}
