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

// file: 사진 파일, step(문구, 0~1): 진행 상황
export async function readSheet(file, step = () => {}) {
  step('글자 인식 프로그램을 준비하는 중', 0);
  const T = await load();
  const img = await prep(file);
  const w = await T.createWorker(['kor', 'eng'], 1, {
    logger: m => {
      if (m.status === 'recognizing text') step('글자를 읽는 중', .3 + m.progress * .7);
      else if (/load|download|initializ/i.test(m.status)) step('글자 인식 자료를 받는 중', Math.min(.3, (m.progress || 0) * .3));
    },
  });
  try {
    await w.setParameters({ preserve_interword_spaces: '1' });
    const { data } = await w.recognize(img);
    return { ...parseSheet(data.text), text: data.text };
  } finally { w.terminate() }
}
