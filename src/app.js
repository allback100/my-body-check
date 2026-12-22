// 화면 전환
import { $, n1, SEX, S, save, ready, claudeDownloads } from './state.js';
import { initBody, renderBody, formBody, drawBody, loadFace, stageCap, openForm, resizeStage, resetMode } from './view-body.js';
import { initFit, renderFit, openFit, fitReady } from './view-fit.js';
import { renderGrow, growChart, resetGrow, openGrow } from './view-grow.js';
import { initSet, renderSet, showDevice } from './view-set.js';
import { histChart } from './view-hist.js';
import { avatar, initFace, upgrade } from './face.js';
import { checkUpdate } from './update.js';

function go(p) {
  S.tab = p;
  for (const b of document.querySelectorAll('.tabs button')) { const on = b.dataset.p === p; b.setAttribute('aria-selected', on); $('#p-' + b.dataset.p).hidden = !on }
  const m = S.me; avatar();
  $('#who').textContent = (p === 'body' || p === 'fit') && m.age != null && m.kg != null ? `${SEX[m.sex]} ${m.age}세, ${n1(m.kg)}kg` : '';
  ({ body: () => { renderBody(); resizeStage() }, fit: renderFit, grow: renderGrow, info: renderSet })[p]();
  fab();
}
// 넣기 버튼: 내용이 이미 있을 때만(처음에는 화면 가운데의 버튼을 쓴다)
function fab() {
  const f = { body: [ready() && !$('#p-body').classList.contains('goal'), '인바디 넣기'], fit: [fitReady() && S.fit.items.length, '운동 기록 넣기'], grow: [S.grow.items.length, '키와 몸무게 넣기'] }[S.tab], on = !!f?.[0];
  $('#fab').hidden = !on; document.body.classList.toggle('hasfab', on); if (on) { $('#fab').textContent = '+ 기록'; $('#fab').setAttribute('aria-label', f[1]) }
}
addEventListener('saved', fab); addEventListener('fab', fab);
function all(morph) { formBody(); renderBody(); drawBody(morph === true); go(S.tab) }

document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { go(b.dataset.p); save(); scrollTo(0, 0) });
// 위쪽 앱 이름을 누르면 처음 화면(내 몸)의 맨 위로
$('#home').onclick = () => { go('body'); save(); scrollTo({ top: 0, behavior: 'smooth' }) };
$('#fab').onclick = () => ({ body: openForm, fit: openFit, grow: openGrow })[S.tab]?.();
let rz;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S.tab === 'grow') growChart(); if (S.tab === 'body') histChart(); showDevice() }, 150) });
addEventListener('settingschange', () => { renderBody(); drawBody(); growChart(); showDevice() });
const start = window.AppSettings.get().start;
if (start !== 'last') S.tab = start;
initFit(all);
initBody(all);
// 기록을 지우거나 불러오면 보던 기록과 색칠 방식도 처음으로
initSet(() => { resetGrow(); resetMode(); all(); loadFace() });
// 얼굴을 새로 입히면 내 몸 화면에서 얼굴 가까이 보여 준다
initFace(zoom => { avatar(); renderBody(); if (zoom) { go('body'); save(); scrollTo({ top: 0 }) } loadFace(zoom) }, ok => { if (ok) loadFace(); else stageCap() }); // 뒤에서 더 또렷하게 다듬는 중이거나 끝났을 때
all();
setTimeout(upgrade, 2500, () => { avatar(); renderBody(); loadFace() }); // 앱이 다 뜬 다음에
checkUpdate();
claudeDownloads(); // 아티팩트 화면이면 저장 기능을 미리 준비해 둔다
