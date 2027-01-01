// 저장 상태와 여러 화면이 같이 쓰는 작은 도구
import * as C from './calc.js';

const KEY = 'my-body-check-v1';
export const $ = s => document.querySelector(s);
export const n1 = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('ko-KR', { maximumFractionDigits: d });
export const SEX = { M: '남성', F: '여성' };
// 받침에 맞는 조사
export const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 44032; return w + (c >= 0 && c % 28 ? a : b) };
export const ageBand = a => a < 20 ? '10대' : a >= 80 ? '80대 이상' : Math.floor(a / 10) * 10 + '대';

/* 읽을 때 값을 검사하고, 잘못된 값은 버린다 */
export const num = (v, a, b) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) && n >= a && n <= b ? n : null };
export const LIM = { age: [10, 100, '나이'], cm: [90, 230, '키'], kg: [15, 300, '체중'], pbf: [3, 65, '체지방률'], smm: [4, 80, '골격근량'] };
export const SEGLIM = { lean: { arm: [.2, 10], trunk: [4, 60], leg: [1, 25] }, fat: { arm: [.05, 15], trunk: [.1, 60], leg: [.1, 25] } };
// 달력에 있는 날짜 글자(YYYY-MM-DD)만 받는다. 정규식만으로는 배열이나 2월 30일도 지나간다
export const DATE = { test: d => !!d && parseDate(d) === d };

