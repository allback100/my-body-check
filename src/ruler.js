// 키 넣기의 줄자: 주황 막대를 위아래로 밀어 아이 머리에 맞춘다. 0.1cm 는 −, ＋ 나 화살표 글쇠로 맞춘다
import { n1 } from './state.js';
import { clamp } from './calc.js';
import { IMG } from './img.js';
import { picOf } from './figure.js';

const SPAN = 20, LO = 30, HI = 220; // 한 번에 보이는 길이(cm), 넣을 수 있는 가장 작은 키와 큰 키
export const RULER = `<div class="ruly wide" id="gRul"><div class="rl-b"><svg class="rl-w" aria-hidden="true"></svg><div class="rl-p"><img alt=""></div><i class="rl-l" hidden></i><div class="rl-h" role="slider" tabindex="0" aria-label="키 맞추기" aria-valuemin="${LO}" aria-valuemax="${HI}"><i></i><b></b></div></div>
  <div class="rl-f"><button type="button" class="rnd" data-by="-1" aria-label="0.1cm 줄이기">−</button><p class="sub">막대를 위아래로 밀어요</p><button type="button" class="rnd" data-by="1" aria-label="0.1cm 늘리기">＋</button></div><p class="fd-n" id="gRulN"><small></small><b></b></p></div>`;
/* show({ v, on, last, m, sex, small, big }): v 는 막대가 가리킬 키, on 은 이번에 맞춘 값인지(아니면 흐리게), last 는 지난번 키. pick(v): 막대를 옮겼을 때 */
export function ruler(el, pick) {
  const box = el.querySelector('.rl-b'), svg = el.querySelector('svg'), img = el.querySelector('img'), was = el.querySelector('.rl-l'), h = el.querySelector('.rl-h'), [small, big] = el.querySelectorAll('#gRulN > *'); let v = 110, lo = null, now = {}, drag = null;
  const draw = () => {
    const H = box.clientHeight, W = 92, p = H / SPAN; if (!H) return; const top = lo + SPAN - 62 / p, low = lo + SPAN * .42; // 값 이름표가 잘리지 않고, 아이 얼굴이 늘 보이는 자리
    if (v > top) lo += v - top; else if (v < low) lo += v - low; const Y = c => H - (c - lo) * p; let g = '';
    for (let c = Math.ceil(lo - 1); c <= lo + SPAN + 1; c++) { if (c < 0) continue; const b = c % 5 === 0; g += `<path d="M0 ${Y(c).toFixed(1)}H${b ? 32 : 18}" stroke-width="${b ? 3 : 2}"/>` + (b ? `<text x="40" y="${(Y(c) + 5).toFixed(1)}">${c}</text>` : '') }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = g; h.style.top = Y(v) + 'px'; img.style.top = Y(v) - 2 + 'px'; img.style.height = (now.m != null && now.m < 12 ? Math.min(box.clientWidth - W, H * .75) : H * 1.35) + 'px'; // 누운 아기는 자를 가리지 않게 칸 안에
    was.hidden = now.last == null || Y(now.last) < 0 || Y(now.last) > H; was.style.top = Y(now.last ?? 0) + 'px';
    h.classList.toggle('idle', !now.on); h.querySelector('b').innerHTML = `${n1(v)}<small>cm</small>`; h.setAttribute('aria-valuenow', v); h.setAttribute('aria-valuetext', `${n1(v)}cm${now.on ? '' : ', 아직 맞추지 않았어요'}`);
  };
  const to = x => { x = Math.round(clamp(x, LO, HI) * 10) / 10; v = x; now.on = true; draw(); pick(x) };
  const start = e => { if (e.button) return; e.preventDefault(); h.focus({ preventScroll: true }); drag = { y: e.clientY, v }; e.currentTarget.setPointerCapture(e.pointerId) };
  for (const t of [h, svg]) { t.onpointerdown = start; t.onpointermove = e => { if (drag) to(drag.v + (drag.y - e.clientY) / (box.clientHeight / SPAN)) }; t.onpointerup = () => { if (drag) { drag = null; to(v) } }; t.onpointercancel = () => { drag = null } }
  h.onkeydown = e => { const s = { ArrowUp: .1, ArrowRight: .1, ArrowDown: -.1, ArrowLeft: -.1, PageUp: 1, PageDown: -1 }[e.key]; if (s) { e.preventDefault(); to(v + s) } };
  let tm = 0, held = false; const stop = () => { clearTimeout(tm); clearInterval(tm) };
  el.querySelectorAll('.rnd').forEach(b => { const s = b.dataset.by / 10; b.onclick = () => { if (held) { held = false; return } to(v + s) }; b.onpointerdown = () => { held = false; stop(); tm = setTimeout(() => { held = true; tm = setInterval(() => b.isConnected ? to(v + s) : stop(), 70) }, 400) }; b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.oncontextmenu = e => e.preventDefault() });
  if (window.ResizeObserver) new ResizeObserver(() => lo != null && draw()).observe(box);
  return { show(o) {
    now = o; if (drag) { small.textContent = o.small; big.textContent = o.big; return } if (lo == null || o.v < lo || o.v > lo + SPAN) lo = o.v - SPAN * .66; v = o.v;
    const src = o.m != null && o.m < 12 ? IMG.baby : picOf(o.m ?? 60, o.sex); if (img.getAttribute('src') !== src) img.src = src; img.className = o.m != null && o.m < 12 ? 'bb' : ''; small.textContent = o.small; big.textContent = o.big; draw();
  } };
}
