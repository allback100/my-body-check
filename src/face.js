// 내 얼굴: 사진에서 얼굴 특징점을 찾아 작은 사진으로 저장하고, 3D 머리에 그 얼굴을 입힌다.
// 얼굴 찾기 프로그램(약 2MB)만 인터넷에서 받고, 사진은 기기 밖으로 나가지 않는다.
import { $, S, save, toast, choice, onChoice } from './state.js';
import { sheet, closeSheet } from './ui.js';
import { anchors, affine, readTone, bake } from './facefit.js';
import BASE from './data/face-mean.js';

const CDN = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/', N = 384;
const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const pairs = a => Array.from({ length: 68 }, (_, i) => [a[i * 2], a[i * 2 + 1]]);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })] };

/* 얼굴 찾기 */
let api = null;
function load() {
  return api ??= (async () => {
    if (!window.faceapi) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = CDN + 'dist/face-api.js'; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('load')) }; document.head.append(s) });
    const f = window.faceapi; await Promise.all([f.nets.tinyFaceDetector.loadFromUri(CDN + 'model'), f.nets.faceLandmark68Net.loadFromUri(CDN + 'model')]); return f;
  })().catch(e => { api = null; throw e });
}
const limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('time')), ms))]);
// 가장 큰 얼굴의 특징점 68개(그림 좌표). 못 찾으면 null
async function find(c) {
  const f = await limit(load(), 45000);
  for (const inputSize of [416, 608, 224]) {
    const a = await limit(f.detectAllFaces(c, new f.TinyFaceDetectorOptions({ inputSize, scoreThreshold: .35 })).withFaceLandmarks(), 45000);
    if (a.length) return a.sort((x, y) => y.detection.box.width - x.detection.box.width)[0].landmarks.positions.map(q => [q.x, q.y]);
  }
  return null;
}

/* 3D 에 넘길 얼굴 */
let key = 0, cache = null;
export const faceTone = () => S.face?.skin || S.face?.hair ? S.face : null;
export const faceStyle = () => S.face && S.face.style !== 'auto' ? S.face.style : undefined;
export async function faceMap() {
  const f = S.face; if (!f?.pts) return null; if (cache?.src === f.img && cache.at === f.pts) return cache.out;
  const i = new Image(); i.src = f.img; await i.decode(); const [, g] = canvas(N, N); g.drawImage(i, 0, 0, N, N);
  const pts = pairs(f.pts).map(p => [p[0] / 1000, p[1] / 1000]);
  const out = { key: ++key, pts, w: N, h: N, data: bake(g.getImageData(0, 0, N, N).data, N, N, pts, f.skin ? rgb(f.skin) : null) };
  cache = { src: f.img, at: f.pts, out }; return out;
}
export function avatar() { const a = $('#ava'); a.hidden = !S.face; $('#avaN').hidden = !!S.face; if (S.face) a.src = S.face.img; $('#avaB').setAttribute('aria-label', S.face ? '내 얼굴 바꾸기' : '내 얼굴 등록하기') }

// 사진 c 에서 특징점 pts 둘레를 잘라 저장한다
function keep(c, pts, style) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.max(x1 - x0, y1 - y0) * 1.75, X = (x0 + x1) / 2 - s / 2, Y = (y0 + y1) / 2 - s * .58;
  const [o, g] = canvas(N, N); g.fillStyle = '#dfe6ea'; g.fillRect(0, 0, N, N); g.drawImage(c, X, Y, s, s, 0, 0, N, N);
  const rel = pts.map(p => [(p[0] - X) / s, (p[1] - Y) / s]), t = readTone(g.getImageData(0, 0, N, N).data, N, N, rel);
  S.face = { img: o.toDataURL('image/jpeg', .86), pts: rel.flat().map(v => Math.round(v * 1000)), skin: t.skin ? hex(t.skin) : '', hair: t.hair ? hex(t.hair) : '', style: style || S.face?.style || 'auto' };
  save();
}
// 예전 버전에서 저장한 얼굴(특징점 없음)은 한 번 자동으로 찾아 3D 에 입힌다
export async function upgrade(done) {
  const f = S.face; if (!f || f.pts) return;
  try {
    const i = new Image(); i.src = f.img; await i.decode(); const [c, g] = canvas(560, 560); g.fillStyle = '#cfd6da'; g.fillRect(0, 0, 560, 560); g.drawImage(i, 80, 80, 400, 400);
    const p = await find(c); if (!p || S.face !== f) return; keep(c, p, f.style); done(); toast('등록해 둔 얼굴을 3D 몸에 입혔어요');
  } catch { /* 인터넷이 없으면 다음에 다시 */ }
}

