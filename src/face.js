// 내 얼굴: 사진에서 얼굴 점과 머리카락 자리를 찾아 저장하고, 3D 머리에 그대로 입힌다. 사진은 기기 밖으로 나가지 않는다.
import { $, S, save, toast, choice, onChoice } from './state.js';
import { sheet, closeSheet } from './ui.js';
import { engine, done as unload, wide, MB } from './engine.js';
import { sharper } from './sharp.js';
import { anchors, affine, facing, OVAL, EYE_L, EYE_R, LIPS, BROW_L, BROW_R } from './head.js';
import { layers } from './photo.js';
import WORK from 'worker:./photo.worker.js';
import BASE from './data/face-base.js';

const MAX = 1024, MIN = 384, SEG = 256, SMALL = 150, FRONT = .42, QUICK = 560; // QUICK: 먼저 보여 줄 때 쓰는 그림의 한 변
const hex = c => c ? '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('') : '';
const three = a => Array.from({ length: a.length / 3 }, (_, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]);
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })] };
const open = async src => { const i = new Image(); i.src = src; await i.decode(); return i };
const rest = () => new Promise(ok => setTimeout(ok));
const base = () => three(BASE).map(p => p.map(v => v / 1000));
// 얼굴 점 전체를 세 점(두 눈, 입)이 옮겨 간 만큼 따라가게 한다
const follow = (L, to) => { const from = anchors(L), f = affine(from, to), k = Math.hypot(to[1][0] - to[0][0], to[1][1] - to[0][1]) / (Math.hypot(from[1][0] - from[0][0], from[1][1] - from[0][1]) || 1); return L.map(p => [...f(p), p[2] * k]) };

// 사진 다듬기는 뒤에서 따로 돌린다. 그게 안 되는 기기에서는 그 자리에서 계산한다. 뒤에서 천천히 하는 일(wait 이 긴 것)이 너무 늦으면 화면을 멈추지 않고 그만둔다
const work = (wait, ...a) => new Promise((ok, no) => {
  let w, url; const late = () => wait > 3e4 ? no(new Error('slow')) : here(), here = () => { try { ok(layers(...a)) } catch (e) { no(e) } };
  try { w = new Worker(url = URL.createObjectURL(new Blob([WORK], { type: 'text/javascript' }))) } catch { return here() }
  const end = f => { clearTimeout(t); w.terminate(); URL.revokeObjectURL(url); f() }, t = setTimeout(end, wait, late); w.onmessage = e => end(() => ok(e.data)); w.onerror = e => { e.preventDefault?.(); end(here) }; w.postMessage(a);
});
/* 다듬은 결과는 기기에 두었다가 앱을 다시 켤 때 바로 쓴다. 얼굴을 지우면 같이 지운다 */
const LOOK = 'my-body-check-look', idOf = f => { let h = 5381, g = 52711; for (const t of [__VERSION__, f.img, f.seg || '', (f.L || f.pts).join()]) for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h = h * 33 ^ c; g = g * 31 ^ c } return `https://look.local/${(h >>> 0).toString(36)}${(g >>> 0).toString(36)}` };
export const forget = async () => { try { await caches.delete(LOOK) } catch { /* 저장소가 없는 곳 */ } };
async function keep(f, { skin, tint, even, hair, map, tone, L, fine }) {
  try {
    const u8 = a => Uint8Array.from(a, v => v * 255), way = a => Uint8Array.from(a, v => Math.round(v * 127 + 128)), fl = map?.flow, head = new TextEncoder().encode(JSON.stringify({ N: skin.w, K: tint.w, tone, L, fine, out: map?.out, ears: map?.ears, comb: fl?.n })), parts = [new Uint32Array([head.length]), head, skin.data, tint.data, even.data, ...(hair ? [hair.data, u8(map.ha), u8(map.raw)] : []), ...(fl ? [way(fl.c), way(fl.s)] : [])];
    await forget(); await (await caches.open(LOOK)).put(idOf(f), new Response(new Blob(parts)));
  } catch { /* 자리가 없으면 다음에 다시 계산한다 */ }
}
async function kept(f) {
  try {
    const r = await (await caches.open(LOOK)).match(idOf(f)); if (!r) return null;
    const b = await r.arrayBuffer(), n = new Uint32Array(b, 0, 1)[0], { N, K, tone, L, fine, out, ears, comb: k } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), m = N * N, kk = k ? k * k : 0; let at = 4 + n; if (b.byteLength !== at + m * (out ? 11 : 5) + K * K * 4 + kk * 2) return null;
    const take = size => new Uint8Array(b, (at += size) - size, size), unit = a => Float32Array.from(a, v => v / 255), way = a => Float32Array.from(a, v => (v - 128) / 127); // keep 에 적은 차례대로 꺼낸다
    return { key: ++key, L, tone, fine, skin: { data: take(m * 4), w: N, h: N }, tint: { data: take(K * K * 4), w: K, h: K }, even: { data: take(m), w: N, h: N }, hair: out ? { data: take(m * 4), w: N, h: N } : null, map: out ? { n: N, ha: unit(take(m)), raw: unit(take(m)), out, ears, flow: k ? { n: k, c: way(take(kk)), s: way(take(kk)) } : null } : null };
  } catch { return null }
}
/* 3D 에 넘길 얼굴을 만든다. out: 사진에서 비어 있는 가장자리 비율, from: 원래 사진의 한 변 */
async function dress(px, N, L, seg, edge, from, wait = 12e3) {
  const r = await work(wait, px, N, L, seg, from), t = r.tone, K = Math.sqrt(r.tint.length / 4);
  return { key: ++key, L, skin: { data: r.skin, w: N, h: N }, tint: { data: r.tint, w: K, h: K }, even: { data: r.even, w: N, h: N }, hair: r.hair && { data: r.hair, w: N, h: N }, map: r.hair && { n: N, ha: r.ha, raw: r.raw, out: edge, ears: r.ears, flow: r.flow }, tone: { skin: hex(t.skin), hair: hex(t.hair), dark: hex(t.dark), light: hex(t.light) } };
}

