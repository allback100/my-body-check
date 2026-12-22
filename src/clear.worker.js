// 또렷하게 키우는 계산을 화면과 따로 돌린다. 처음에 모델을 받고, 그다음부터 조각을 받는 대로 계산한다
import { clearer } from './clear.js';
let run; onmessage = async e => { const { raw, rgb, W, H } = e.data; if (raw) { run = clearer(raw); return } try { const o = await (await run)(rgb, W, H); postMessage(o, [o.buffer]) } catch { postMessage(null) } };
