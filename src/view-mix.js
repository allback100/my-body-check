// '내 사진과 겹쳐 보기': 고른 사진 위에 3D 몸을 겹쳐 체형을 견주어 본다.
// 사진은 이 화면이 열려 있는 동안 메모리에서만 쓰고, 저장하거나 어디로 보내지 않는다(사용자가 '사진 저장'을 누를 때만 파일로 만든다).
import { Stage } from './stage.js';
import { $, toast } from './state.js';

let st = null, photo = null, box = null, opener = null, items = [], who = 0, onKey = null, onPop = null, ro = null;
const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

export async function openMix(file, B, bodies, from) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { toast('사진을 열지 못했어요. 다른 사진으로 해 주세요'); return }
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  photo = c; items = bodies;
  if (box) { $('#mixImg').src = c.toDataURL('image/jpeg', .92); layout(); reset(); return }
  opener = from; build(B);
}

function build(B) {
  box = document.createElement('div'); box.className = 'mix'; box.id = 'mix';
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'mixT');
  box.innerHTML = `<div class="mix-top"><h2 id="mixT">내 사진과 겹쳐 보기</h2><button class="mix-x" id="mixX" aria-label="닫기">${ICON_X}</button></div>
  <div class="mix-area" id="mixArea"><div class="mix-box" id="mixBox"><img id="mixImg" alt="고른 사진"><div class="mix-3d" id="mix3d"></div><p class="mix-hint" id="mixHint">3D 몸을 끌어서 사진 속 몸에 맞추세요</p></div></div>
  <div class="mix-ctl">
  ${items.length > 1 ? '<div class="seg" id="mixWho" role="group" aria-label="겹칠 몸"><button data-v="0" aria-pressed="true">내 3D 몸</button><button data-v="1" aria-pressed="false">같은 키 평균 몸</button></div>' : ''}
  <label class="rng"><span>진하기</span><input type="range" id="mixA" min="15" max="100" value="60"></label>
  <label class="rng"><span>크기</span><input type="range" id="mixZ" min="40" max="300" value="100"></label>
  <div class="mix-btns"><button class="btn2" id="mixRe">처음 위치로</button><button class="btn2" id="mixNew">다른 사진</button><button class="btn2 strong" id="mixSave">사진 저장</button></div>
  <input type="file" id="mixFile" accept="image/*" hidden>
  <p class="sub">사진은 이 화면에서만 써요. 기기에 남기거나 어디로 보내지 않아요.</p></div>`;
  document.body.append(box); document.documentElement.classList.add('mixing');
  $('#mixImg').src = photo.toDataURL('image/jpeg', .92);
  st = new Stage($('#mix3d'), B, { free: true }); st.theme('light');
  st.onmove = () => { $('#mixZ').value = Math.round(st.zoom * 100); $('#mixHint')?.remove() };
  who = 0; show(); layout(); reset();
  ro = new ResizeObserver(layout); ro.observe($('#mixArea'));
  $('#mixA').oninput = e => { st.r.domElement.style.opacity = e.target.value / 100 };
  $('#mixA').oninput({ target: $('#mixA') });
  $('#mixZ').oninput = e => { st.zoom = e.target.value / 100; st.dirty = true };
  $('#mixRe').onclick = reset;
  $('#mixNew').onclick = () => $('#mixFile').click();
  $('#mixFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) openMix(f, B, items) };
  $('#mixSave').onclick = save;
  $('#mixX').onclick = () => close(true);
  $('#mixWho')?.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; who = +b.dataset.v; for (const x of $('#mixWho').children) x.setAttribute('aria-pressed', x === b); show() });
  onKey = e => { if (e.key === 'Escape') close(true) }; addEventListener('keydown', onKey);
  // 휴대폰 뒤로 가기로 닫히게
  history.pushState({ mix: 1 }, ''); onPop = () => close(false); addEventListener('popstate', onPop);
  $('#mixX').focus();
}

function show() { st.set([{ ...items[who], paint: null }]) }
function reset() { st.yaw = st.toYaw = 0; st.pitch = 0; st.px = st.py = 0; st.zoom = 1; $('#mixZ').value = 100; st.dirty = true }
// 사진 비율 그대로 화면 안에 꽉 차게
function layout() {
  if (!box) return;
  const a = $('#mixArea'), W = a.clientWidth, H = a.clientHeight, r = photo.width / photo.height;
  let w = W, h = w / r; if (h > H) { h = H; w = h * r }
  Object.assign($('#mixBox').style, { width: w + 'px', height: h + 'px' });
}

async function save() {
  st.draw();
  const c = document.createElement('canvas'); c.width = photo.width; c.height = photo.height; const x = c.getContext('2d');
  x.drawImage(photo, 0, 0); x.globalAlpha = $('#mixA').value / 100; x.drawImage(st.r.domElement, 0, 0, c.width, c.height);
  const d = new Date(), name = `내몸체크-겹쳐보기-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.jpg`;
  if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'image', name, data: c.toDataURL('image/jpeg', .9) })); toast('저장할 곳을 골라 주세요'); return }
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); if (!blob) { toast('사진을 만들지 못했어요'); return }
  const f = new File([blob], name, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [f] }); return } catch (e) { if (e.name === 'AbortError') return } }
  const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  toast('사진을 저장했어요');
}

function close(byUser) {
  if (!box) return;
  removeEventListener('keydown', onKey); removeEventListener('popstate', onPop); ro?.disconnect();
  st.dispose(); st = null; box.remove(); box = null; photo = null; document.documentElement.classList.remove('mixing');
  if (byUser && history.state?.mix) history.back();
  opener?.focus();
}
export const mixOpen = () => !!box;