/* 사진에서 얼굴 찾기(큰 얼굴부터). 크게 찍은 얼굴은 한 번에 찾고, 아니면 사진을 겹치는 칸으로 잘라 가며 작은 얼굴과 여러 사람까지 찾는다. at: 사용자가 누른 자리 */
async function find(c, E, at) {
  const W = c.width, H = c.height, M = Math.max(W, H), mid = p => [(p[234][0] + p[454][0]) / 2, (p[10][1] + p[152][1]) / 2], n = 256; let t0 = performance.now();
  const look = async (x, y, s) => { if (performance.now() - t0 > 40) { await rest(); t0 = performance.now() } const [d, g] = canvas(n); g.drawImage(c, x, y, s, s, 0, 0, n, n); return E.faces(d).filter(f => f.every(p => p[0] > 0 && p[1] > 0 && p[0] < n && p[1] < n)).map(f => f.map(p => [x + p[0] * s / n, y + p[1] * s / n, p[2] * s / n])) };
  if (at) { for (const k of [.5, .3, .18, .1]) { const s = M * k, r = (await look(at[0] - s / 2, at[1] - s / 2, s)).map(p => [Math.hypot(mid(p)[0] - at[0], mid(p)[1] - at[1]) / wide(p), p]).sort((a, b) => a[0] - b[0])[0]; if (r && r[0] < 1) return [r[1]] } return [] }
  // 무릎, 스위치처럼 얼굴로 착각한 것을 거른다: 그 자리를 크게 잘라 다시 찾아도 같은 자리에 같은 크기로 나와야 하고, 다른 얼굴보다 훨씬 작으면 살도 있어야 한다
  const real = async list => {
    const seen = []; for (const f of list) {
      const xs = f.map(p => p[0]), ys = f.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, s = Math.max(w, h) * 2.2, [d, g] = canvas(n), q = wide(f) * n / s; await rest(); g.drawImage(c, x0 + w / 2 - s / 2, y0 + h / 2 - s / 2, s, s, 0, 0, n, n);
      const flesh = () => { const { skin } = E.parts(d); let sum = 0, all = 0; for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) if (((x / n - .5) * s / (w * .4)) ** 2 + ((y / n - .5) * s / (h * .4)) ** 2 < 1) { all++; sum += skin[y * n + x] } return sum / (all * 255 || 1) };
      seen.push({ f, flesh, same: E.faces(d).some(r => Math.hypot(mid(r)[0] - n / 2, mid(r)[1] - n / 2) < q * .3 && Math.abs(wide(r) / q - 1) < .2) });
    }
    const sure = seen.filter(x => x.same), top = Math.max(...sure.map(x => wide(x.f))); return (sure.length ? sure.filter(x => wide(x.f) > top * .6 || x.flesh() > .3) : seen.slice(0, 1).filter(x => x.flesh() > .75)).map(x => x.f);
  };
  const all = await real(E.faces(c)); if (all[0] && wide(all[0]) > .2 * Math.min(W, H)) return all;
  let more = 1; for (const k of [.6, .4, .28, .18, .12]) {
    const s = M * k; if (s < 140 || more < 0) break;
    for (let y = -s / 4; y < H - s / 4; y += s / 2) for (let x = -s / 4; x < W - s / 4; x += s / 2) for (const f of await look(x, y, s)) { const m = mid(f), i = all.findIndex(g => Math.hypot(mid(g)[0] - m[0], mid(g)[1] - m[1]) < .6 * Math.max(wide(f), wide(g))); if (i < 0) all.push(f); else all[i] = f }
    if (all.length) more--; // 얼굴이 나온 크기에서 한 단계만 더 잘게 본다
  }
  return real(all.sort((a, b) => wide(b) - wide(a)).slice(0, 10));
}
/* 얼굴 둘레를 잘라 저장할 모양으로 만든다. E: 엔진(없으면 머리카락은 못 찾는다), sure: 사용자가 점을 직접 옮겼는지, alive: 아직 이 얼굴을 기다리는지(아니면 저장하지 않는다). 저장했으면 true */
async function cut(c, L, E, { style, sure, old, alive }) {
  const xs = L.map(p => p[0]), ys = L.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.max(x1 - x0, y1 - y0) * 2.2, X = (x0 + x1) / 2 - s / 2, Y = (y0 + y1) / 2 - s * .6, N = Math.round(Math.min(MAX, Math.max(MIN, s)));
  const [o, g] = canvas(N); g.fillStyle = '#8c959b'; g.fillRect(0, 0, N, N); g.imageSmoothingQuality = 'high'; g.drawImage(c, X, Y, s, s, 0, 0, N, N);
  let P = L.map(p => [(p[0] - X) / s, (p[1] - Y) / s, p[2] / s]), seg = null;
  if (E) { // 크게 자른 사진에서 한 번 더 정확히 찾는다. 옆 사람이 같이 잘렸을 수 있으니 고른 얼굴과 가장 가까운 것을 쓴다
    const at = p => [(p[234][0] + p[454][0]) / 2, (p[234][1] + p[454][1]) / 2], m = at(P), r = !sure && E.faces(o).map(f => f.map(p => p.map(v => v / N))).map(f => [Math.hypot(at(f)[0] - m[0], at(f)[1] - m[1]), f]).sort((a, b) => a[0] - b[0])[0];
    if (r && r[0] < wide(P) * .35) P = r[1]; seg = E.parts(o);
  }
  const edge = [Math.max(0, -X / s), Math.max(0, -Y / s), Math.max(0, (X + s - c.width) / s), Math.max(0, (Y + s - c.height) / s)], out = await first(o, P, seg, edge), big = v => Math.round(v * 1e4); if (!alive()) return false;
  // 작은 얼굴 그림(위쪽 단추와 창에 보인다)
  const a = Math.max(x1 - x0, y1 - y0) * 1.5, [q, h] = canvas(160); h.fillStyle = '#8c959b'; h.fillRect(0, 0, 160, 160); h.imageSmoothingQuality = 'high'; h.drawImage(c, (x0 + x1) / 2 - a / 2, (y0 + y1) / 2 - a * .56, a, a, 0, 0, 160, 160);
  let img = o.toDataURL('image/jpeg', .9); if (img.length > 6e5) img = o.toDataURL('image/jpeg', .75);
  const packed = seg ? packSeg(seg) : '', was = S.face; S.face = { v: 2, img, n: N, L: P.flat().map(big), seg: packed, out: edge.map(big), pic: q.toDataURL('image/jpeg', .85), w: Math.round(x1 - x0), old: !!old, skin: out.tone.skin, hair: out.tone.hair, style: style || was?.style || 'auto' };
  cache = { src: img, seg: packed, out }; save(); keep(S.face, out); finer(S.face); return true;
}
// 머리카락·살 자리 두 장을 나란히 붙인 흑백 그림 한 장으로
function packSeg({ n, hair, skin }) { const [c, g] = canvas(n * 2, n), d = g.createImageData(n * 2, n); for (let i = 0; i < n * n; i++) for (const [m, x] of [[hair, 0], [skin, n]]) { const k = ((i / n | 0) * n * 2 + i % n + x) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = m[i]; d.data[k + 3] = 255 } g.putImageData(d, 0, 0); return c.toDataURL('image/jpeg', .92) }
async function openSeg(src) { const n = SEG, i = await open(src), [, g] = canvas(n * 2, n); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, n * 2, n).data, hair = new Uint8Array(n * n), skin = new Uint8Array(n * n); for (let k = 0; k < n * n; k++) { const q = ((k / n | 0) * n * 2 + k % n) * 4; hair[k] = d[q]; skin[k] = d[q + n * 4] } return { n, hair, skin } }

