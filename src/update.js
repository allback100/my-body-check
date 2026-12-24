// 새 버전 확인: 사이트에 더 새로운 버전이 올라와 있으면 위쪽에 알려 주고, 누르면 새로 받아 연다
import { $, toast } from './state.js';
import { ico } from './img.js';

/* global __VERSION__ */
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false };
const site = () => /github\.io$|^localhost$|^127\./.test(location.hostname);
export async function checkUpdate(tell) {
  if (!site()) return tell && toast('이 화면에서는 새 버전을 확인할 수 없어요');
  let v; try { v = (await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).version } catch { return tell && toast('인터넷 연결을 확인해 주세요') }
  if (!/^\d+\.\d+\.\d+$/.test(v) || !newer(v, __VERSION__)) return tell && toast('가장 새로운 버전이에요');
  $('#newV')?.remove(); const b = document.createElement('div'); b.id = 'newV'; b.className = 'newv'; b.innerHTML = `${ico('update')}<span>새 버전 ${v}이 나왔어요</span><button type="button" class="btn2">바꾸기</button>`;
  document.querySelector('main').before(b);
  b.querySelector('button').onclick = async e => { e.target.disabled = true; e.target.textContent = '받는 중'; try { await fetch(location.href.split('#')[0], { cache: 'reload' }) } catch { /* 그래도 다시 연다 */ } location.reload() };
}