export function cleanFit(i) { const r = fitBody(i); if (r && DATE.test(i.d)) r.d = i.d; return r }
// 같은 운동인지(순위에는 운동마다 최신 기록 하나만 쓴다)
export const sameFit = (a, b) => a.k === b.k && a.ex === b.ex && a.type === b.type;
function fitBody(i) {
  if (!i) return null;
  if (i.k === 'lift' && Object.hasOwn(C.LIFTS, i.ex)) {
    const r = { k: 'lift', ex: i.ex, kg: num(i.kg, 1, 600), reps: num(i.reps, 1, 50), sets: num(i.sets, 1, 20), spare: C.SPARE.some(s => s[0] === i.spare) ? i.spare : '1' };
    return r.kg && r.reps && r.sets ? r : null;
  }
  if (i.k === 'cardio' && Object.hasOwn(C.CARDIO, i.type)) {
    const r = { k: 'cardio', type: i.type, km: num(i.km, .2, 300), min: num(i.min, 1, 1000), inc: num(i.inc, 0, 30) || 0, watts: num(i.watts, 10, 600), effort: C.EFFORT.some(s => s[0] === i.effort) ? i.effort : '2' };
    return r.min && (r.km || (r.type === 'bikein' && r.watts)) ? r : null;
  }
  if (i.k === 'pushup') { const r = { k: 'pushup', reps: num(i.reps, 0, 200) }; return r.reps != null ? r : null }
  return null;
}
export function clean(s) {
  const o = {
    tab: 'body', me: { sex: 'M', age: null, cm: null, kg: null, pbf: null, smm: null, seg: { lean: {}, fat: {} } },
    fit: { group: 'general', items: [], log: [] }, kids: [], kid: 0, grow: null,
    hist: [], wt: [], bk: '', face: null, goal: null, demo: false, mine: null, later: '', recap: '', adults: [{ name: '' }], adult: 0,
  };
  const cleanKids = a => { o.kids = (a.length ? a : [{}]).slice(0, 6).map(cleanKid); o.kid = Math.min(num(s?.kid, 0, 5) | 0, o.kids.length - 1); o.grow = o.kids[o.kid]; return o };
  if (!s || typeof s !== 'object') return cleanKids([]);
  if (['body', 'fit', 'grow', 'info'].includes(s.tab)) o.tab = s.tab;
  const m = s.me || {};
  if (m.sex === 'F') o.me.sex = 'F';
  for (const k in LIM) o.me[k] = num(m[k], LIM[k][0], LIM[k][1]);
  for (const t of ['lean', 'fat']) for (const [k, , p] of C.SEGS) { const v = num(m.seg?.[t]?.[k], ...SEGLIM[t][p]); if (v != null) o.me.seg[t][k] = v }
  const f = s.fit || {};
  if (f.group === 'athlete') o.fit.group = 'athlete';
  for (const i of Array.isArray(f.items) ? f.items.slice(0, 60) : []) { const r = cleanFit(i); if (r) o.fit.items.push(r) }
  for (const i of Array.isArray(f.log) ? f.log : []) { const r = cleanFit(i); if (r) o.fit.log.push(r) }
  o.fit.log.sort((a, b) => (a.d || '') < (b.d || '') ? -1 : (a.d || '') > (b.d || '') ? 1 : 0);
  // 아이 여러 명. 예전에는 한 명(grow)만 있었다. grow 는 늘 지금 보는 아이를 가리킨다
  cleanKids(Array.isArray(s.kids) && s.kids.length ? s.kids : [s.grow]);
  // 인바디 변화 기록: 잰 날짜마다 하나
  const seen = new Set();
  for (const i of Array.isArray(s.hist) ? s.hist : []) { const r = cleanMe(i); if (r && DATE.test(i?.d) && !seen.has(i.d)) { seen.add(i.d); o.hist.push({ d: i.d, ...r }) } }
  o.hist.sort((a, b) => a.d < b.d ? -1 : 1);
  // 체중만 잰 날(3.3 부터): 날짜마다 하나
  const W = new Map(); for (const i of Array.isArray(s.wt) ? s.wt : []) { const kg = num(i?.kg, LIM.kg[0], LIM.kg[1]); if (kg != null && DATE.test(i?.d)) W.set(i.d, kg) }
  o.wt = [...W].map(([d, kg]) => ({ d, kg })).sort((a, b) => a.d < b.d ? -1 : 1);
  if (DATE.test(s.bk)) o.bk = s.bk; if (DATE.test(s.later)) o.later = s.later; if (typeof s.recap === 'string' && /^\d{4}-\d\d$/.test(s.recap)) o.recap = s.recap; // recap: 닫은 돌아보기 알림의 달
  o.demo = s.demo === true && !o.hist.length; if (o.demo && s.mine) o.mine = clean({ me: s.mine }).me; // mine: 예시를 보는 동안 맡아 둔 내 값
  o.face = cleanFace(typeof s.face === 'string' ? { img: s.face, ...s.tone } : s.face);
  if (s.goal && typeof s.goal === 'object') { const kg = num(s.goal.kg, LIM.kg[0], LIM.kg[1]), pbf = num(s.goal.pbf, LIM.pbf[0], LIM.pbf[1]), F = s.goal.from || {}, fk = num(F.kg, 15, 300), fp = num(F.pbf, 3, 65); if (kg != null && pbf != null && fk != null && fp != null && DATE.test(F.d)) o.goal = { kg, pbf, from: { d: F.d, kg: fk, pbf: fp } } }
  // 어른 여러 명(2.3 부터). 지금 보는 사람의 기록은 늘 바깥(me·fit·hist·goal·face)에 있고, 나머지 사람은 adults 안에 넣어 둔다
  if (Array.isArray(s.adults) && s.adults.length) {
    const L = s.adults.slice(0, ADULTS); o.adult = Math.min(num(s.adult, 0, ADULTS - 1) | 0, L.length - 1);
    o.adults = L.map((a, i) => { const name = cleanName(a?.name); return i === o.adult ? { name } : { name, ...own(clean(own(a || {}))) } });
  }
  return o;
}
// 어른 한 사람에게 딸린 기록
const OWN = ['me', 'fit', 'hist', 'wt', 'goal', 'face', 'later', 'recap'], own = o => Object.fromEntries(OWN.map(k => [k, o[k]]));
export const ADULTS = 4;
export const cleanName = t => typeof t === 'string' ? t.replace(/[<>&"'`]/g, '').trim().slice(0, 8) : '';
export const adultName = (i = S.adult) => S.adults[i].name || (i ? `가족 ${i + 1}` : '나');
// 예시를 그만 보고 내 값으로 돌아간다
export const undemo = (o = S) => { o.demo = false; o.me = o.mine || clean().me; o.mine = null };
const stash = () => { if (S.demo) undemo(); S.adults[S.adult] = { name: S.adults[S.adult].name, ...own(S) } };
const take = i => { S.demo = false; S.mine = null; S.adult = i; const a = S.adults[i]; Object.assign(S, own({ ...clean(), ...a })); S.adults[i] = { name: a.name } };
export function switchAdult(i) { if (i === S.adult || !S.adults[i]) return; stash(); take(i); save() }
export function addAdult(name, sex) { if (S.adults.length >= ADULTS) return; stash(); S.adults.push({ name: cleanName(name) }); take(S.adults.length - 1); S.me.sex = sex === 'F' ? 'F' : 'M'; save() }
// 지금 보는 사람을 지우고 첫 사람으로 돌아간다. 마지막 한 사람은 지우지 않는다
export function dropAdult() { if (S.adults.length < 2) return; S.adults.splice(S.adult, 1); take(0); save() }
export const addDays = (d, n) => { const [y, m, q] = d.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, q + n)); return t.toISOString().slice(0, 10) };
export const daysSince = d => Math.round((Date.parse(today()) - Date.parse(d)) / 864e5);
const HEX = /^#[0-9a-f]{6}$/;
const JPG = (s, max) => typeof s === 'string' && s.length <= max && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s), ints = (a, n, lo, hi) => Array.isArray(a) && a.length === n && a.every(v => Number.isFinite(v) && v >= lo && v <= hi) ? a.map(Math.round) : null;
/* 등록한 얼굴: 얼굴 둘레 사진(img, 한 변 n), 얼굴 점 468개(L, x·y·z 를 만 배), 머리카락·살 자리(seg), 사진 밖으로 나간 폭(out), 작은 그림(pic), 피부색·머리색, 머리 모양.
   1.8 까지는 점 68개(pts, 천 배)만 있었다. 새 방식으로 다시 찾을 때까지 그대로 둔다 */
