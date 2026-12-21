// 사진 속 글자 읽기. 글자 인식 프로그램(tesseract.js)은 처음 쓸 때만 내려받고, 사진은 이 기기 안에서만 읽는다.
import { parseSheet } from './sheet.js';

const LIB = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';
let lib = null;
const load = () => lib || (lib = new Promise((ok, no) => {
  if (window.Tesseract) return ok(window.Tesseract);
  const s = document.createElement('script');
  s.src = LIB; s.crossOrigin = 'anonymous';
  s.onload = () => window.Tesseract ? ok(window.Tesseract) : no(new Error('load'));
  s.onerror = () => { lib = null; s.remove(); no(new Error('load')) };
  document.head.append(s);
}));

// 사진을 읽기 좋게: 긴 변 2000px 안팎, 회색, 밝기 차이를 넓힌다
async function prep(file) {
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }) }
  catch {
    img = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); ok(i) }; i.onerror = () => no(new Error('image')); i.src = u });
  }
  const w0 = img.width, h0 = img.height, sc = Math.min(2.5, 2200 / Math.max(w0, h0));
  const c = document.createElement('canvas'); c.width = Math.round(w0 * sc); c.height = Math.round(h0 * sc);
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data, hist = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) { const y = p[i] * .299 + p[i + 1] * .587 + p[i + 2] * .114 | 0; p[i] = y; hist[y]++ }
  // 아래위 2%를 잘라 낸 범위로 밝기를 늘린다
  const n = p.length / 4; let lo = 0, hi = 255, s = 0;
  while (lo < 255 && (s += hist[lo]) < n * .02) lo++;
  s = 0; while (hi > 0 && (s += hist[hi]) < n * .02) hi--;
  const k = 255 / Math.max(1, hi - lo);
  for (let i = 0; i < p.length; i += 4) { const y = Math.max(0, Math.min(255, (p[i] - lo) * k)); p[i] = p[i + 1] = p[i + 2] = y }
  g.putImageData(d, 0, 0);
  return c;
}

// 두 번째 읽기용: 주변 밝기와 비교해 흑백으로 바꾼다. 그림자나 색 배경이 있는 결과지에 강하다
function binar(src) {
  const W = src.width, H = src.height, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, W, H), p = d.data, I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += p[(y * W + x) * 4]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row } }
  const mean = (x, y, r) => { const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1); return (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0)) };
  const R = Math.max(8, Math.round(Math.min(W, H) / 40)), rs = Math.max(1, Math.round(Math.min(W, H) / 900));
  // 작은 점(잡음)은 주변과 평균 내어 지우고, 넓은 주변보다 확실히 어두운 곳만 글자로 본다
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const m = mean(x, y, R), v = mean(x, y, rs), i = (y * W + x) * 4, o = v < m * .8 && m - v > 28 ? 0 : 255; p[i] = p[i + 1] = p[i + 2] = o;
  }
  g.putImageData(d, 0, 0);
  return c;
}
const CORE = ['age', 'cm', 'kg', 'pbf'];
// 첫 번째 결과를 그대로 두고, 비어 있는 값만 두 번째 결과로 채운다
export function merge(a, b) {
  const o = { ...a, seg: { lean: { ...a.seg.lean }, fat: { ...a.seg.fat } } };
  for (const k of [...CORE, 'smm', 'sex']) if (o[k] == null && b[k] != null) o[k] = b[k];
  for (const t of ['lean', 'fat']) for (const k in b.seg[t]) if (o.seg[t][k] == null) o.seg[t][k] = b.seg[t][k];
  return o;
}

// file: 사진 파일, step(문구, 0~1): 진행 상황
export async function readSheet(file, step = () => {}) {
  step('글자 인식 프로그램을 준비하는 중', 0);
  const T = await load();
  const img = await prep(file);
  let pass = 0;
  const w = await T.createWorker(['kor', 'eng'], 1, {
    logger: m => {
      if (m.status === 'recognizing text') step(pass ? '못 찾은 값을 다시 읽는 중' : '글자를 읽는 중', pass ? m.progress : .3 + m.progress * .7);
      else if (/load|download|initializ/i.test(m.status)) step('글자 인식 자료를 받는 중', Math.min(.3, (m.progress || 0) * .3));
    },
  });
  try {
    await w.setParameters({ preserve_interword_spaces: '1' });
    const { data } = await w.recognize(img);
    let r = { ...parseSheet(data.text), text: data.text };
    const segN = t => Object.keys(r.seg[t]).length;
    // 기본 값이 빠졌거나 부위별 값이 일부만 읽혔으면 흑백으로 바꿔 한 번 더 읽는다
    const sn = segN('lean') + segN('fat');
    if (CORE.some(k => r[k] == null) || (sn > 0 && sn < 10)) {
      pass = 1; step('못 찾은 값을 다시 읽는 중', 0);
      const { data: d2 } = await w.recognize(binar(img));
      const r2 = parseSheet(d2.text), score = o => CORE.filter(k => o[k] != null).length * 3 + Object.keys(o.seg.lean).length + Object.keys(o.seg.fat).length;
      // 더 많이 읽힌 쪽을 기준으로 삼고, 빈 값만 다른 쪽에서 채운다
      r = { ...(score(r2) > score(r) ? merge(r2, r) : merge(r, r2)), text: data.text + '\n' + d2.text };
    }
    return r;
  } finally { w.terminate() }
}
