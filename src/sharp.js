// 등록한 얼굴 사진을 또렷하게 다듬는다: 얼굴 둘레만 잘라 여러 일꾼이 나눠 네 배로 키우고, 원래 사진 위에 자연스럽게 얹는다. 사진은 기기 밖으로 나가지 않는다.
import { clearFile } from './engine.js';
import { clearer, tiles } from './clear.js';
import { clamp, smooth } from './mesh.js';
import WORK from 'worker:./clear.worker.js';

export const FINE = 1024; // 다듬은 그림의 한 변
const AREA = 52000, canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })] };
const rest = () => new Promise(ok => setTimeout(ok)), part = (px, W, t) => { const a = new Float32Array(t.W * t.H * 3); for (let y = 0, k = 0; y < t.H; y++) for (let x = 0; x < t.W; x++) for (let c = 0, i = ((t.Y + y) * W + t.X + x) * 4; c < 3; c++) a[k++] = px[i + c] / 255; return a };

/* 네 배로 키운다. 일꾼을 못 쓰는 곳에서는 화면이 멈추지 않게 한 층씩 쉬어 가며 이 자리에서 계산한다 */
async function grow(px, W, H, raw) {
  const w = W * 4, out = new Uint8ClampedArray(w * H * 16), put = (t, z) => { for (let y = 0; y < t.h * 4; y++) { const a = ((y + (t.y - t.Y) * 4) * t.W + t.x - t.X) * 16; out.set(z.subarray(a, a + t.w * 16), ((t.y * 4 + y) * W + t.x) * 16) } };
  const T = tiles(W, H, 2, 2), n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) >> 1)), crew = []; let url;
  try {
    url = URL.createObjectURL(new Blob([WORK], { type: 'text/javascript' })); const left = [...T];
    await Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => {
      const k = new Worker(url), t = setTimeout(no, 9e4); crew.push(k); let now; const next = () => { now = left.shift(); if (!now) { clearTimeout(t); return ok() } const rgb = part(px, W, now); k.postMessage({ rgb, W: now.W, H: now.H }, [rgb.buffer]) };
      k.onerror = e => { e.preventDefault?.(); no(new Error('worker')) }; k.onmessage = e => { if (!e.data) return no(new Error('clear')); put(now, e.data); next() }; k.postMessage({ raw }); next();
    })));
  } catch { crew.forEach(k => k.terminate()); const run = await clearer(raw, rest); out.set(await run(part(px, W, { X: 0, Y: 0, W, H }), W, H)) }
  crew.forEach(k => k.terminate()); URL.revokeObjectURL(url); return out;
}
/* o: 잘라 둔 얼굴 사진(정사각형 캔버스), L: 얼굴 점(0~1). 돌려주는 값: 또렷한 그림(한 변 1024). 얼굴이 이미 크고 또렷하면 null */
export async function sharper(o, L) {
  const N = o.width, xs = L.map(p => p[0] * N), ys = L.map(p => p[1] * N), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0, face = Math.hypot(L[454][0] - L[234][0], L[454][1] - L[234][1]) * N, much = 1 - smooth(230, 360, face); if (much < .05) return null;
  const X = Math.max(0, Math.round(x0 - .12 * w)), Y = Math.max(0, Math.round(y0 - .32 * h)), W = Math.min(N, Math.round(x1 + .12 * w)) - X, H = Math.min(N, Math.round(y1 + .08 * h)) - Y, k = Math.min(1, Math.sqrt(AREA / (W * H))), a = Math.max(8, Math.round(W * k)), b = Math.max(8, Math.round(H * k));
  const [, g] = canvas(a, b); g.imageSmoothingQuality = 'high'; g.drawImage(o, X, Y, W, H, 0, 0, a, b); const z = await grow(g.getImageData(0, 0, a, b).data, a, b, await clearFile());
  // 둘레는 원래 사진으로 서서히 이어지게 한다
  const e = 40, A = a * 4, B = b * 4; for (let y = 0; y < B; y++) for (let x = 0; x < A; x++) { const d = Math.min(X > 0 ? x : e, X + W < N ? A - 1 - x : e, Y > 0 ? y : e, Y + H < N ? B - 1 - y : e); if (d < e) z[(y * A + x) * 4 + 3] = 255 * clamp(d / e) }
  const [c, q] = canvas(A, B); q.putImageData(new ImageData(z, A, B), 0, 0); const [r, f] = canvas(FINE), s = FINE / N; f.imageSmoothingQuality = 'high'; f.drawImage(o, 0, 0, FINE, FINE); f.globalAlpha = much; f.drawImage(c, X * s, Y * s, W * s, H * s); return r;
}
