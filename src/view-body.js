// '내 몸' 화면: 3D 무대, 부위별 비교, 인바디 입력
import b64 from './data/body.b64.js';
import { loadBody, solveBody } from './mesh.js';
import { Stage } from './stage.js';
import { faceCard, bindFace, faceTone } from './face.js';
import * as C from './calc.js';
import { readSheet } from './ocr.js';
import { foundNames } from './sheet.js';
import { openMix } from './view-mix.js';
import { $, n1, SEX, S, save, ready, toast, josa, ageBand, num, LIM, SEGLIM, field, choice, onChoice, val, mark, today, DATE, putHist, dateField, dateVal, bindDate } from './state.js';
import { renderHist, bindHist, initHist } from './view-hist.js';
import { ico, ill } from './img.js';

const PALS = {
  light: { '-2': '#1b64be', '-1': '#84b9f3', 0: '#c4ccd1', 1: '#f9b48d', 2: '#e0621f' },
  dark: { '-2': '#3b86e0', '-1': '#9cc7f5', 0: '#c4ccd1', 1: '#f9bd9b', 2: '#ee7230' },
};
let PAL = PALS.light;
const SAMPLE = { sex: 'M', age: 35, cm: 174, kg: 78, pbf: 24, smm: 33.1, seg: { lean: { la: 3.0, ra: 3.5, tr: 26.1, ll: 8.6, rl: 9.0 }, fat: { la: 1.3, ra: 1.2, tr: 10.4, ll: 2.7, rl: 2.6 } } };
let stage, B, mode = 'look', refresh = () => {};
export const stageOn = () => !!stage;
export const resizeStage = () => stage?.size();

const hasSeg = t => C.SEGS.some(([k]) => S.me.seg[t][k]);

export function drawBody() {
  if (!stage) return;
  const { shown } = window.AppSettings.get();
  PAL = PALS[shown]; stage.theme(shown);
  const known = ready(), m = shownBody();
  const r = C.body(m), whole = mode === 'lean' ? r.lean : r.fatty;
  const paint = mode !== 'look' && known ? ['tr', 'la', 'ra', 'll', 'rl'].map(k => PAL[(r.seg[k][mode] || whole).level]).concat(0) : null;
  const [me, avg] = shapes(m, r, $('#boost').checked ? 3 : 1), top = me.top;
  const list = [{ ...me, paint }];
  if ($('#cmp').checked) list.unshift({ ...avg(), paint: paint && [...Array(5).fill(PAL[0]), 0] });
  stage.setTone(faceTone());
  stage.set(list);
  putTags(known ? r : null, top, list.length);
  $('#stageCap').textContent = $('#cmp').checked ? '' : known ? '내 값으로 계산한 추정 체형이에요' : '입력 전이라 평균 체형이에요';
}

// 내 몸과 같은 키 평균 몸(평균은 필요할 때만 계산)
function shapes(m, r, boost = 1) {
  const minor = m.age < 18, female = m.sex === 'F', top = m.cm / 10, e = r.expect;
  const me = { P: solveBody(B, C.bodyShape(m, r, boost)).P, minor, female, arms: r.bmi > 30 ? 22 : 31, top };
  return [me, () => ({ P: solveBody(B, { sex: m.sex, age: m.age, cm: m.cm, kg: e.kg, fatPct: e.fat / e.kg * 100, muscleZ: 0 }).P, minor, female, avg: true, arms: 31, top })];
}
const shownBody = () => ready() ? S.me : { sex: S.me.sex, age: 35, ...(S.me.sex === 'F' ? { cm: 161, kg: 57, pbf: 29 } : { cm: 174, kg: 72, pbf: 22 }) };

let tagList = [];
function putTags(r, H, count) {
  const box = $('#tags'); box.textContent = ''; tagList = [];
  const add = (text, pos, body, title) => { const e = document.createElement('span'); e.className = title ? 'tag ttl' : 'tag'; e.textContent = text; box.append(e); tagList.push({ e, pos, body, title }) };
  if (count > 1) { add('평균', [0, H + .8, 0], 0, 1); add('나', [0, H + .8, 0], 1, 1) }
  if (mode !== 'look' && r) for (const [k, name] of C.SEGS) { const o = r.seg[k][mode]; if (o) add(`${name} ${C.LEVEL_TEXT[o.level]}`, stage.bodies[count - 1].at[k], count - 1) }
  stage.dirty = true;
}
function placeTags() {
  const W = stage.el.clientWidth;
  for (const t of tagList) {
    const q = stage.anchor(...t.pos, t.body); if (!q) continue;
    const half = t.e.offsetWidth / 2 + 4;
    t.e.style.left = C.clamp(q[0], half, W - half) + 'px'; t.e.style.top = q[1] + 'px';
    t.e.style.opacity = t.title || q[2] > -2.8 ? 1 : 0; // 몸 뒤로 돌아간 부위 이름은 숨긴다
  }
}