/* 3D 에 넘길 얼굴 */
let key = 0, cache = null;
export const faceTone = () => S.face?.skin || S.face?.hair ? S.face : null;
export const faceStyle = () => S.face && S.face.style !== 'auto' ? S.face.style : undefined;
export async function faceMap() {
  const f = S.face; if (!f) { cache = null; if (!S.adults.some(a => a.face)) forget(); return null } if (!f.L && !f.pts) return null; if (cache?.src === f.img && cache.seg === f.seg) return cache.out;
  const had = await kept(f); if (had) { cache = { src: f.img, seg: f.seg, out: had }; if (!had.fine) finer(f); return had }
  const { o, L, seg, edge } = await opened(f), out = await first(o, L, seg, edge);
  cache = { src: f.img, seg: f.seg, out }; keep(f, out); finer(f); return out;
}
// 저장해 둔 얼굴을 다시 펼친다
async function opened(f) {
  const N = f.n || MIN, i = await open(f.img), seg = f.seg ? await openSeg(f.seg) : null, [o, g] = canvas(N); g.drawImage(i, 0, 0, N, N);
  // 1.8 까지는 점이 68개였다. 새로 찾기 전까지는 두 눈과 입만 맞춘다
  const L = f.L ? three(f.L).map(p => p.map(v => v / 1e4)) : follow(base(), [[36, 41], [42, 47], [48, 59]].map(([a, b]) => { const n = b - a + 1; let x = 0, y = 0; for (let k = a; k <= b; k++) { x += f.pts[k * 2] / n / 1000; y += f.pts[k * 2 + 1] / n / 1000 } return [x, y] }));
  return { o, L, seg, edge: (f.out || [0, 0, 0, 0]).map(v => v / 1e4) };
}
const pixels = o => o.getContext('2d').getImageData(0, 0, o.width, o.width).data;
/* 먼저 보여 줄 얼굴. 큰 사진은 줄여서 빨리 만들고, 제대로 된 것은 finer 가 뒤에서 만든다 */
function first(o, L, seg, edge) { const N = Math.min(o.width, QUICK); let c = o; if (N < o.width) { let g; [c, g] = canvas(N); g.imageSmoothingQuality = 'high'; g.drawImage(o, 0, 0, N, N) } return dress(pixels(c), N, L, seg, edge, o.width) }
/* 더 또렷한 얼굴: 작은 얼굴은 신경망으로 키우고 큰 얼굴은 원래 크기 그대로 다시 다듬는다. 다 되면 바꿔 끼운다. 인터넷이 없어서 모델을 못 받으면 다음에 켤 때 다시 한다 */
let busy = null;
export const finishing = () => !!busy && busy === S.face?.img;
async function finer(f) {
  if (!f.L || busy === f.img) return; const mine = busy = f.img, same = () => S.face?.img === mine && busy === mine; let done = false;
  try {
    await new Promise(ok => setTimeout(ok, 600)); if (!same()) return; onWait(); const { o, L, seg, edge } = await opened(f), big = await sharper(o, L); if (!same()) return;
    const c = big || o; if (c.width > QUICK) { const out = await dress(pixels(c), c.width, L, seg, edge, o.width, 6e4); if (!same()) return; cache = { src: f.img, seg: f.seg, out } }
    cache.out.fine = true; keep(f, cache.out); done = !!big;
  } catch (e) { if (e?.message === 'slow' && same() && cache) { cache.out.fine = true; keep(f, cache.out) } /* 먼저 보여 준 얼굴을 그대로 쓴다. 너무 느린 기기에서는 켤 때마다 되풀이하지 않는다 */ } finally { if (busy === mine) { busy = null; onWait(cache?.out.fine); if (done) toast('얼굴을 더 또렷하게 다듬었어요') } }
}
export const facePic = () => S.face?.pic || S.face?.img;
export function avatar() { const a = $('#ava'); a.hidden = !S.face; $('#avaN').hidden = !!S.face; if (S.face) a.src = facePic(); $('#avaB').setAttribute('aria-label', S.face ? '내 얼굴 바꾸기' : '내 얼굴 등록하기') }