/* 화면 */
let onChange = () => {};
export function initFace(f) { onChange = f; $('#avaB').onclick = faceSheet }
export function faceSheet() {
  const f = S.face, b = sheet('내 얼굴', `<div class="facerow">${f ? `<img class="facepic" src="${f.img}" alt="등록한 얼굴">` : '<span class="facepic none" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg></span>'}
  <p>${f?.pts ? '이 얼굴을 3D 몸에 입혔어요.' : f ? '이 사진에서는 눈과 입의 자리를 아직 못 찾았어요. 사진을 다시 골라 주세요.' : '사진 한 장이면 3D 몸이 내 얼굴이 돼요. 얼굴 모양, 피부색, 머리색도 같이 맞춰요.'}</p></div>
  <button type="button" class="btn" id="faceAdd">${f ? '다른 사진으로 바꾸기' : '얼굴 사진 고르기'}</button><input type="file" id="faceFile" accept="image/*" hidden>
  ${f ? `<div class="set flat"><b>머리 모양</b>${choice('faceHair', [['auto', '자동'], ['short', '짧은 머리'], ['bob', '단발']], f.style, '머리 모양')}</div><button type="button" class="btn2 danger full" id="faceDel">얼굴 지우기</button>` : ''}
  <ul class="tips"><li>정면을 보고, 밝은 곳에서 찍은 사진이 가장 좋아요.</li><li>앞머리나 안경이 얼굴을 많이 가리면 덜 비슷해요.</li><li>사진은 이 기기 안에서만 써요. 얼굴을 찾는 프로그램(약 2MB)만 처음 한 번 받아요.</li></ul>`);
  $('#faceAdd').onclick = () => $('#faceFile').click();
  $('#faceFile').onchange = e => { const x = e.target.files[0]; e.target.value = ''; if (x) pick(x, b) };
  if (f) { onChoice('faceHair', v => { S.face.style = v; save(); onChange() }); $('#faceDel').onclick = () => { S.face = null; save(); closeSheet(); onChange(); toast('등록한 얼굴을 지웠어요') } }
}

async function pick(file, b) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { toast('사진을 열지 못했어요. 다른 사진으로 해 주세요'); return }
  const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), W = Math.max(1, Math.round(bmp.width * k)), H = Math.max(1, Math.round(bmp.height * k)), [src, g] = canvas(W, H); g.drawImage(bmp, 0, 0, W, H); bmp.close?.();
  if (!b.isConnected) return;
  b.innerHTML = '<div class="note" role="status">사진에서 얼굴을 찾고 있어요. 처음에는 조금 걸려요.<div class="prog"><i class="run"></i></div></div>';
  let pts = null, why = '';
  try { pts = await find(src); if (!pts) why = '얼굴을 저절로 찾지 못했어요. 사진에서 얼굴을 눌러 주세요.' } catch { why = '얼굴 찾기 프로그램을 받지 못했어요. 사진에서 얼굴을 눌러 직접 맞출 수 있어요.' }
  if (b.isConnected) adjust(b, src, pts, why);
}