const cmpText = o => { const d = Math.round((o.ratio - 1) * 100); return Math.abs(d) < 1 ? '평균과 같아요' : `평균보다 ${Math.abs(d)}% ${d > 0 ? '많아요' : '적어요'}` };
const segRows = (r, m) => `<div class="rows">${C.SEGS.filter(([k]) => r.seg[k][m]).map(([k, name]) => {
  const o = r.seg[k][m], w = C.clamp((o.ratio - 1) / (m === 'lean' ? .4 : 1) * 50, -50, 50);
  return `<div class="row"><div class="row-h"><b>${name}</b><span>${cmpText(o)}</span></div><div class="bar"><i style="left:${w < 0 ? 50 + w : 50}%;width:${Math.max(Math.abs(w), .8)}%;background:${PAL[o.level]}"></i></div><small><span>내 ${n1(o.kg, 2)}kg, 평균 ${n1(o.avg, 2)}kg</span><span>${C.LEVEL_TEXT[o.level]}, 많은 순 ${o.rank}등</span></small></div>`;
}).join('')}</div>`;
const legend = () => `<div class="legend">${[-2, -1, 0, 1, 2].map(l => `<span><i style="background:${PAL[l]}"></i>${C.LEVEL_TEXT[l]}</span>`).join('')}</div>`;

function headline(r) {
  const L = Math.sign(r.lean.level), F = Math.sign(r.fatty.level);
  return {
    '1,1': '근육도 많고 지방도 많은 몸이에요', '1,0': '근육이 많고 지방은 보통인 몸이에요', '1,-1': '근육이 많고 지방은 적은 몸이에요',
    '0,1': '근육은 보통이고 지방이 많은 몸이에요', '0,0': '근육도 지방도 보통인 몸이에요', '0,-1': '근육은 보통이고 지방이 적은 몸이에요',
    '-1,1': '근육이 적고 지방이 많은 몸이에요', '-1,0': '근육이 적고 지방은 보통인 몸이에요', '-1,-1': '근육도 지방도 적은 몸이에요',
  }[`${L},${F}`];
}
const bmiText = b => b < 18.5 ? '저체중' : b < 23 ? '정상' : b < 25 ? '비만 전 단계' : '비만';
function balanceText(b) {
  const limb = b.part, other = b.side === '왼' ? '오른' : '왼', d = n1(Math.abs(b.diff));
  if (b.state === 'even') return `${limb} 좌우가 거의 같아요. 차이는 ${d}%예요.`;
  const t = `${b.side}${limb} 근육이 ${d}% 더 많아요. `;
  return t + (b.state === 'slight' ? '흔히 있는 작은 차이예요.' : `한쪽씩 하는 운동을 할 때 ${josa(other + limb, '을', '를')} 먼저, 한 세트 더 해 보세요.`);
}

