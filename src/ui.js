// 아래에서 올라오는 창(시트). 넣기·고르기는 모두 이 창에서 하고, X·바깥 누르기·Esc·휴대폰 뒤로 가기로 닫힌다.
import { $ } from './state.js';

const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
let now = null, skip = 0;
const back = () => { if (skip) { skip--; return } if (now) drop() };
if (typeof window !== 'undefined') {
  addEventListener('popstate', back);
  addEventListener('keydown', e => { if (e.key === 'Escape' && now) closeSheet() });
}
export const rest = on => { for (const e of document.querySelectorAll('header.top,main,nav.tabs')) e.inert = on };
function drop() {
  const { box, from, onClose } = now; now = null; box.remove(); rest(false); document.documentElement.classList.remove('mixing');
  onClose?.(); // 기록을 넣고 화면을 다시 그려 누른 단추가 바뀌었으면 새 단추로, 없어졌으면 ＋ 단추로 간다
  (from?.isConnected ? from : (from?.id && $('#' + from.id)) || $('#fab'))?.focus({ preventScroll: true });
}
export function sheet(title, html, { onClose, cls = '' } = {}) {
  const from = now ? now.from : document.activeElement; // 이어서 연 창도 닫으면 처음 누른 곳으로 돌아간다
  if (now) { const o = now; now = null; o.box.remove(); o.onClose?.() } else history.pushState({ sheet: 1 }, '');
  const box = document.createElement('div'); box.className = 'sheet ' + cls;
  box.innerHTML = `<div class="sh-in" role="dialog" aria-modal="true" aria-labelledby="shT"><div class="sh-top"><h2 id="shT">${title}</h2><button type="button" class="mix-x" id="shX" aria-label="닫기">${X}</button></div><div class="sh-body" id="shB">${html}</div></div>`;
  now = { box, onClose, from }; document.body.append(box); rest(true); document.documentElement.classList.add('mixing');
  $('#shX').onclick = closeSheet; box.addEventListener('pointerdown', e => { if (e.target === box) closeSheet() });
  $('#shX').focus({ preventScroll: true });
  return $('#shB');
}
export const sheetOpen = () => !!now;
export function closeSheet() { if (!now) return; drop(); if (history.state?.sheet) { skip++; history.back() } }
