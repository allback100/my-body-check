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
export const DATE = /^\d{4}-\d\d-\d\d$/;

export function cleanFit(i) {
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
    fit: { group: 'general', items: [] }, grow: { sex: 'M', birth: '', by: 'months', items: [] },
    hist: [], bk: '', face: '', tone: null,
  };
  if (!s || typeof s !== 'object') return o;
  if (['body', 'fit', 'grow', 'info'].includes(s.tab)) o.tab = s.tab;
  const m = s.me || {};
  if (m.sex === 'F') o.me.sex = 'F';
  for (const k in LIM) o.me[k] = num(m[k], LIM[k][0], LIM[k][1]);
  for (const t of ['lean', 'fat']) for (const [k, , p] of C.SEGS) { const v = num(m.seg?.[t]?.[k], ...SEGLIM[t][p]); if (v != null) o.me.seg[t][k] = v }
  const f = s.fit || {};
  if (f.group === 'athlete') o.fit.group = 'athlete';
  for (const i of Array.isArray(f.items) ? f.items.slice(0, 60) : []) { const r = cleanFit(i); if (r) o.fit.items.push(r) }
  const g = s.grow || {};
  if (g.sex === 'F') o.grow.sex = 'F';
  if (DATE.test(g.birth)) o.grow.birth = g.birth;
  if (g.by === 'date') o.grow.by = 'date';
  for (const i of Array.isArray(g.items) ? g.items.slice(0, 240) : []) {
    const r = { m: num(i?.m, 0, 227), cm: num(i?.cm, 30, 220), kg: num(i?.kg, 1, 200) };
    if (r.m != null && (r.cm || r.kg)) o.grow.items.push(r);
  }
  o.grow.items.sort((a, b) => a.m - b.m);
  // 인바디 변화 기록: 잰 날짜마다 하나
  const seen = new Set();
  for (const i of Array.isArray(s.hist) ? s.hist.slice(-300) : []) { const r = cleanMe(i); if (r && DATE.test(i?.d) && !seen.has(i.d)) { seen.add(i.d); o.hist.push({ d: i.d, ...r }) } }
  o.hist.sort((a, b) => a.d < b.d ? -1 : 1);
  if (DATE.test(s.bk)) o.bk = s.bk;
  if (typeof s.face === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s.face) && s.face.length < 40000) o.face = s.face;
  if (o.face && s.tone && typeof s.tone === 'object') { const t = {}; for (const k of ['skin', 'hair']) if (/^#[0-9a-f]{6}$/.test(s.tone[k])) t[k] = s.tone[k]; if (t.skin || t.hair) o.tone = t }
  return o;
}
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
export function seedHist(o) { const r = cleanMe(o.me); if (!o.hist.length && r) o.hist.push({ d: today(), ...r }); return o }
// 같은 날 기록은 새 값으로 바꾼다
export function putHist(d, m) { S.hist = S.hist.filter(x => x.d !== d).concat({ d, ...structuredClone(m) }).sort((a, b) => a.d < b.d ? -1 : 1) }

const read = () => { try { return seedHist(clean(JSON.parse(localStorage.getItem(KEY)))) } catch { return clean() } };
export const S = read();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { toast('저장 공간이 막혀 있어서 앱을 닫으면 입력값이 사라져요') } }
export function reset(tab) { Object.assign(S, clean({ tab })); save() }
export const ready = () => { const m = S.me; return m.age != null && m.cm != null && m.kg != null && m.pbf != null };

let tt;
export function toast(t) { const e = $('#toast'); e.textContent = t; clearTimeout(tt); tt = setTimeout(() => e.textContent = '', 2600) }
if (typeof window !== 'undefined') window.appToast = toast; // 안드로이드 앱이 알림을 띄울 때 쓴다

/* 입력 부품 */
export const field = (id, label, unit, v, x = '') => `<label class="f ${x}"><span>${label}</span><div class="in u"><input id="${id}" inputmode="decimal" autocomplete="off" value="${v ?? ''}"><em>${unit}</em></div></label>`;
export const select = (id, label, opts, v, x = '') => `<label class="f ${x}"><span>${label}</span><select id="${id}">${opts.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
export const choice = (id, opts, v, label) => `<div class="choice" id="${id}" role="group" aria-label="${label}">${opts.map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${k === v}">${t}</button>`).join('')}</div>`;
export const onChoice = (id, f) => $('#' + id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); f(b.dataset.v) });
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
  const fromSel = () => { days(); if (Y.value && M.value && D.value) t.value = `${Y.value}.${String(M.value).padStart(2, '0')}.${String(D.value).padStart(2, '0')}`; mark(id, false) };
  t.addEventListener('change', fromText); t.addEventListener('blur', fromText);
  for (const e of [Y, M, D]) e.addEventListener('change', fromSel);
  days();
}
export function mark(id, bad) { const e = $('#' + id); (e.closest('.in') || e).classList.toggle('bad', bad); e.setAttribute('aria-invalid', bad) }

/* 100명 점판: 왼쪽 위가 1등. 흐린 점은 나보다 앞, 진한 점은 내 뒤 */
export function crowd(rank, label) {
  let s = '';
  for (let i = 0; i < 100; i++) {
    const x = i % 10 * 20 + 10, y = (i / 10 | 0) * 20 + 10, r = i + 1;
    s += r === rank ? `<circle cx="${x}" cy="${y}" r="9" fill="var(--me)"/>` : `<circle cx="${x}" cy="${y}" r="6" fill="${r < rank ? 'var(--ahead)' : 'var(--behind)'}"/>`;
  }
  return `<svg viewBox="0 0 200 200" role="img" aria-label="${label}">${s}</svg>`;
}

// Claude 아티팩트 화면 안에서는 바로 내려받기가 막혀 있어서, 허락받은 저장 기능을 쓴다. 그 밖에서는 쓰지 않는다
let dlNs = null, dlWait = null;
export function claudeDownloads() {
  if (dlNs || !window.claude?.use) return Promise.resolve(dlNs);
  return dlWait ??= Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 5000))])
    .catch(() => null).then(d => { dlWait = null; return dlNs = d || null });
}
// 저장을 맡았으면 true. false 면 원래 방법(다운로드 링크)으로 저장한다
export async function saveFile(name, data) {
  const d = await claudeDownloads(); if (!d) return false;
  try { await d.save({ filename: name, data }); toast('파일을 저장했어요') }
  catch (e) { toast(e?.code === 'declined' ? '저장을 취소했어요' : e?.code === 'rate_limited' ? '잠시 뒤에 다시 눌러 주세요' : '이 화면에서는 저장할 수 없어요. 브라우저에서 앱을 열어 주세요') }
  return true;
}
