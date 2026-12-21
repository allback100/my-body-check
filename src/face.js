// 내 얼굴: 사진에서 얼굴 자리를 골라 작은 동그란 사진으로 저장하고, 피부색·머리색을 3D 몸에 맞춘다
import { $, S, save, toast } from './state.js';

const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)); let h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function rgb([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
const mean = a => a.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map(v => v / (a.length || 1));
// 조명 때문에 사진 색이 너무 밝거나 어두워도 3D 몸에는 알맞은 범위로 맞춘다
export function toneOf(skinPx, hairPx) {
  const out = {};
  if (skinPx.length > 20) { const [h, s, l] = hsl(mean(skinPx)); out.skin = hex(rgb([Math.min(Math.max(h, 8), 40), Math.min(Math.max(s, .25), .6), Math.min(Math.max(l, .52), .8)])) }
  if (hairPx.length > 20) { hairPx.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); const [h, s, l] = hsl(mean(hairPx.slice(0, Math.ceil(hairPx.length * .5)))); out.hair = hex(rgb([h, Math.min(s, .5), Math.min(Math.max(l, .06), .42)])) }
  return out;
}
export const faceTone = () => S.tone && (S.tone.skin || S.tone.hair) ? S.tone : null;

export function faceCard() {
  return `<div class="card facec"><div class="facerow">${S.face ? `<img class="facepic" src="${S.face}" alt="내 얼굴">` : '<span class="facepic none" aria-hidden="true"></span>'}
  <div><h2>내 얼굴</h2><p class="sub">${S.face ? '사진의 피부색과 머리색을 3D 몸에 맞췄어요.' : '사진에서 얼굴을 골라 등록하면 3D 몸의 피부색과 머리색이 나와 비슷해져요.'}</p></div></div>
  <div class="btns"><button type="button" class="btn2" id="faceAdd">${S.face ? '다른 사진으로 바꾸기' : '사진에서 얼굴 등록'}</button>${S.face ? '<button type="button" class="btn2" id="faceDel">지우기</button>' : ''}</div>
  <input type="file" id="faceFile" accept="image/*" hidden><p class="sub">사진은 이 기기 안에서만 써요. 얼굴 부분만 작게 잘라 저장하고, 어디로도 보내지 않아요.</p></div>`;
}
export function bindFace(onChange) {
  $('#faceAdd').onclick = () => $('#faceFile').click();
  $('#faceFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) pick(f, onChange) };
  $('#faceDel')?.addEventListener('click', () => { S.face = ''; S.tone = null; save(); onChange(); toast('얼굴 등록을 지웠어요') });
}
export function avatar() {
  const a = $('#ava'); if (!a) return;
  a.hidden = !S.face; if (S.face) a.src = S.face;
}

async function pick(file, onChange) {
  let bmp;
  try { bmp = await createImageBitmap(file) } catch { try { bmp = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file) }) } catch { toast('사진을 열지 못했어요'); return } }
  const k = Math.min(1, 720 / Math.max(bmp.width, bmp.height)), W = Math.round((bmp.naturalWidth || bmp.width) * k), H = Math.round((bmp.naturalHeight || bmp.height) * k);
  const src = document.createElement('canvas'); src.width = W; src.height = H; src.getContext('2d', { willReadFrequently: true }).drawImage(bmp, 0, 0, W, H); bmp.close?.();
  const box = document.createElement('div'); box.className = 'fpick'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '얼굴 고르기');
  box.innerHTML = `<div class="fp-in"><h2>얼굴을 눌러 주세요</h2><p class="sub">동그라미가 얼굴에 맞도록 사진을 누르거나 끌고, 크기를 맞춰 주세요.</p>
  <div class="fp-area" id="fpArea"><canvas id="fpCv"></canvas></div>
  <label class="rng"><span>크기</span><input type="range" id="fpZ" min="12" max="90" value="36"></label>
  <div class="btns"><button type="button" class="btn2" id="fpNo">취소</button><button type="button" class="btn" id="fpOk">이 얼굴로 저장</button></div></div>`;
  document.body.append(box); document.documentElement.classList.add('mixing');
  const cv = $('#fpCv'), area = $('#fpArea'); let cx = W / 2, cy = H * .38, sz = 36;
  const unit = () => Math.min(W, H);
  try { if (window.FaceDetector) { const f = await new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }).detect(src); if (f[0]) { const b = f[0].boundingBox; cx = b.x + b.width / 2; cy = b.y + b.height / 2; sz = Math.min(90, Math.max(12, Math.round(b.width * 1.15 / unit() * 100))); $('#fpZ').value = sz } } } catch { }
  const draw = () => {
    const w = Math.min(area.clientWidth || 300, 520), s = w / W; cv.width = Math.round(W * s); cv.height = Math.round(H * s); cv.style.width = cv.width + 'px';
    const x = cv.getContext('2d'); x.drawImage(src, 0, 0, cv.width, cv.height);
    const r = sz / 100 * unit() / 2 * s; x.fillStyle = '#0006'; x.beginPath(); x.rect(0, 0, cv.width, cv.height); x.arc(cx * s, cy * s, r, 0, 7); x.fill('evenodd');
    x.lineWidth = 3; x.strokeStyle = '#fff'; x.beginPath(); x.arc(cx * s, cy * s, r, 0, 7); x.stroke();
  };
  const at = e => { const q = cv.getBoundingClientRect(); cx = Math.max(0, Math.min(W, (e.clientX - q.left) / q.width * W)); cy = Math.max(0, Math.min(H, (e.clientY - q.top) / q.height * H)); draw() };
  cv.style.touchAction = 'none'; let down = false;
  cv.onpointerdown = e => { down = true; cv.setPointerCapture(e.pointerId); at(e) }; cv.onpointermove = e => down && at(e); cv.onpointerup = cv.onpointercancel = () => down = false;
  $('#fpZ').oninput = e => { sz = +e.target.value; draw() };
  const close = () => { box.remove(); document.documentElement.classList.remove('mixing'); removeEventListener('keydown', esc); removeEventListener('resize', draw) };
  const esc = e => { if (e.key === 'Escape') close() };
  addEventListener('keydown', esc); addEventListener('resize', draw);
  $('#fpNo').onclick = close;
  $('#fpOk').onclick = () => {
    const d = sz / 100 * unit(), g = src.getContext('2d'), px = (x0, y0, w, h) => { x0 = Math.round(Math.max(0, x0)); y0 = Math.round(Math.max(0, y0)); w = Math.round(Math.min(W - x0, w)); h = Math.round(Math.min(H - y0, h)); const out = []; if (w < 2 || h < 2) return out; const a = g.getImageData(x0, y0, w, h).data; for (let i = 0; i < a.length; i += 4) out.push([a[i], a[i + 1], a[i + 2]]); return out };
    // 피부: 얼굴 가운데 볼·이마 쪽에서 눈썹·입처럼 유난히 어둡거나 붉은 곳을 뺀다
    const sk = px(cx - d * .22, cy - d * .05, d * .44, d * .3).filter(([r, g, b]) => r > 70 && r > g && g > b * .8 && r - b > 12 && (r + g + b) / 3 > 80);
    const hr = px(cx - d * .4, cy - d * .78, d * .8, d * .32);
    const o = document.createElement('canvas'); o.width = o.height = 128; const x = o.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); x.drawImage(src, cx - d / 2, cy - d / 2, d, d, 0, 0, 128, 128);
    S.face = o.toDataURL('image/jpeg', .82); S.tone = toneOf(sk, hr); save(); close(); onChange();
    toast(sk.length > 20 ? '내 얼굴을 등록하고 3D 색을 맞췄어요' : '얼굴은 저장했는데 피부색을 읽지 못했어요. 얼굴이 크게 보이는 사진이면 더 잘 맞아요');
  };
  draw(); $('#fpOk').focus();
}
