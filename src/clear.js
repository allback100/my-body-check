// 작은 사진 속 얼굴을 네 배로 또렷하게 키운다. 신경망(Real-ESRGAN general x4v3, 합성곱 34층)을 기기 안에서 바로 계산한다.
import { CODE, FAST } from './data/clear-wasm.js';

const bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
/* 모델 파일 풀기: 'CLR1', 층 수, 층마다 [들어오는 채널, 나가는 채널, 꺾임 여부], 층마다 [배율, 더할 값, 기울기], 층마다 8비트 가중치 */
export function parse(raw) {
  const v = new DataView(raw.buffer, raw.byteOffset, raw.byteLength), n = v.getUint32(4, true), L = []; let o = 8;
  if (String.fromCharCode(...raw.subarray(0, 4)) !== 'CLR1') throw new Error('model');
  const f = k => { const a = new Float32Array(k); for (let i = 0; i < k; i++) a[i] = v.getFloat32(o + i * 4, true); o += k * 4; return a };
  for (let i = 0; i < n; i++, o += 12) L.push({ ci: v.getUint32(o, true), co: v.getUint32(o + 4, true), act: v.getUint32(o + 8, true) });
  for (const l of L) { l.m = f(l.co); l.b = f(l.co); l.s = l.act ? f(l.co) : null } for (const l of L) { const k = l.ci * l.co * 9; l.w = new Int8Array(raw.buffer, raw.byteOffset + o, k); o += k } return L;
}
/* 계산기 만들기. 돌려주는 함수: (rgb 0~1 이 W×H×3 개, W, H) → 네 배 큰 그림(RGBA). rest 를 주면 한 층마다 쉬어서 화면이 멈추지 않는다 */
export async function clearer(raw, rest) {
  const L = parse(raw), fast = bytes(FAST), { instance: { exports: { memory: M, conv } } } = await WebAssembly.instantiate(WebAssembly.validate(fast) ? fast : bytes(CODE), {});
  let top = 65536; const take = n => { const p = top; top += n + 63 & ~63; const more = Math.ceil(top / 65536) - M.buffer.byteLength / 65536; if (more > 0) M.grow(more); return p };
  for (const l of L) { l.pw = take(l.ci * l.co * 36); l.pb = take(l.co * 4); l.ps = l.act ? take(l.co * 4) : 0 }
  for (const { ci, co, w, m, b, s, pw, pb, ps } of L) { // 나가는 채널 8개씩 묶어서 늘어놓는다
    const F = new Float32Array(M.buffer), W = pw >> 2; F.set(b, pb >> 2); if (s) F.set(s, ps >> 2);
    for (let q = 0; q < co; q++) for (let i = 0; i < ci; i++) for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) F[W + (q >> 3) * 9 * ci * 8 + (y * 3 * ci + x * ci + i) * 8 + (q & 7)] = w[((q * ci + i) * 3 + y) * 3 + x] * m[q];
  }
  const base = top;
  return async (rgb, W, H) => {
    top = base; const S = (W + 2) * (H + 2), A = take(S * 12), B = [take(S * 256), take(S * 256)]; let F = new Float32Array(M.buffer), from = A, k = 0; F.fill(0, A >> 2, top >> 2); // 둘레 한 칸은 0
    for (let y = 0; y < H; y++) F.set(rgb.subarray(y * W * 3, (y + 1) * W * 3), (A >> 2) + ((y + 1) * (W + 2) + 1) * 3);
    for (const l of L) { const to = B[k ^= 1]; conv(from, to, l.pw, l.pb, l.ps, W, H, l.ci, l.co); from = to; if (rest) await rest() }
    F = new Float32Array(M.buffer); const w = W * 4, out = new Uint8ClampedArray(w * H * 16).fill(255), o = from >> 2; // 마지막 층의 48채널이 점마다 4×4×3 이다
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = o + ((y + 1) * (W + 2) + x + 1) * 48; for (let c = 0; c < 3; c++) { const v = rgb[(y * W + x) * 3 + c]; for (let j = 0; j < 16; j++) out[((y * 4 + (j >> 2)) * w + x * 4 + (j & 3)) * 4 + c] = (v + F[p + c * 16 + j]) * 255 } }
    return out;
  };
}
/* 그림을 겹치는 조각으로 나눈다. [x, y, w, h] 는 맡은 자리, [X, Y, W, H] 는 둘레까지 넉넉히 읽는 자리(이웃이 있어야 이음새가 안 보인다) */
export function tiles(W, H, nx, ny, lap = 14) {
  const out = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = Math.round(W * i / nx), y = Math.round(H * j / ny), w = Math.round(W * (i + 1) / nx) - x, h = Math.round(H * (j + 1) / ny) - y, X = Math.max(0, x - lap), Y = Math.max(0, y - lap); out.push({ x, y, w, h, X, Y, W: Math.min(W, x + w + lap) - X, H: Math.min(H, y + h + lap) - Y }) } return out;
}