// 예전 버전에서 저장한 얼굴은 새 방식으로 한 번 다시 찾아 입힌다
export async function upgrade(done) {
  const f = S.face; if (!f || f.L || f.no || navigator.connection?.saveData) return;
  try {
    const i = await open(f.img), k = i.width < 300 ? 384 / i.width : 1, [c, g] = canvas(Math.round(i.width * k), Math.round(i.height * k)); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
    const E = await engine(), [L] = await find(c, E); if (S.face !== f) return; if (!L) { f.no = true; save(); unload(); return } // 못 찾는 사진이면 켤 때마다 다시 찾지 않는다
    const ok = await cut(c, L, E, { style: f.style, old: true, alive: () => S.face === f }); unload(); if (!ok) return; done(); toast('등록해 둔 얼굴을 새 방식으로 다시 입혔어요. 사진을 다시 고르면 더 선명해져요');
  } catch { /* 인터넷이 없으면 다음에 다시 */ }
}
/* 더 닮게 할 방법이 있으면 알려 준다. faceOld: 사진을 다시 고르기만 해도 좋아지는 얼굴인지 */
export const faceOld = (f = S.face) => !!f && (!f.L || f.old || !f.seg);
export function faceTip(f = S.face) {
  if (!f) return '';
  if (!f.L) return '눈과 입의 자리만 맞춘 얼굴이에요. 사진을 다시 골라 주면 얼굴과 머리 모양까지 그대로 입혀요.';
  if (f.old) return '예전에 저장한 작은 사진이에요. 또렷하게 다듬어 입히지만, 사진을 다시 골라 주면 훨씬 더 닮아요.';
  if (!f.seg) return '머리카락 모양은 아직 못 맞췄어요. 인터넷이 될 때 사진을 다시 골라 주세요.';
  if (f.w < SMALL) return '사진 속 얼굴이 작아요. 또렷하게 다듬어 입히지만, 얼굴이 크게 나온 사진으로 바꾸면 더 닮아요.';
  if (facing(three(f.L)) < FRONT) return '고개를 옆으로 돌린 사진이라 안 보이는 쪽은 어림해서 채웠어요. 앞을 보는 사진으로 바꾸면 더 닮아요.';
  return '';
}

