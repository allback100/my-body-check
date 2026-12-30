// 숫자 맞추기 칸: −, ＋ 로 바꾸고, 길게 누르면 계속 바뀌고, 숫자를 눌러 직접 쓸 수도 있다. 운동 기록과 인바디 넣기 창이 같이 쓴다
import { $, val, mark, esc } from './state.js';
import { clamp } from './calc.js';

export const stepper = (id, label, unit, v, x = '', cap) => `<div class="stp ${x}"><span id="${id}L">${label}</span><div><button type="button" data-by="-1" data-for="${id}" aria-label="${label} 줄이기">−</button><label class="in"><input id="${id}" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(v)}" aria-labelledby="${id}L"><em>${unit}</em></label><button type="button" data-by="1" data-for="${id}" aria-label="${label} 늘리기">＋</button></div>${cap == null ? '' : `<small id="${id}C">${cap}</small>`}</div>`;
// 숫자 칸의 폭을 글자 수에 맞춰 숫자와 단위가 붙어 보이게 한다
const fitWidth = e => e.style.setProperty('--n', Math.max(1, e.value.length));
export function putStep(id, v) { const e = $('#' + id); if (!e) return; e.value = v ?? ''; mark(id, false); fitWidth(e) }
// rule(id) → [한 번에 바뀌는 양, 가장 작은 값, 가장 큰 값, 빈칸에서 누르면 들어가는 값]. seen(id): 바뀔 때마다 부른다
export function bindSteps(el, rule, seen = () => {}) {
  const bump = (b, k = 1) => {
    const id = b.dataset.for, up = +b.dataset.by, t = val(id), v = Number(t), [by, lo, hi, from] = rule(id, up, v);
    putStep(id, t === '' || !Number.isFinite(v) ? from : clamp(Math.round((v + up * by * k) * 100) / 100, lo, hi)); $('#' + id).dataset.own = 1; seen(id);
  };
  let wait = 0, held = false, n = 0; const stop = () => { clearTimeout(wait); clearInterval(wait) };
  el.querySelectorAll('.stp button').forEach(b => {
    b.onclick = () => { if (held) { held = false; return } bump(b) };
    b.onpointerdown = () => { held = false; n = 0; stop(); wait = setTimeout(() => { held = true; wait = setInterval(() => b.isConnected ? bump(b, rule(b.dataset.for, 1, 0)[0] < .5 && ++n > 12 ? 5 : 1) : stop(), 90) }, 450) }; // 0.1씩 바뀌는 칸은 오래 누르면 0.5씩
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.oncontextmenu = e => e.preventDefault();
  });
  el.querySelectorAll('.stp input').forEach(e => { fitWidth(e); e.onfocus = () => setTimeout(() => document.activeElement === e && e.select()); e.oninput = () => { e.dataset.own = 1; mark(e.id, false); fitWidth(e); seen(e.id) } });
}