export function renderBody() {
  const el = $('#bodyOut'), m = S.me, has = ready();
  $('#p-body').classList.toggle('empty', !has);
  if (!has) { el.innerHTML = ''; return }
  PAL = PALS[window.AppSettings.get().shown];
  const r = C.body(m), kid = m.age < 19;
  let h = `<div class="card"><p class="sub">남이 보는 내 몸</p><p class="lead">${headline(r)}</p><p class="sub">한국 ${ageBand(m.age)} ${SEX[m.sex]} 100명과 비교한 결과예요. 등수는 양이 많은 사람부터 세요.</p>
  <dl class="stats"><div><dt>제지방량 (지방을 뺀 무게)</dt><dd><b>${r.lean.rank}등</b><small>${n1(r.ffm)}kg, 같은 키 평균 ${n1(r.lean.avg)}kg</small></dd></div>
  <div><dt>체지방량</dt><dd><b>${r.fatty.rank}등</b><small>${n1(r.fat)}kg, 같은 키 평균 ${n1(r.fatty.avg)}kg</small></dd></div>
  <div><dt>체질량지수(BMI)</dt><dd><b>${n1(r.bmi)}</b><small>${kid ? '아이 성장 탭에서 순위를 볼 수 있어요' : bmiText(r.bmi) + ' (대한비만학회)'}</small></dd></div>
  <div><dt>체지방률</dt><dd><b>${n1(m.pbf)}%</b><small>${kid ? '아이는 성인 표준과 달라요' : `인바디 표준 ${m.sex === 'M' ? '10~20' : '18~28'}%`}</small></dd></div>
  ${r.smmPct ? `<div><dt>체중 중 골격근 비율</dt><dd><b>${n1(r.smmPct)}%</b><small>18~39세 평균 ${m.sex === 'M' ? '43.5' : '38.0'}%</small></dd></div>` : ''}</dl></div>`;
  const sub = '<p class="sub">가운데 선이 같은 키, 같은 나이대 평균이에요.</p>';
  if (r.hasLean) h += `<div class="card"><h2>부위별 근육${ico('muscle')}</h2>${sub}${segRows(r, 'lean')}${legend()}${r.balance.length ? `<ul class="bal">${r.balance.map(b => `<li>${balanceText(b)}</li>`).join('')}</ul>` : ''}</div>`;
  if (r.hasFat) h += `<div class="card"><h2>부위별 지방${ico('fat')}</h2>${sub}${segRows(r, 'fat')}${legend()}</div>`;
  if (!r.hasLean || !r.hasFat) {
    const what = !r.hasLean && !r.hasFat ? '근육과 지방' : !r.hasLean ? '근육' : '지방';
    h += `<div class="card"><h2>부위별 ${what}도 비교해 보세요</h2><p class="sub">인바디 결과지의 ${!r.hasLean ? '부위별 근육분석' : ''}${!r.hasLean && !r.hasFat ? '과 ' : ''}${!r.hasFat ? '부위별 체지방분석' : ''}에 적힌 kg 값을 넣으면, 팔·다리·몸통이 평균보다 많은지 적은지 알려드려요.</p></div>`;
  }
  el.innerHTML = h + renderHist() + faceCard(); bindHist(); bindFace(refresh);
}