/* 화면 */
let onChange = () => {}, onWait = () => {};
// change: 얼굴이 바뀌었을 때, wait: 뒤에서 다듬기 시작했거나(값 없음) 끝났을 때(true 면 새 얼굴로 다시 그린다)
export function initFace(change, wait) { onChange = change; onWait = wait; $('#avaB').onclick = faceSheet }
export function faceSheet() {
  const f = S.face, tip = faceTip(), b = sheet('내 얼굴', `<div class="facerow">${f ? `<img class="facepic" src="${facePic()}" alt="등록한 얼굴">` : '<span class="facepic none" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg></span>'}
  <p>${f ? tip || '이 얼굴과 머리 모양을 3D 몸에 그대로 입혔어요.' : '사진 한 장이면 3D 몸이 내 얼굴이 돼요. 얼굴 생김새와 머리 모양, 피부색까지 사진 그대로 입혀요.'}</p></div>
  <button type="button" class="btn" id="faceAdd">${!f ? '얼굴 사진 고르기' : tip ? '사진 다시 고르기' : '다른 사진으로 바꾸기'}</button><input type="file" id="faceFile" accept="image/*" hidden>
  ${f ? `<div class="set flat"><b>머리 모양</b>${choice('faceHair', [['auto', f.seg ? '사진대로' : '자동'], ['short', '짧은 머리'], ['bob', '단발']], f.style, '머리 모양')}</div><button type="button" class="btn2 danger full" id="faceDel">얼굴 지우기</button>` : ''}
  <ul class="tips"><li>정면을 보고, 얼굴이 크게 나온 밝은 사진이 가장 닮아요.</li><li>머리 꼭대기까지 나온 사진이면 머리 모양도 똑같아져요.</li><li>안경, 마스크, 모자는 벗은 사진이 좋아요.</li><li>사진은 이 기기 안에서만 써요. 얼굴을 찾는 프로그램(약 ${MB}MB)만 처음 한 번 받아요.</li></ul>`);
  $('#faceAdd').onclick = () => $('#faceFile').click();
  $('#faceFile').onchange = e => { const x = e.target.files[0]; e.target.value = ''; if (x) pick(x, b) };
  if (f) { onChoice('faceHair', v => { S.face.style = v; save(); onChange() }); let sure = 0; $('#faceDel').onclick = e => { if (!sure) { sure = 1; e.target.textContent = '한 번 더 누르면 지워요'; return } S.face = null; cache = null; forget(); save(); closeSheet(); onChange(); toast('등록한 얼굴을 지웠어요') } }
}