function cleanFace(f) {
  if (!f || typeof f !== 'object' || !JPG(f.img, 900000)) return null;
  const o = { img: f.img, skin: HEX.test(f.skin) ? f.skin : '', hair: HEX.test(f.hair) ? f.hair : '', style: ['short', 'bob'].includes(f.style) ? f.style : 'auto' }, L = f.v === 2 && ints(f.L, 1404, -20000, 30000), n = num(f.n, 128, 1024);
  if (!L || !n) return { ...o, pts: ints(f.pts, 136, -500, 1500), ...(f.no === true ? { no: true } : {}) }; // no: 새 방식으로 못 찾은 사진
  return { v: 2, ...o, n: Math.round(n), L, seg: JPG(f.seg, 90000) ? f.seg : '', out: ints(f.out, 4, 0, 10000) || [0, 0, 0, 0], pic: JPG(f.pic, 60000) ? f.pic : '', w: num(f.w, 1, 9999) || 0, old: f.old === true };
}
function cleanKid(g) {
  g = g && typeof g === 'object' ? g : {};
  const k = { name: cleanName(g.name), sex: g.sex === 'F' ? 'F' : 'M', birth: DATE.test(g.birth) ? g.birth : '', by: g.by === 'months' ? 'months' : 'date', pa: num(g.pa, 120, 230), ma: num(g.ma, 120, 230), items: [] };
  for (const i of Array.isArray(g.items) ? g.items.slice(0, 240) : []) {
    const r = { m: num(i?.m, 0, 227), cm: num(i?.cm, 30, 220), kg: num(i?.kg, 1, 200) };
    // d: 잰 날(1.12 부터). 생년월일과 함께 있으면 나이는 늘 이 날짜로 다시 계산한다
    if (DATE.test(i?.d)) { r.d = i.d; const q = k.birth ? C.monthsBetween(k.birth, i.d) : -1; if (q >= 0 && q <= 227) r.m = q }
    if (r.m != null && (r.cm || r.kg)) k.items.push(r);
  }
  if (DATE.test(g.later)) k.later = g.later;
  if (!k.items.length) k.by = 'date'; // 첫 기록은 생년월일로 넣는 쪽을 먼저 보여 준다
  k.items.sort((a, b) => a.m - b.m); return k;
}
export const newKid = () => cleanKid({});
export const kidName = (k, i) => k.name || (S.kids.length > 1 ? `아이 ${i + 1}` : '우리 아이');
// 내 몸 값 하나를 검사한다. 필수 값이 빠지면 null
export function cleanMe(m) {
  if (!m || typeof m !== 'object') return null;
  const r = { sex: m.sex === 'F' ? 'F' : 'M', seg: { lean: {}, fat: {} } };
  for (const k in LIM) r[k] = num(m[k], LIM[k][0], LIM[k][1]);
  for (const t of ['lean', 'fat']) for (const [k, , p] of C.SEGS) { const v = num(m.seg?.[t]?.[k], ...SEGLIM[t][p]); if (v != null) r.seg[t][k] = v }
  return r.age != null && r.cm != null && r.kg != null && r.pbf != null ? r : null;
}
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
// 변화 기록이 생기기 전에 넣어 둔 값은 오늘 기록으로 한 번 옮겨 둔다
export function seedHist(o) {
  // 예시 몸은 내 기록이 아니므로 다시 열면 지운다
  if (o.demo) undemo(o);
  const r = cleanMe(o.me); if (!o.hist.length && r) o.hist.push({ d: today(), ...r });
  // '지금 몸'은 늘 가장 최근 기록이다
  const l = newest(o); if (l && !(r && ['sex', 'age', 'cm', 'kg', 'pbf'].every(k => r[k] === l[k]))) o.me = l; return o }
