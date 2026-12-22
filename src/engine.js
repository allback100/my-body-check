// 얼굴 찾기 엔진(구글 MediaPipe). 큰 파일 세 개는 face/ 폴더에서 처음 한 번만 받아 기기에 두고, 사진은 기기 밖으로 나가지 않는다.
import { FaceLandmarker, ImageSegmenter } from '@mediapipe/tasks-vision';
import Factory from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js';

// [파일 이름, 받는 크기, 풀었을 때 크기]. 파일을 바꾸면 이름의 번호도 올린다(예전 것이 남아 있지 않게)
export const FILES = { wasm: ['vision-0.10.14.wasm.gz', 2857519, 9423986], mark: ['landmark-1.task.gz', 2496541, 2803152], seg: ['segment-1.tflite.gz', 3803126, 4444217] };
// 작은 얼굴을 또렷하게 키우는 모델. 얼굴을 입힌 다음 뒤에서 따로 받는다
export const CLEAR = ['clear-1.bin.gz', 871894, 1235168];
export const TOTAL = Object.values(FILES).reduce((s, f) => s + f[1], 0), MB = Math.round((TOTAL + CLEAR[1]) / 1e6);
const LIVE = 'https://allback100.github.io/my-body-check/face/', STORE = 'my-body-check-face', STALL = 20000;

const late = (p, ms, why) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(why)), ms) })]).finally(() => clearTimeout(t)) };
export async function unzip(b) { return b[0] === 31 && b[1] === 139 ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : b }

// 파일 하나를 받는다: 기기에 둔 것 → 같은 주소의 face/ → 깃허브 주소. 20초 동안 한 조각도 안 오면 그만둔다
async function get([name, , full], tick) {
  const store = await Promise.resolve().then(() => caches.open(STORE)).catch(() => null), key = LIVE + name; let err = new Error('load');
  const kept = await store?.match(key).catch(() => null); if (kept) { const b = await unzip(new Uint8Array(await kept.arrayBuffer())).catch(() => null); if (b?.length === full) return b }
  for (const base of /^https?:$/.test(location.protocol) ? [new URL('face/', location.href.split(/[?#]/)[0]).href, LIVE] : [LIVE]) {
    let got = 0; const stop = new AbortController();
    try {
      const r = await late(fetch(base + name, { signal: stop.signal }), STALL, 'time'); if (!r.ok) throw new Error('http ' + r.status);
      const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await late(rd.read(), STALL, 'time'); if (done) break; parts.push(value); got += value.length; tick(value.length) }
      const z = new Uint8Array(got); let o = 0; for (const p of parts) { z.set(p, o); o += p.length }
      const b = await unzip(z); if (b.length !== full) throw new Error('size');
      store?.put(key, new Response(z)).catch(() => {}); return b;
    } catch (e) { stop.abort(); tick(-got); err = e }
  }
  throw err;
}

export const clearFile = () => get(CLEAR, () => {});

let eng = null, tell = () => {}, nap = 0;
// 안 쓴 지 1분이 지나면 메모리를 돌려준다(파일은 기기에 남아 있어서 다시 열 때 금방 켜진다)
const awake = (ms = 6e4) => { clearTimeout(nap); nap = setTimeout(async () => { const e = eng; eng = null; (await e?.catch(() => null))?.close() }, ms) };
export const done = () => awake(2000);
/* 쓸 준비가 된 엔진. onProgress(0~1): 받는 중에만 부른다. 한참 뒤에 다시 쓸 때는 이 함수를 다시 불러 받는다 */
export function engine(onProgress) {
  awake();
  if (onProgress) tell = onProgress;
  return eng ??= (async () => {
    if (!self.WebAssembly || !self.DecompressionStream) throw new Error('old');
    let sum = 0; const tick = n => { sum += n; tell(Math.max(0, Math.min(1, sum / TOTAL))) };
    const [wasm, mark, seg] = await Promise.all(['wasm', 'mark', 'seg'].map(k => get(FILES[k], tick))), mod = await WebAssembly.compile(wasm);
    // 프로그램은 한 번만 해석하고 두 도구가 나눠 쓴다
    const fresh = () => { self.ModuleFactory = Factory; self.Module = { print() {}, printErr() {}, instantiateWasm(env, ok) { WebAssembly.instantiate(mod, env).then(i => ok(i, mod)); return {} } } }, set = { wasmLoaderPath: '', wasmBinaryPath: 'vision.wasm' };
    fresh(); const face = await FaceLandmarker.createFromOptions(set, { baseOptions: { modelAssetBuffer: mark, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 5, minFaceDetectionConfidence: .3, minFacePresenceConfidence: .3 });
    fresh(); const cut = await ImageSegmenter.createFromOptions(set, { baseOptions: { modelAssetBuffer: seg, delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
    return {
      // 그림 속 얼굴들의 점 [x, y, z][](그림 크기 단위), 큰 얼굴부터
      faces: c => awake() ?? face.detect(c).faceLandmarks.map(f => f.slice(0, 468).map(p => [p.x * c.width, p.y * c.height, p.z * c.width])).sort((a, b) => wide(b) - wide(a)),
      // 머리카락·살이 있는 정도(0~255), 한 변 256
      parts(c) {
        awake();
        const n = 256, k = document.createElement('canvas'); k.width = k.height = n; k.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0, n, n);
        const m = cut.segment(k).confidenceMasks, [h, b, f] = [1, 2, 3].map(i => m[i].getAsFloat32Array()), hair = new Uint8Array(n * n), skin = new Uint8Array(n * n);
        for (let i = 0; i < n * n; i++) { hair[i] = h[i] * 255; skin[i] = Math.min(1, b[i] + f[i]) * 255 } m.forEach(x => x.close()); return { n, hair, skin };
      },
      close() { face.close(); cut.close() },
    };
  })().catch(e => { eng = null; throw e });
}
export const wide = p => Math.hypot(p[454][0] - p[234][0], p[454][1] - p[234][1]);