async function pick(file, b) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { toast('사진을 열지 못했어요. 다른 사진으로 해 주세요'); return }
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)), W = Math.max(1, Math.round(bmp.width * k)), H = Math.max(1, Math.round(bmp.height * k)), [src, g] = canvas(W, H); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, W, H); bmp.close?.();
  if (!b.isConnected) return;
  b.innerHTML = '<div class="note" role="status"><span id="fpS">사진에서 얼굴을 찾고 있어요.</span><div class="prog"><i class="run" id="fpP"></i></div></div>';
  let L = [], E = null, why = '';
  try {
    E = await engine(v => { const t = $('#fpS'), i = $('#fpP'); if (!t || !b.isConnected) return; i.classList.toggle('run', v >= 1); i.style.width = v < 1 ? v * 100 + '%' : ''; t.textContent = v < 1 ? `얼굴 찾는 프로그램을 받고 있어요. 처음 한 번만 받아요(약 ${MB}MB, ${Math.round(v * 100)}%).` : '사진에서 얼굴을 찾고 있어요.' });
    if (!b.isConnected) return;
    await rest(); L = await find(src, E); if (!L.length) why = '얼굴을 저절로 찾지 못했어요. 사진에서 얼굴을 눌러 주세요.';
  } catch { why = '얼굴 찾는 프로그램을 받지 못했어요. 사진에서 얼굴을 눌러 직접 맞출 수 있어요.' }
  if (b.isConnected) adjust(b, src, L, !!E, why);
}