/* 가장 최근의 몸: 마지막 인바디. 그날이나 그 뒤에 체중만 쟀으면 체중은 그 값으로 바꾸고, 나머지는 인바디 값을 그대로 쓴다 */
function newest(o) { const l = o.hist.at(-1); if (!l) return null; const { d, ...m } = structuredClone(l), w = o.wt.at(-1); return w && w.d >= d ? { ...m, kg: w.kg } : m }
export const syncMe = () => { const m = newest(S); if (m) S.me = m };
// 지금 몸의 체중이 인바디보다 나중 값이면 두 날짜를 돌려준다. 이때 근육과 지방은 어림값이다
export const guessed = (o = S) => { const l = o.hist.at(-1), w = o.wt.at(-1); return l && w && w.d >= l.d && w.kg !== l.kg && o.me.kg === w.kg ? { d: w.d, of: l.d } : null };
// 체중만 넣기. 같은 날 값은 새 값으로 바꾼다
export function putWt(d, kg) { S.wt = S.wt.filter(x => x.d !== d).concat({ d, kg }).sort((a, b) => a.d < b.d ? -1 : 1); syncMe() }
// 같은 날 기록은 새 값으로 바꾼다. 그날 따로 넣은 체중은, 인바디의 다른 값만 고쳤으면(체중이 그대로면) 남겨 둔다
export function putHist(d, m) { S.demo = false; S.mine = null; if (S.hist.find(x => x.d === d)?.kg !== m.kg) S.wt = S.wt.filter(x => x.d !== d); S.hist = S.hist.filter(x => x.d !== d).concat({ d, ...structuredClone(m) }).sort((a, b) => a.d < b.d ? -1 : 1) }

// 기록 하나를 지운다. 마지막 하나면 인바디 값도 비워야 다시 열 때 seedHist 가 되살리지 않는다(체중은 체력 순위에 쓰여서 남긴다)
export function dropHist(i) { S.hist.splice(i, 1); if (!S.hist.length) S.me = { ...S.me, pbf: null, smm: null, seg: { lean: {}, fat: {} } } }

