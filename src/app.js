// 화면 전환
import { $, S, save, claudeDownloads, pull, undemo, toast } from './state.js';
import { initBody, renderBody, formBody, drawBody, loadFace, stageCap, openForm, resizeStage, resetMode, bodyTitle, drawWay } from './view-body.js';
import { initFit, renderFit, openFit, fitReady, fitTitle } from './view-fit.js';
import { renderGrow, growChart, resetGrow, openGrow, growTitle } from './view-grow.js';
import { initSet, renderSet, showDevice, syncSet } from './view-set.js';
import { histChart } from './view-hist.js';
import { weightChart } from './view-weight.js';
import { avatar, initFace, upgrade } from './face.js';
import { checkUpdate } from './update.js';
import { sheet, closeSheet } from './ui.js';
import { ico } from './img.js';
import { peopleBar } from './view-people.js';

function go(p) {
  S.tab = p;
  if (p === 'fit' && S.demo) { undemo(); formBody(); drawBody() } // 체력은 예시 몸이 아니라 내 값으로 견준다
  for (const b of document.querySelectorAll('.tabs button')) { const on = b.dataset.p === p; b.setAttribute('aria-selected', on); $('#p-' + b.dataset.p).hidden = !on }
  $('#remB').hidden = p !== 'body'; avatar(); peopleBar($('#people'), p === 'body' || p === 'fit', again);
  ({ body: () => { renderBody(); resizeStage() }, fit: renderFit, grow: renderGrow, info: renderSet })[p]();
  title();
}
// 맨 위 큰 제목: 그 화면에서 가장 알고 싶은 한마디
const TITLE = { body: bodyTitle, fit: fitTitle, grow: growTitle, info: () => ['설정', '화면과 기록을 내게 맞게 바꿔요.'] };
function title() { const [t, d] = TITLE[S.tab](); if ($('#hiT').textContent !== t) $('#hiT').textContent = t; $('#hiS').textContent = d; $('#fab').setAttribute('aria-label', { body: '인바디 넣기', fit: '운동 기록 넣기', grow: '키와 몸무게 넣기', info: '기록 넣기' }[S.tab]) }
addEventListener('saved', title); addEventListener('title', title);
function all(morph) { formBody(); renderBody(); drawBody(morph === true); go(S.tab) }

document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { other(); go(b.dataset.p); save(); scrollTo(0, 0) });
// 위쪽 앱 이름을 누르면 처음 화면(내 몸)의 맨 위로
$('#home').onclick = () => { other(); go('body'); save(); scrollTo({ top: 0, behavior: 'smooth' }) };
// 넣기 단추: 보고 있는 화면의 기록을 바로 넣는다. 설정에서는 무엇을 넣을지 먼저 고른다
const ADD = { body: ['인바디 결과', 'inbody', openForm], fit: ['운동 기록', 'dumbbell', () => fitReady() ? openFit() : ($('#t-fit').click(), $('#pAge')?.focus())], grow: ['아이 키와 몸무게', 'measure', openGrow] };
$('#fab').onclick = () => {
  if (ADD[S.tab]) return ADD[S.tab][2]();
  sheet('무엇을 기록할까요?', `<div class="pick">${Object.entries(ADD).map(([k, [t, p]]) => `<button type="button" data-v="${k}">${ico(p, 'big')}<b>${t}</b></button>`).join('')}</div>`);
  $('.pick').onclick = e => { const k = e.target.closest('button')?.dataset.v; if (!k) return; closeSheet(); $('#t-' + k).click(); setTimeout(ADD[k][2], 60) };
};
// 사람을 바꾸거나 기록을 통째로 바꿨을 때
function again() { resetGrow(); resetMode(); all(); loadFace() }
// 같은 앱을 두 창에 열어 두고 다른 창에서 기록을 바꿨을 때
function other() { if (!pull()) return; closeSheet(); again(); toast('다른 창에서 바꾼 기록을 불러왔어요') }
addEventListener('storage', other); document.addEventListener('visibilitychange', () => { if (!document.hidden) other() });
let rz;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S.tab === 'grow') growChart(); if (S.tab === 'body') { resizeStage(); histChart(); weightChart(); drawWay() } showDevice() }, 150) });
addEventListener('settingschange', () => { renderBody(); drawBody(); renderGrow(); showDevice(); syncSet() });
const start = window.AppSettings.get().start;
if (start !== 'last') S.tab = start;
initFit(all);
initBody(all);
// 기록을 지우거나 불러오면 보던 기록과 색칠 방식도 처음으로
initSet(again);
// 얼굴을 새로 입히면 내 몸 화면에서 얼굴 가까이 보여 준다
initFace(zoom => { avatar(); renderBody(); if (zoom) { go('body'); save(); scrollTo({ top: 0 }) } loadFace(zoom) }, ok => { if (ok) loadFace(); else stageCap() }); // 뒤에서 더 또렷하게 다듬는 중이거나 끝났을 때
all();
setTimeout(upgrade, 2500, () => { avatar(); renderBody(); loadFace() }); // 앱이 다 뜬 다음에
checkUpdate();
claudeDownloads(); // 아티팩트 화면이면 저장 기능을 미리 준비해 둔다