// 두 눈과 입의 점을 보여 주고, 어긋나면 끌어서 고치게 한다
function adjust(b, src, base, why) {
  let P = base && anchors(base), view = null, drag = -1, moved = false;
  b.innerHTML = `<p class="sub" id="fpT"></p><div class="fp-area" id="fpArea"><canvas id="fpCv" aria-label="고른 사진. 두 눈과 입에 점을 맞추세요"></canvas></div>
  <div class="btns two"><button type="button" class="btn2" id="fpBack">다른 사진</button><button type="button" class="btn" id="fpOk">3D에 입히기</button></div>`;
  const cv = $('#fpCv'), W = src.width, H = src.height, say = t => { $('#fpT').textContent = t };
  const frame = () => { // 얼굴 둘레만 크게 보여 준다
    if (!P) return [0, 0, W, H];
    const d = Math.max(Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), Math.hypot(P[2][0] - (P[0][0] + P[1][0]) / 2, P[2][1] - (P[0][1] + P[1][1]) / 2)), cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3, s = d * 4.2; return [cx - s / 2, cy - s / 2, s, s];
  };
  const draw = () => {
    if (!cv.isConnected) return;
    view ??= frame(); const [x, y, w, h] = view, cw = Math.min($('#fpArea').clientWidth || 300, 460, Math.max(220, innerHeight * .5) * w / h), s = cw / w, dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = cw * dpr; cv.height = h * s * dpr; cv.style.width = cw + 'px'; const q = cv.getContext('2d'); q.scale(dpr, dpr); q.fillStyle = '#0c1419'; q.fillRect(0, 0, cw, h * s); q.drawImage(src, -x * s, -y * s, W * s, H * s);
    if (P) P.forEach((p, i) => { const X = (p[0] - x) * s, Y = (p[1] - y) * s; q.beginPath(); q.arc(X, Y, 11, 0, 7); q.lineWidth = 3; q.strokeStyle = '#fff'; q.fillStyle = i < 2 ? '#1f6a93aa' : '#ea6a2aaa'; q.fill(); q.stroke(); q.font = '700 12px sans-serif'; q.textAlign = 'center'; q.lineWidth = 3; q.strokeStyle = '#000a'; q.strokeText(['눈', '눈', '입'][i], X, Y - 17); q.fillStyle = '#fff'; q.fillText(['눈', '눈', '입'][i], X, Y - 17) });
    $('#fpOk').disabled = !P;
  };
  const at = e => { const r = cv.getBoundingClientRect(); return [view[0] + (e.clientX - r.left) / r.width * view[2], view[1] + (e.clientY - r.top) / r.height * view[3]] };
  cv.onpointerdown = e => {
    const p = at(e);
    if (!P) { const d = Math.min(W, H) * .055; P = [[p[0] - d, p[1] - d * .6], [p[0] + d, p[1] - d * .6], [p[0], p[1] + d * 1.5]]; view = null; moved = true; say('점 3개를 두 눈과 입 가운데로 끌어다 놓아 주세요.'); return draw() }
    drag = P.map(q => Math.hypot(q[0] - p[0], q[1] - p[1])).reduce((m, d, i, a) => d < a[m] ? i : m, 0); if (Math.hypot(P[drag][0] - p[0], P[drag][1] - p[1]) > view[2] * .16) drag = -1; else cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = e => { if (drag < 0) return; P[drag] = at(e); moved = true; draw() };
  cv.onpointerup = cv.onpointercancel = () => { drag = -1 };
  $('#fpBack').onclick = faceSheet;
  $('#fpOk').onclick = () => {
    const from = base || pairs(BASE), a = anchors(from), pts = moved ? from.map(affine(a, P)) : from;
    if (Math.abs((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1])) < 40) { say('두 눈과 입의 점이 너무 붙어 있어요. 조금 더 벌려 주세요.'); return }
    keep(src, pts); closeSheet(); onChange(true); toast('내 얼굴을 3D 몸에 입혔어요');
  };
  // 옆얼굴이면 코가 한쪽 눈에 몰린다
  const side = base && (() => { const [l, r] = anchors(base), n = base[30], t = ((n[0] - l[0]) * (r[0] - l[0]) + (n[1] - l[1]) * (r[1] - l[1])) / ((r[0] - l[0]) ** 2 + (r[1] - l[1]) ** 2); return t < .28 || t > .72 })();
  say(why || (side ? '얼굴을 찾았어요. 그런데 옆을 보고 있어서 정면 사진보다 덜 비슷할 수 있어요.' : '얼굴을 찾았어요. 점이 두 눈과 입에 있으면 그대로 누르고, 어긋나면 끌어서 맞춰 주세요.')); draw();
  const ro = new ResizeObserver(draw); ro.observe($('#fpArea'));
}