let last = null; // 마지막으로 읽거나 쓴 저장본
const read = () => { try { return seedHist(clean(JSON.parse(last = localStorage.getItem(KEY)))) } catch { return clean() } };
export const S = read();
// 기록만 견준다. 보는 화면과 보는 아이, 적힌 차례는 빼고 본다
const differs = (a, b) => {
  const bare = x => { try { return JSON.stringify({ ...seedHist(clean(JSON.parse(x))), tab: 0, kid: 0, grow: 0 }, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v) } catch { return '' } };
  return a !== b && bare(a) !== bare(b);
};
// 다른 창(탭)이 기록을 바꿨으면 그 기록으로 바꾸고 true. 그러지 않으면 이 창의 옛 기록이 다음 저장 때 새 기록을 덮는다
export function pull() {
  let t; try { t = localStorage.getItem(KEY) } catch { return false }
  if (!differs(t, last)) { last = t; return false }
  Object.assign(S, read(), { tab: S.tab }); return true;
}
// 저장을 부른 쪽의 일이 끝난 뒤에 알리고, 거절한 내용이 화면에 남지 않게 저장된 기록을 다시 읽는다(app.js 가 storage 를 받는다)
const clash = () => { toast('다른 창에서 먼저 기록을 바꿔서 방금 바꾼 내용은 저장하지 않았어요. 다시 넣어 주세요', true); dispatchEvent(new Event('storage')) };
// 저장했으면 true. 아직 읽지 못한 다른 창의 기록이 있으면 덮지 않는다
export function save() { if (typeof window !== 'undefined') setTimeout(() => dispatchEvent(new Event('saved'))); try { const t = JSON.stringify(S), was = localStorage.getItem(KEY); if (was && differs(was, last)) { last = ''; if (typeof window !== 'undefined') setTimeout(clash); return false } localStorage.setItem(KEY, t); last = t; hold = 0; return true } catch { toast('저장 공간이 막혀 있어요. 앱을 닫으면 방금 바꾼 내용이 사라져요', true); return false } }
export function reset(tab) { Object.assign(S, clean({ tab })); return save() }
export const ready = () => { const m = S.me; return m.age != null && m.cm != null && m.kg != null && m.pbf != null };

// warn: 저장 실패 경고. 보이는 5초 동안은 뒤따르는 '저장했어요' 같은 알림이 덮지 못한다
let tt, hold = 0;
export function toast(t, warn) { if (!warn && Date.now() < hold) return; const e = $('#toast'), ms = warn ? 5000 : 2600; hold = warn ? Date.now() + ms : 0; e.textContent = t; clearTimeout(tt); tt = setTimeout(() => e.textContent = '', ms) }
if (typeof window !== 'undefined') window.appToast = toast; // 안드로이드 앱이 알림을 띄울 때 쓴다