export function formBody() {
  const m = S.me, has = ready();
  $('#bodyForm').innerHTML = `<form class="card" id="fb" novalidate><div class="illrow"><div><h2>${has ? '입력값 바꾸기' : '인바디 정보 입력'}</h2><p class="sub">인바디 결과지에 있는 숫자를 그대로 옮기세요. 입력값은 이 기기에만 저장돼요.</p></div>${ill('clip')}</div>
  <div class="photo"><button type="button" class="btn2 cam" id="bPhoto"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>결과지 사진으로 채우기</button><input type="file" id="bFile" accept="image/*" hidden>
  <p class="sub">사진은 이 기기 안에서만 읽고 어디로도 보내지 않아요. 처음 한 번은 글자 인식 자료(약 5MB)를 받아요.</p><div id="bOcr" role="status" aria-live="polite"></div></div>
  <div class="grid" style="margin-top:12px"><div class="wide"><span class="lab">성별</span>${choice('bSex', [['M', '남성'], ['F', '여성']], m.sex, '성별')}</div>
  ${field('age', '만 나이', '세', m.age)}${field('cm', '키', 'cm', m.cm)}${field('kg', '체중', 'kg', m.kg)}${field('pbf', '체지방률', '%', m.pbf)}${field('smm', '골격근량 (선택)', 'kg', m.smm, 'wide')}${dateField('bDay', '인바디를 잰 날', today(), { minY: new Date().getFullYear() - 10, maxY: new Date().getFullYear(), x: 'wide' })}</div>
  <h3 class="part">부위별 값 (선택)</h3><p class="sub">부위별 근육분석, 부위별 체지방분석에서 kg으로 적힌 값이에요.</p>
  <div class="segtable"><span></span><span class="h">근육</span><span class="h">지방</span>${C.SEGS.map(([k, n]) => `<b>${n}</b>${['lean', 'fat'].map(t => `<div class="in u"><input id="${t}-${k}" inputmode="decimal" autocomplete="off" aria-label="${n} ${t === 'lean' ? '근육' : '지방'} kg" value="${m.seg[t][k] ?? ''}"><em>kg</em></div>`).join('')}`).join('')}</div>
  <p class="err" id="bErr" role="alert"></p><button class="btn">${has ? '다시 계산하기' : '내 몸 보기'}</button>${has ? '' : '<div class="btns"><button type="button" class="btn2" id="bSample">예시로 먼저 보기</button></div>'}</form>`;
  bindDate('bDay');
  let sex = m.sex;
  onChoice('bSex', v => { sex = v; if (!ready()) { S.me.sex = v; drawBody() } });
  const top = () => scrollTo({ top: 0, behavior: 'smooth' });
  $('#bSample')?.addEventListener('click', () => { S.me = structuredClone(SAMPLE); save(); refresh(); toast('예시 값이에요. 아래에서 내 값으로 바꾸세요'); top() });
  $('#bPhoto').onclick = () => $('#bFile').click();
  $('#bFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) fromPhoto(f) };
  $('#fb').addEventListener('submit', e => {
    e.preventDefault();
    const o = { sex, seg: { lean: {}, fat: {} } }, bad = [];
    for (const k in LIM) {
      const t = val(k), [a, b, label] = LIM[k], v = num(t, a, b), wrong = k === 'smm' ? t !== '' && v == null : v == null;
      o[k] = v; mark(k, wrong);
      if (wrong) bad.push([k, `${josa(label, '은', '는')} ${a}~${b} 사이로 넣어 주세요.`]);
    }
    for (const t of ['lean', 'fat']) for (const [k, n, p] of C.SEGS) {
      const id = `${t}-${k}`, x = val(id), [a, b] = SEGLIM[t][p], v = num(x, a, b), wrong = x !== '' && v == null;
      mark(id, wrong);
      if (wrong) bad.push([id, `${n} ${t === 'lean' ? '근육은' : '지방은'} ${a}~${b}kg 사이로 넣어 주세요.`]); else if (v != null) o.seg[t][k] = v;
    }
    const day = dateVal('bDay');
    if (!DATE.test(day) || day > today() || day < '2000-01-01') bad.push(['bDay', '잰 날짜를 오늘이나 그 전 날짜로 골라 주세요.']);
    if (!bad.length) {
      const fat = o.kg * o.pbf / 100, sum = t => Object.values(o.seg[t]).reduce((a, b) => a + b, 0), bmi = o.kg / (o.cm / 100) ** 2;
      if (bmi < 10 || bmi > 75) bad.push(['kg', '키와 체중이 서로 맞지 않아요. 두 값을 다시 확인해 주세요.']);
      else if (sum('lean') > o.kg - fat + 1.5) bad.push(['lean-tr', '부위별 근육을 더한 값이 체중에서 지방을 뺀 값보다 커요. 결과지를 다시 확인해 주세요.']);
      else if (sum('fat') > fat + 1.5) bad.push(['fat-tr', '부위별 지방을 더한 값이 전체 체지방보다 커요. 결과지를 다시 확인해 주세요.']);
      else if (o.smm != null && o.smm > o.kg - fat) bad.push(['smm', '골격근량이 체중에서 지방을 뺀 값보다 커요.']);
    }
    if (bad.length) {
      $('#bErr').textContent = num(val('age'), 0, 9) != null ? '내 몸 분석은 만 10세부터 할 수 있어요. 더 어린 아이는 아이 성장 탭을 이용해 주세요.' : bad[0][1];
      mark(bad[0][0], true); $('#' + bad[0][0]).focus(); return;
    }
    putHist(day, o);
    // 지난 날짜 기록을 넣을 때는 지금 보고 있는 최신 값을 그대로 둔다
    const newest = S.hist.at(-1).d === day;
    if (newest || !ready()) S.me = o;
    save(); refresh(); toast(newest ? '3D 몸과 비교 결과를 새로 만들었어요' : `${day.replaceAll('-', '.')} 기록을 변화 기록에 넣었어요`); top();
  });
}

export function initBody(onSave) {
  refresh = onSave;
  initHist((m, d) => { if (m) { S.me = m; save(); toast(`${d.replaceAll('-', '.')}에 잰 값으로 보여 드려요`) } else save(); refresh() });
  $('#views').onclick = e => { const b = e.target.closest('button'); if (b) stage?.view(+b.dataset.v) };
  $('#paint').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v !== 'look' && !ready()) { toast('인바디 정보를 먼저 입력해 주세요'); $('#fb').scrollIntoView({ behavior: 'smooth' }); return }
    mode = b.dataset.v;
    for (const x of $('#paint').children) x.setAttribute('aria-pressed', x === b);
    drawBody();
    if (mode !== 'look' && !hasSeg(mode)) toast('부위별 값이 없어서 몸 전체 기준으로 칠했어요');
  };
  $('#cmp').onchange = drawBody;
  $('#mixOpen').onclick = () => { if (!stage) { toast('3D 몸을 준비하는 중이에요. 잠시 뒤에 눌러 주세요'); return } $('#mixFile').click() };
  $('#mixFile').onchange = e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const m = shownBody(), r = C.body(m), [me, avg] = shapes(m, r);
    openMix(f, B, ready() ? [me, avg()] : [me], $('#mixOpen'));
    if (!ready()) toast('입력 전이라 평균 체형으로 겹쳐 보여요');
  };
  $('#boost').onchange = e => { drawBody(); if (e.target.checked && !(ready() && (hasSeg('lean') || hasSeg('fat')))) toast('부위별 값을 넣으면 차이가 보여요') };
  // 화면이 먼저 뜬 다음 3D 를 준비한다
  setTimeout(async () => {
    try { B = await loadBody(b64); stage = new Stage($('#stage'), B); stage.ondraw = placeTags; $('#stageLoad').remove(); drawBody() }
    catch (e) { console.error(e); stage = null; $('#stageLoad').textContent = '이 기기에서는 3D를 열 수 없어요. 아래 비교 결과는 그대로 볼 수 있어요.' }
  }, 30);
}
// 저장된 값을 모두 지웠을 때 색칠 방식도 처음으로
export function resetMode() { mode = 'look'; $('#cmp').checked = $('#boost').checked = false; for (const x of $('#paint').children) x.setAttribute('aria-pressed', x.dataset.v === 'look') }

