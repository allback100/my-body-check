// 화면 전환
import { $, n1, SEX, S, save, claudeDownloads } from './state.js';
import { initBody, renderBody, formBody, drawBody, resizeStage, resetMode } from './view-body.js';
import { initFit, renderFit } from './view-fit.js';
import { renderGrow, growChart, resetGrow } from './view-grow.js';
import { initSet, renderSet, showDevice } from './view-set.js';
import { histChart } from './view-hist.js';
import { avatar } from './face.js';

function go(p) {
  S.tab = p;
  for (const b of document.querySelectorAll('.tabs button')) { const on = b.dataset.p === p; b.setAttribute('aria-selected', on); $('#p-' + b.dataset.p).hidden = !on }
  const m = S.me; avatar();
  $('#who').textContent = (p === 'body' || p === 'fit') && m.age != null && m.kg != null ? `${SEX[m.sex]} ${m.age}세, ${n1(m.kg)}kg` : '';
  ({ body: () => { renderBody(); resizeStage() }, fit: renderFit, grow: renderGrow, info: renderSet })[p]();
}
function all() { renderBody(); formBody(); drawBody(); go(S.tab) }

document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { go(b.dataset.p); save(); scrollTo(0, 0) });
// 위쪽 앱 이름을 누르면 처음 화면(내 몸)의 맨 위로
$('#home').onclick = () => { go('body'); save(); scrollTo({ top: 0, behavior: 'smooth' }) };
let rz;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S.tab === 'grow') growChart(); if (S.tab === 'body') histChart(); showDevice() }, 150) });
addEventListener('settingschange', () => { renderBody(); drawBody(); growChart(); showDevice() });
const start = window.AppSettings.get().start;
if (start !== 'last') S.tab = start;
initFit(all);
initBody(all);
// 기록을 지우거나 불러오면 보던 기록과 색칠 방식도 처음으로
initSet(() => { resetGrow(); resetMode(); all() });
all();
claudeDownloads(); // 아티팩트 화면이면 저장 기능을 미리 준비해 둔다