// 찾은 얼굴을 보여 주고, 어긋나면 두 눈과 입의 점을 끌어서 고치게 한다
function adjust(b, src, all, E, why) {
  let n = 0, L = all[0] || null, P = L && anchors(L), view = null, drag = -1, moved = false, busy = false;
  b.innerHTML = `<p class="sub" id="fpT" role="status"></p><div class="fp-area" id="fpArea"><canvas id="fpCv" aria-label="고른 사진. 두 눈과 입에 점을 맞추세요"></canvas></div>${all.length > 1 ? '<button type="button" class="btn2 full" id="fpNext"></button>' : ''}
  <div class="btns two"><button type="button" class="btn2" id="fpBack">다른 사진</button><button type="button" class="btn" id="fpOk">3D에 입히기</button></div>`;
  const cv = $('#fpCv'), W = src.width, H = src.height, say = t => { $('#fpT').textContent = t }, now = () => moved ? follow(L || base(), P) : L;
  const frame = () => { // 얼굴 둘레만 크게 보여 준다
    if (!P) return [0, 0, W, H];
    const d = Math.max(Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), Math.hypot(P[2][0] - (P[0][0] + P[1][0]) / 2, P[2][1] - (P[0][1] + P[1][1]) / 2)), cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3, s = d * 5; return [cx - s / 2, cy - s * .54, s, s];
  };
  const draw = () => {
    if (!cv.isConnected) return;
    view ??= frame(); const [x, y, w, h] = view, cw = Math.min($('#fpArea').clientWidth || 300, 460, Math.max(220, innerHeight * .5) * w / h), s = cw / w, dpr = Math.min(3, devicePixelRatio || 1);
    cv.width = cw * dpr; cv.height = h * s * dpr; cv.style.width = cw + 'px'; const q = cv.getContext('2d'); q.scale(dpr, dpr); q.fillStyle = '#0c1419'; q.fillRect(0, 0, cw, h * s); q.imageSmoothingQuality = 'high'; q.drawImage(src, -x * s, -y * s, W * s, H * s);
    if (P) {
      // 찾은 얼굴선
      const M = now(); q.lineWidth = 1.5; q.strokeStyle = '#ffffffb0'; q.lineJoin = 'round'; for (const ids of [OVAL, EYE_R, EYE_L, LIPS]) { q.beginPath(); ids.forEach((i, n) => q[n ? 'lineTo' : 'moveTo']((M[i][0] - x) * s, (M[i][1] - y) * s)); q.closePath(); q.stroke() }
      P.forEach((p, i) => { const X = (p[0] - x) * s, Y = (p[1] - y) * s; q.beginPath(); q.arc(X, Y, 10, 0, 7); q.lineWidth = 2.5; q.strokeStyle = '#fff'; q.fillStyle = i < 2 ? '#1f6a9380' : '#ea6a2a80'; q.fill(); q.stroke(); q.font = '700 12px sans-serif'; q.textAlign = 'center'; q.lineWidth = 3; q.strokeStyle = '#000a'; q.strokeText(['눈', '눈', '입'][i], X, Y - 15); q.fillStyle = '#fff'; q.fillText(['눈', '눈', '입'][i], X, Y - 15) });
    }
    $('#fpOk').disabled = !P || busy;
  };
  const at = e => { const r = cv.getBoundingClientRect(); return [view[0] + (e.clientX - r.left) / r.width * view[2], view[1] + (e.clientY - r.top) / r.height * view[3]] };
  const plant = p => { const d = Math.min(W, H) * .055; P = [[p[0] - d, p[1] - d * .6], [p[0] + d, p[1] - d * .6], [p[0], p[1] + d * 1.5]]; view = null; moved = true; say('점 3개를 두 눈과 입 가운데로 끌어다 놓아 주세요.'); draw() };
  cv.onpointerdown = async e => {
    const p = at(e); if (busy) return;
    if (!P) { // 누른 자리 둘레에서 한 번 더 찾아 보고, 그래도 없으면 점을 놓아 준다
      if (!E) return plant(p);
      busy = true; say('누른 곳에서 얼굴을 찾고 있어요.'); draw(); const [r] = await engine().then(e => find(src, e, p)).catch(() => []); busy = false; if (!cv.isConnected) return; if (!r) return plant(p); L = r; P = anchors(r); view = null; tellFound(); return draw();
    }
    drag = P.map(q => Math.hypot(q[0] - p[0], q[1] - p[1])).reduce((m, d, i, a) => d < a[m] ? i : m, 0); if (Math.hypot(P[drag][0] - p[0], P[drag][1] - p[1]) > view[2] * .13) drag = -1; else cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = e => { if (drag < 0) return; P[drag] = at(e); moved = true; draw() };
  cv.onpointerup = cv.onpointercancel = () => { drag = -1 };
  $('#fpBack').onclick = faceSheet;
  $('#fpOk').onclick = async () => {
    if (Math.abs((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1])) < 40) { say('두 눈과 입의 점이 너무 붙어 있어요. 조금 더 벌려 주세요.'); return }
    busy = true; draw(); $('#fpOk').textContent = '입히는 중이에요'; await rest(); await new Promise(ok => requestAnimationFrame(() => setTimeout(ok)));
    let ok; try { ok = await cut(src, now(), E && await engine().catch(() => null), { sure: moved, alive: () => cv.isConnected }) } catch { busy = false; draw(); $('#fpOk').textContent = '3D에 입히기'; say('사진을 처리하지 못했어요. 다른 사진으로 해 주세요.'); return }
    unload(); if (!ok) return; closeSheet(); onChange(true); toast('내 얼굴을 3D 몸에 입혔어요');
  };
  // 옆얼굴이면 코가 한쪽 볼에 몰린다
  const tellFound = () => { const a = L[234], c = L[454], n = L[1], t = ((n[0] - a[0]) * (c[0] - a[0]) + (n[1] - a[1]) * (c[1] - a[1])) / (wide(L) ** 2 || 1);
    const many = all.length > 1 ? `얼굴 ${all.length}개를 찾았어요. 내 얼굴이 아니면 아래 단추로 바꿔 주세요.` : '';
    say(many || (t < .3 || t > .7 ? '얼굴을 찾았어요. 그런데 옆을 보고 있어서 정면 사진보다 덜 비슷할 수 있어요.' : wide(L) < SMALL ? '얼굴을 찾았어요. 얼굴이 작게 나온 사진은 또렷하게 다듬어 입혀요. 크게 나온 사진이 더 닮아요.' : L[10][1] - wide(L) * .3 < 0 ? '얼굴을 찾았어요. 머리 위쪽이 잘린 사진이라 안 보이는 머리는 비슷하게 그려요.' : '얼굴을 찾았어요. 선이 얼굴에 맞으면 그대로 누르고, 어긋나면 점을 끌어서 맞춰 주세요.')) };
  const next = () => { $('#fpNext').textContent = `다른 얼굴로 바꾸기 (${n + 1}/${all.length})` }; if (all.length > 1) { next(); $('#fpNext').onclick = () => { if (busy) return; n = (n + 1) % all.length; L = all[n]; P = anchors(L); view = null; moved = false; next(); tellFound(); draw() } }
  if (L && !why) tellFound(); else say(why); draw();
  const ro = new ResizeObserver(draw); ro.observe($('#fpArea'));
}