/* 결과지 사진으로 입력칸 채우기. 계산은 사용자가 확인하고 버튼을 눌렀을 때만 한다 */
async function fromPhoto(file) {
  const box = $('#bOcr'), btn = $('#bPhoto');
  btn.disabled = true;
  box.innerHTML = '<div class="note ocrbox"><span id="bOcrT">사진을 준비하는 중</span><div class="prog"><i id="bOcrP"></i></div></div>';
  let r;
  try {
    r = await readSheet(file, (t, p) => { const a = $('#bOcrT'), b = $('#bOcrP'); if (a) a.textContent = `${t} ${Math.round(p * 100)}%`; if (b) b.style.width = `${Math.round(p * 100)}%` });
  } catch (err) {
    box.innerHTML = `<p class="err">${err.message === 'load' ? '글자 인식 프로그램을 받지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.' : '사진을 열지 못했어요. 다른 사진으로 해 주세요.'}</p>`;
    btn.disabled = false; return;
  }
  btn.disabled = false;
  const names = foundNames(r);
  if (!names.length) { box.innerHTML = '<p class="note warn">값을 찾지 못했어요. 결과지가 화면에 꽉 차게, 그림자 없이 밝고 반듯하게 다시 찍어 주세요. 아래에 직접 넣어도 돼요.</p>'; return }
  $('#fb').querySelectorAll('.got').forEach(x => x.classList.remove('got'));
  const put = (id, v) => { const e = $('#' + id); if (!e) return; e.value = String(v); mark(id, false); e.closest('.in')?.classList.add('got') };
  for (const k of ['age', 'cm', 'kg', 'pbf', 'smm']) if (r[k] != null) put(k, r[k]);
  for (const t of ['lean', 'fat']) for (const k in r.seg[t]) put(`${t}-${k}`, r.seg[t][k]);
  if (r.sex) $(`#bSex [data-v="${r.sex}"]`)?.click();
  const miss = [['age', '나이'], ['cm', '키'], ['kg', '체중'], ['pbf', '체지방률']].filter(([k]) => r[k] == null && !val(k)).map(x => x[1]);
  box.innerHTML = `<div class="note">사진에서 ${josa(names.join(', '), '을', '를')} 찾아 넣었어요. 색이 칠해진 칸이 결과지와 같은지 꼭 확인한 뒤 아래 버튼을 눌러 주세요.${miss.length ? ` <b>${josa(miss.join(', '), '은', '는')}</b> 찾지 못했어요. 직접 넣어 주세요.` : ''}</div>`;
}