/* 입력 부품 */
const ESC = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' };
export const esc = v => String(v ?? '').replace(/[&"<>]/g, c => ESC[c]);
export const field = (id, label, unit, v, x = '', ph = '') => `<label class="f ${x}"><span>${label}</span><div class="in u"><input id="${id}" inputmode="decimal" autocomplete="off" value="${esc(v)}" placeholder="${ph}"><em>${unit}</em></div></label>`;
export const select = (id, label, opts, v, x = '') => `<label class="f ${x}"><span>${label}</span><select id="${id}">${opts.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
export const choice = (id, opts, v, label) => `<div class="choice" id="${id}" role="group" aria-label="${label}">${opts.map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}</div>`;
export const onChoice = (id, f) => $('#' + id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); f(b.dataset.v) });
// 줄마다 있는 휴지통 단추. 처음 누르면 "한 번 더"로 바뀌고, 4초 안에 다시 눌러야 지워진다
const BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.3 10.5v5.5M13.7 10.5v5.5"/></svg>';
export const delBtn = (n, label) => `<button type="button" class="x" data-del="${n}" aria-label="${label} 지우기">${BIN}</button>`;
export function onDel(root, f) {
  let on = null, tm = 0; const off = () => { clearTimeout(tm); if (on) { on.classList.remove('ask'); on.innerHTML = BIN; on.setAttribute('aria-label', on.dataset.l) } on = null };
  root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    if (on === b) { off(); return f(+b.dataset.del) }
    off(); on = b; b.dataset.l = b.getAttribute('aria-label'); b.classList.add('ask'); b.textContent = '한 번 더'; b.setAttribute('aria-label', '한 번 더 누르면 지워요'); tm = setTimeout(off, 4000);
  });
}
export const val = id => $('#' + id).value.trim().replace(',', '.');

/* 날짜 입력: 숫자로 바로 쓰거나, 년·월·일을 골라서 넣는다. 둘은 서로 맞춰진다 */
export function parseDate(t) {
  const m = String(t ?? '').trim().match(/^(\d{4})\D?(\d{1,2})\D?(\d{1,2})$/); if (!m) return '';
  const [y, mo, d] = [+m[1], +m[2], +m[3]], dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return '';
  return `${m[1]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const dots = iso => iso.replaceAll('-', '.');
// minY~maxY 년도 목록(최근 년도가 위). 값이 없으면 빈칸
export const dateField = (id, label, iso, { minY, maxY, x = '' } = {}) => {
  const [y, mo, d] = iso ? iso.split('-').map(Number) : [0, 0, 0], ys = [];
  for (let i = maxY; i >= minY; i--) ys.push(i);
  const opt = (arr, cur, unit, what) => `<option value="">${what}</option>` + arr.map(v => `<option value="${v}"${v === cur ? ' selected' : ''}>${v}${unit}</option>`).join('');
  return `<div class="f dt ${x}" id="${id}-box" data-min="${minY}" data-max="${maxY}"><label for="${id}"><span>${label}</span></label>
  <div class="in"><input id="${id}" inputmode="numeric" autocomplete="off" placeholder="직접 쓰기 예: 2019.03.20" value="${iso ? dots(iso) : ''}"></div>
  <div class="dt-sel"><select id="${id}-y" aria-label="${label} 년도">${opt(ys, y, '년', '년')}</select><select id="${id}-m" aria-label="${label} 월">${opt(Array.from({ length: 12 }, (_, i) => i + 1), mo, '월', '월')}</select><select id="${id}-d" aria-label="${label} 일">${opt(Array.from({ length: 31 }, (_, i) => i + 1), d, '일', '일')}</select></div></div>`;
};
export const dateVal = id => parseDate($('#' + id).value);
export function bindDate(id) {
  const t = $('#' + id), Y = $('#' + id + '-y'), M = $('#' + id + '-m'), D = $('#' + id + '-d');
  const days = () => { const y = +Y.value || 2000, m = +M.value || 1, n = new Date(y, m, 0).getDate(); for (const o of D.options) o.hidden = o.disabled = +o.value > n && o.value !== ''; if (+D.value > n) D.value = String(n) };
  const fromText = () => { const iso = parseDate(t.value); if (iso) { const [y, m, d] = iso.split('-').map(Number); Y.value = String(y); if (!Y.value) { Y.add(new Option(y + '년', y), 1); Y.value = String(y) } M.value = String(m); days(); D.value = String(d); t.value = dots(iso) } mark(id, false) };
  // 셋 중 하나라도 비었으면 고른 데까지만 적는다. 앞 날짜를 남겨 두면 그 날짜로 저장된다
  const fromSel = () => { days(); t.value = Y.value && M.value && D.value ? `${Y.value}.${String(M.value).padStart(2, '0')}.${String(D.value).padStart(2, '0')}` : [[Y, '년'], [M, '월'], [D, '일']].filter(([e]) => e.value).map(([e, u]) => e.value + u).join(' '); mark(id, false) };
  t.addEventListener('change', fromText); t.addEventListener('blur', fromText);
  for (const e of [Y, M, D]) e.addEventListener('change', fromSel);
  days();
}
export function mark(id, bad) { const e = $('#' + id); (e.closest('.in') || e).classList.toggle('bad', bad); e.setAttribute('aria-invalid', bad) }

// Claude 아티팩트 화면 안에서는 바로 내려받기가 막혀 있어서, 허락받은 저장 기능을 쓴다. 그 밖에서는 쓰지 않는다
let dlNs = null, dlWait = null;
export function claudeDownloads() {
  if (dlNs || !window.claude?.use) return Promise.resolve(dlNs);
  return dlWait ??= Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 5000))])
    .catch(() => null).then(d => { dlWait = null; return dlNs = d || null });
}
// 저장했으면 'ok', 취소했거나 못 했으면 'no'. false 면 원래 방법(다운로드 링크)으로 저장한다
export async function saveFile(name, data) {
  const d = await claudeDownloads(); if (!d) return false;
  try { await d.save({ filename: name, data }); toast('파일을 저장했어요'); return 'ok' }
  catch (e) { toast(e?.code === 'declined' ? '저장을 취소했어요' : e?.code === 'rate_limited' ? '잠시 뒤에 다시 눌러 주세요' : '이 화면에서는 저장할 수 없어요. 브라우저에서 앱을 열어 주세요'); return 'no' }
}
