// '아이 성장' 화면: 개월별 키·몸무게 순위와 성장 곡선
import * as C from './calc.js';
import { ill } from './img.js';
import { $, n1, S, save, toast, num, DATE, field, choice, onChoice, val, mark, crowd, today, dateField, dateVal, bindDate, newKid, kidName } from './state.js';
import { sheet, closeSheet } from './ui.js';

let metric = 'height', picked = null, look = 'dots';
const lineup = (rank, label, big, small) => { let b = ''; for (let i = 1; i <= 100; i++) { const hh = 96 - (i - 1) * .5, me = i === rank; b += `<rect x="${(i - 1) * 2 + .3}" y="${110 - hh}" width="1.4" height="${hh}" rx=".7" fill="${me ? 'var(--me)' : i < rank ? 'var(--ahead)' : 'var(--behind)'}"${me ? ' stroke="var(--me)" stroke-width="1.2"' : ''}/>` }
  const x = (rank - 1) * 2 + 1; return `<svg viewBox="0 0 200 128" role="img" aria-label="${label}">${b}<path d="M${x} 12 v-2" /><text x="${Math.min(172, Math.max(28, x))}" y="8" text-anchor="middle" class="lu-me">우리 아이 ${rank}등</text><text x="1" y="124" class="lu-e">1등 (가장 ${big})</text><text x="199" y="124" text-anchor="end" class="lu-e">100등 (가장 ${small})</text></svg>` };
const Y0 = new Date().getFullYear();
export const resetGrow = () => { picked = null };
const ageText = m => { m = Math.floor(m); return m < 24 ? `${m}개월` : `만 ${m / 12 | 0}세${m % 12 ? ` ${m % 12}개월` : ''}` };

// 백분위(pct: 작은 쪽에서 몇 %인지)로 알기 쉬운 말과 색을 정한다
const WORDS = { height: ['또래보다 아주 작아요', '또래보다 작은 편이에요', '또래와 비슷해요', '또래보다 큰 편이에요', '또래보다 아주 커요'], weight: ['또래보다 아주 가벼워요', '또래보다 가벼운 편이에요', '또래와 비슷해요', '또래보다 무거운 편이에요', '또래보다 아주 무거워요'], bmi: ['체질량지수가 아주 낮아요', '체질량지수가 낮은 편이에요', '체질량지수가 보통이에요', '체질량지수가 높은 편이에요', '체질량지수가 아주 높아요'] };
const zone = pct => pct < 3 ? 0 : pct < 15 ? 1 : pct <= 85 ? 2 : pct <= 97 ? 3 : 4;
const say = (k, pct) => WORDS[k][zone(pct)];
const tone = pct => zone(pct) === 2 ? 'ok' : zone(pct) % 4 === 0 ? 'far' : 'mid';
const KW = { height: ['큰', '작은', '크고', '작아요'], weight: ['무거운', '가벼운', '무겁고', '가벼워요'], bmi: ['높은', '낮은', '높고', '낮아요'] };
// 한 항목: 값, 말, 작은 쪽↔큰 쪽 막대, 또래 중간과의 차이
function meter(name, v, unit, k, o) {
  const [big, small, bigV, smallV] = KW[k];
  const pos = Math.min(98, Math.max(2, o.pct)), d = v - o.median, ad = Math.abs(d), same = ad < .05;
  const more = Math.round(100 - o.rank), less = o.rank - 1; // rank 등이면 나보다 큰 아이 rank-1명, 작은 아이 100-rank명
  return `<div class="gm"><div class="gm-h"><b>${name}</b><span class="gm-v">${n1(v)}${unit}</span></div>
    <p class="gv ${tone(o.pct)}">${say(k, o.pct)} <span>· 100명 중 ${o.rank}등</span></p>
    <div class="gm-bar" role="img" aria-label="${name} ${say(k, o.pct)}. 100명 중 ${o.rank}등"><i style="left:${pos}%"></i></div>
    <div class="gm-scale"><span>${small} 쪽</span><span>또래 중간</span><span>${big} 쪽</span></div>
    <p class="sub gm-t">또래 중간값은 <b>${n1(o.median)}${unit}</b>${same ? '이고, 우리 아이와 거의 같아요.' : `이고, 우리 아이는 <b>${n1(ad)}${unit} ${d > 0 ? big : small}</b> 편이에요.`} 100명 중 ${less}명이 우리 아이보다 더 ${bigV}, ${more}명이 더 ${smallV}.</p></div>`;
}

export function renderGrow() {
  const G = S.grow, el = $('#p-grow'), kid = G.sex === 'M' ? '남아' : '여아';
  if (picked == null || !G.items[picked]) picked = G.items.length - 1;
  const it = G.items[picked];
  let h = kidBar() + '<div>';
  if (it) {
    const r = C.growth({ sex: G.sex, months: it.m, cm: it.cm, kg: it.kg }), main = r.height || r.weight;
    h += `<div class="card"><h2>${ageText(it.m)} ${G.name ? `${G.name}` : kid}, 또래 100명과 비교</h2>
    <p class="sub">같은 개월의 한국 ${kid} 100명을 ${r.height ? '키가 큰' : '몸무게가 무거운'} 순서로 세워 본 거예요. <b>1등이 가장 ${r.height ? '크고' : '무겁고'}, 100등이 가장 ${r.height ? '작아요' : '가벼워요'}.</b> 50등 안팎이면 딱 평균이에요.</p>
    <div class="lookp">${choice('gLook', [['dots', '점 100개'], ['line', '줄 세우기']], look, '등수 그림 모양')}</div>${look === 'line' ? `<div class="lineup">${lineup(main.rank, `${r.height ? '키' : '몸무게'} 100명 중 ${main.rank}등`, r.height ? '큼' : '무거움', r.height ? '작음' : '가벼움')}</div><p class="big lub">${main.rank}등<small>/ 100명</small></p><p class="gv ${tone(main.pct)}">${say(r.height ? 'height' : 'weight', main.pct)}</p><p class="sub dotnote">100명이 ${r.height ? '키' : '몸무게'} 순서대로 줄을 섰어요. <b>진한 막대</b>가 우리 아이예요. 막대 높이는 순서를 보기 쉽게 그린 그림이에요.</p>` : `<div class="crowd">${crowd(main.rank, `${r.height ? '키' : '몸무게'} 100명 중 ${main.rank}등`)}<div><p class="big">${main.rank}등<small>/ 100명</small></p><p class="gv ${tone(main.pct)}">${say(r.height ? 'height' : 'weight', main.pct)}</p></div></div>
    <p class="sub dotnote">점 100개가 또래 100명이에요. <b>큰 점</b>이 우리 아이, 왼쪽 위가 1등이에요.</p>`}
    <div class="gms">${r.height ? meter('키', it.cm, 'cm', 'height', r.height) : ''}${r.weight ? meter('몸무게', it.kg, 'kg', 'weight', r.weight) : ''}${r.bmi ? meter('체질량지수(BMI)', r.bmi.value, '', 'bmi', r.bmi) : ''}</div>${r.notes.map(n => `<p class="note ${n.k}">${n.t}</p>`).join('')}</div>
    <div class="card"><h2>성장 곡선</h2><div style="margin-top:8px">${choice('gMet', [['height', '키'], ['weight', '몸무게'], ['bmi', 'BMI']], metric, '성장 곡선 항목')}</div><div class="chart" id="gChart"></div></div>${future(G, it, r)}`;
  } else h += `<div class="card"><div class="illrow"><div><h2>우리 아이는 100명 중 몇 등일까요?</h2><p class="sub">태어난 날부터 만 18세 11개월까지, 개월 수가 같은 한국 아이들과 키와 몸무게를 비교해요.</p></div>${ill('boy')}</div><button type="button" class="btn" id="gAdd1">키와 몸무게 넣기</button></div>`;
  h += '</div><div>';
  if (G.items.length) h += `<div class="card"><h2>개월별 기록</h2>${G.items.map((x, n) => { const r = C.growth({ sex: G.sex, months: x.m, cm: x.cm, kg: x.kg }); return `<div class="rec"><div><b>${ageText(x.m)}</b><p>${[x.cm && n1(x.cm) + 'cm', x.kg && n1(x.kg) + 'kg'].filter(Boolean).join(', ')}</p><p class="gv ${tone((r.height || r.weight).pct)}">${say(r.height ? 'height' : 'weight', (r.height || r.weight).pct)}</p></div><button class="btn2" data-pick="${n}" aria-pressed="${n === picked}">${n === picked ? '보는 중' : r.height ? `키 ${r.height.rank}등` : `몸무게 ${r.weight.rank}등`}</button><button class="x" data-del="${n}" aria-label="${ageText(x.m)} 기록 지우기">×</button></div>` }).reverse().join('')}</div>`;
  el.innerHTML = h + '</div>';
  if (it) onChoice('gLook', v => { look = v; renderGrow() });
  if (it) { onChoice('gMet', v => { metric = v; growChart() }); growChart() }
  el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { picked = +b.dataset.pick; renderGrow() });
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { G.items.splice(+b.dataset.del, 1); picked = null; save(); renderGrow(); toast('기록을 지웠어요') });
  $('#gAdd1')?.addEventListener('click', openGrow); $('#fuBtn')?.addEventListener('click', parents);
  el.querySelectorAll('[data-kid]').forEach(b => b.onclick = () => { S.kid = +b.dataset.kid; S.grow = S.kids[S.kid]; picked = null; save(); renderGrow() });
  $('#kidNew')?.addEventListener('click', () => kidSheet(true)); $('#kidEdit')?.addEventListener('click', () => kidSheet(false));
}

/* 아이 고르기 */
const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/></svg>';
const kidBar = () => `<div class="kids"><div class="chips">${S.kids.map((k, i) => `<button type="button" data-kid="${i}" aria-pressed="${i === S.kid}">${kidName(k, i)}</button>`).join('')}${S.kids.length < 6 ? '<button type="button" class="ghost" id="kidNew">+ 아이 추가</button>' : ''}</div><button type="button" class="pen" id="kidEdit" aria-label="아이 정보 고치기">${PEN}</button></div>`;
function kidSheet(isNew) {
  const k = isNew ? newKid() : S.grow; let sex = k.sex, sure = 0;
  sheet(isNew ? '아이 추가' : '아이 정보', `<form id="fk" novalidate><div class="grid"><label class="f wide"><span>이름이나 별명 (8자까지)</span><div class="in"><input id="kName" maxlength="8" autocomplete="off" value="${k.name}" placeholder="예: 첫째"></div></label><div class="wide"><span class="lab">성별</span>${choice('kSex', [['M', '남아'], ['F', '여아']], k.sex, '성별')}</div>${dateField('kBirth', '생년월일 (넣으면 나이를 저절로 계산해요)', k.birth, { minY: Y0 - 19, maxY: Y0, x: 'wide' })}</div><p class="err" id="kErr" role="alert"></p><button class="btn">${isNew ? '추가하기' : '저장하기'}</button>${!isNew && S.kids.length > 1 ? '<button type="button" class="btn2 danger full" id="kDel">이 아이 기록 지우기</button>' : ''}</form>`);
  bindDate('kBirth'); onChoice('kSex', v => { sex = v });
  $('#fk').addEventListener('submit', e => {
    e.preventDefault(); const raw = $('#kBirth').value.trim(), b = dateVal('kBirth');
    if (raw && (!b || b > today())) { mark('kBirth', true); $('#kErr').textContent = '생년월일을 2019.03.20 처럼 오늘 이전 날짜로 넣어 주세요.'; return }
    Object.assign(k, { name: $('#kName').value.replace(/[<>&"'`]/g, '').trim().slice(0, 8), sex, birth: b || '', by: b ? 'date' : k.by });
    if (isNew) { S.kids.push(k); S.kid = S.kids.length - 1; S.grow = k; picked = null }
    save(); closeSheet(); renderGrow(); toast(isNew ? '아이를 추가했어요' : '저장했어요');
  });
  $('#kDel')?.addEventListener('click', e => { if (!sure) { sure = 1; e.target.textContent = '한 번 더 누르면 지워요'; return } S.kids.splice(S.kid, 1); S.kid = 0; S.grow = S.kids[0]; picked = null; save(); closeSheet(); renderGrow(); toast('기록을 지웠어요') });
}

function future(G, it, r) {
  if (!r.height || it.m < 24) return '';
  const { own, mid } = C.adult(G, it, r.height), v = C.speed(G, it), grown = it.m >= 216;
  let h = '<div class="card"><h2>앞으로 얼마나 클까요?</h2>';
  if (!grown) h += `<div class="fu"><div><span>지금 등수를 지키면</span><b>${n1(own)}cm</b></div>${mid ? `<div><span>부모 키로 보면</span><b>${n1(mid)}cm</b><small>보통 ${Math.round(mid - 8.5)}~${Math.round(mid + 8.5)}cm</small></div>` : ''}</div>`;
  else h += '<p class="sub">거의 다 자란 나이라 예상 키는 보여 드리지 않아요.</p>';
  if (v) { const d = v.v - v.avg; h += `<p class="note">${ageText(v.from)}부터 한 해에 <b>${n1(v.v)}cm</b>씩 자랐어요. 또래 중간은 한 해 ${n1(v.avg)}cm${Math.abs(d) < .4 ? '로 비슷해요.' : `라서 ${d > 0 ? '더 빨리' : '더 천천히'} 자란 셈이에요.`}</p>` }
  if (!grown) h += `<button type="button" class="btn2 full" id="fuBtn">${mid ? '부모 키 고치기' : '부모 키를 넣어 비교하기'}</button><p class="sub" style="margin-top:10px">만 18세 11개월 때의 예상 키예요. 사춘기가 빠르거나 늦으면 많이 달라질 수 있어서 참고만 해 주세요.</p>`;
  return h + '</div>';
}
function parents() {
  const G = S.grow;
  sheet('부모 키', `<form id="fp2" novalidate><div class="grid">${field('pPa', '아빠 키', 'cm', G.pa)}${field('pMa', '엄마 키', 'cm', G.ma)}</div><p class="err" id="p2Err" role="alert"></p><button class="btn">예상 키 보기</button></form>`);
  $('#fp2').addEventListener('submit', e => {
    e.preventDefault(); const a = num(val('pPa'), 120, 230), b = num(val('pMa'), 120, 230); mark('pPa', a == null); mark('pMa', b == null);
    if (a == null || b == null) { $('#p2Err').textContent = '키는 120~230cm 사이로 넣어 주세요.'; return }
    G.pa = a; G.ma = b; save(); closeSheet(); renderGrow();
  });
}

/* 키·몸무게 넣기 창 */
export function openGrow() {
  const G = S.grow;
  sheet(G.name ? `${G.name} 키와 몸무게 넣기` : '키와 몸무게 넣기', `<form id="fg" novalidate><div class="grid"><div class="wide">${choice('gSex', [['M', '남아'], ['F', '여아']], G.sex, '성별')}</div><div class="wide">${choice('gBy', [['months', '개월 수로'], ['date', '생년월일로']], G.by, '나이 입력 방법')}</div>
  ${G.by === 'date' ? `${dateField('gBirth', '아이 생년월일', G.birth, { minY: Y0 - 19, maxY: Y0, x: 'wide' })}${dateField('gDay', '키·몸무게를 잰 날', today(), { minY: Y0 - 19, maxY: Y0, x: 'wide' })}` : field('gM', '만 나이를 개월로', '개월', '', 'wide') + '<p class="sub wide">만 7세 3개월이면 7 × 12 + 3 = 87개월이에요.</p>'}${field('gCm', '키', 'cm', '')}${field('gKg', '몸무게', 'kg', '')}</div><p class="err" id="gErr" role="alert"></p><button class="btn">기록 추가</button></form>`);
  onChoice('gSex', v => { G.sex = v; save(); renderGrow() });
  onChoice('gBy', v => { G.by = v; save(); openGrow() });
  if (G.by === 'date') { bindDate('gBirth'); bindDate('gDay') }
  $('#fg').addEventListener('submit', e => { e.preventDefault(); add(G, G.sex === 'M' ? '남아' : '여아') });
}

function add(G, kid) {
  const bad = (id, t) => { mark(id, true); $('#gErr').textContent = t; $('#' + id).focus() };
  for (const x of document.querySelectorAll('#fg .bad')) x.classList.remove('bad');
  let mo;
  if (G.by === 'date') {
    const b = dateVal('gBirth'), d = dateVal('gDay');
    if (!DATE.test(b)) return bad('gBirth', '생년월일을 년·월·일로 골라 주시거나 2019.03.20 처럼 써 주세요.');
    if (!DATE.test(d) || d > today()) return bad('gDay', '잰 날은 오늘이나 그 전 날짜로 넣어 주세요.');
    if (d < b) return bad('gDay', '잰 날은 생년월일보다 뒤여야 해요.');
    mo = C.monthsBetween(b, d);
    if (mo > 227) return bad('gBirth', '만 18세 11개월까지 비교할 수 있어요.');
    G.birth = b;
  } else {
    mo = num(val('gM'), 0, 227);
    if (mo == null) return bad('gM', '개월 수는 0~227 사이로 넣어 주세요. 227개월은 만 18세 11개월이에요.');
    mo = Math.floor(mo);
  }
  const ct = val('gCm'), kt = val('gKg'), cm = num(ct, 30, 220), kg = num(kt, 1, 200);
  if (ct === '' && kt === '') return bad('gCm', '키나 몸무게 중 하나는 넣어 주세요.');
  if (ct !== '' && cm == null) return bad('gCm', '키는 30~220cm 사이로 넣어 주세요.');
  if (kt !== '' && kg == null) return bad('gKg', '몸무게는 1~200kg 사이로 넣어 주세요.');
  const z = C.growth({ sex: G.sex, months: mo, cm, kg });
  // 표준점수 6을 넘으면 단위나 자릿수를 잘못 넣은 것으로 본다
  if (z.height && Math.abs(z.height.z) > 6) return bad('gCm', `${ageText(mo)} ${kid} 키로는 너무 ${z.height.z > 0 ? '커요' : '작아요'}. 숫자를 다시 확인해 주세요.`);
  if (z.weight && Math.abs(z.weight.z) > 6) return bad('gKg', `${ageText(mo)} ${kid} 몸무게로는 너무 ${z.weight.z > 0 ? '많아요' : '적어요'}. 숫자를 다시 확인해 주세요.`);
  G.items = G.items.filter(x => x.m !== mo).concat({ m: mo, cm, kg }).sort((a, b) => a.m - b.m);
  picked = G.items.findIndex(x => x.m === mo);
  closeSheet(); save(); renderGrow(); toast('기록을 추가했어요'); scrollTo({ top: 0, behavior: 'smooth' });
}

export function growChart() {
  const el = $('#gChart'); if (!el) return;
  const G = S.grow, sex = G.sex, of = x => metric === 'height' ? x.cm : metric === 'weight' ? x.kg : x.cm && x.kg ? x.kg / (x.cm / 100) ** 2 : null;
  const pts = G.items.map((x, i) => ({ i, m: x.m, v: of(x) })).filter(p => p.v && C.lmsAt(metric, sex, p.m));
  if (!pts.length) { el.innerHTML = `<p class="sub">${metric === 'bmi' ? 'BMI는 만 2세부터, 키와 몸무게가 둘 다 있을 때 보여요.' : '이 항목의 기록이 없어요.'}</p>`; return }
  const lo = metric === 'bmi' ? 24 : 0;
  let a = Math.max(lo, Math.min(...pts.map(p => p.m)) - 9), b = Math.min(227, Math.max(...pts.map(p => p.m)) + 9);
  if (b - a < 24) { b = Math.min(227, a + 24); a = Math.max(lo, b - 24) }
  const W = Math.max(220, Math.min(520, el.clientWidth || 340)), fk = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, H = 250, L = 34 * fk, R = 46 * fk + 4, T = 12, D = 26 * fk;
  const ms = Array.from({ length: 41 }, (_, i) => a + (b - a) * i / 40);
  const curves = [[3, -1.881], [25, -.674], [50, 0], [75, .674], [97, 1.881]].map(([p, z]) => [p, ms.map(m => C.lmsX(C.lmsAt(metric, sex, m), z))]);
  let y0 = Math.min(...curves[0][1], ...pts.map(p => p.v)), y1 = Math.max(...curves[4][1], ...pts.map(p => p.v));
  const pad = (y1 - y0) * .05; y0 -= pad; y1 += pad;
  const X = m => L + (m - a) / (b - a) * (W - L - R), Y = v => T + (y1 - v) / (y1 - y0) * (H - T - D);
  const sy = [1, 2, 5, 10, 20, 50].find(s => (y1 - y0) / s <= 6) || 50, sx = [1, 3, 6, 12, 24, 36, 48].find(s => (b - a) / s <= Math.min(6, (W - L - R) / (40 * fk))) || 48;
  const [big, small] = metric === 'height' ? ['큰', '작은'] : metric === 'weight' ? ['무거운', '가벼운'] : ['높은', '낮은'];
  // 선 끝 이름표가 겹치면 위아래로 똑같이 밀어서 한 줄 간격을 만든다
  const ends = curves.map(([, v]) => Y(v[40]));
  for (let k = 0; k < 40; k++) for (let i = 1; i < 5; i++) { const d = 12 * fk - (ends[i - 1] - ends[i]); if (d > 0) { ends[i - 1] += d / 2; ends[i] -= d / 2 } }
  let g = '';
  for (let v = Math.ceil(y0 / sy) * sy; v <= y1; v += sy) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--soft)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  for (let m = Math.ceil(a / sx) * sx; m <= b; m += sx) g += `<text x="${X(m)}" y="${H - 8}" text-anchor="middle">${b <= 36 || sx < 12 ? m + '개월' : m / 12 + '세'}</text>`;
  for (const [n, [p, v]] of curves.entries()) g += `<path d="M${v.map((q, i) => `${X(ms[i]).toFixed(1)} ${Y(q).toFixed(1)}`).join('L')}" fill="none" stroke="${p === 50 ? 'var(--ink2)' : 'var(--curve)'}" stroke-width="${p === 50 ? 2 : 1.5}"/><text x="${W - R + 5}" y="${ends[n] + 4}">${p === 50 ? '50등' : 100 - p + '등'}</text>`;
  g += `<path d="M${pts.map(p => `${X(p.m)} ${Y(p.v)}`).join('L')}" fill="none" stroke="var(--me)" stroke-width="2"/>` + pts.map(p => `<circle cx="${X(p.m)}" cy="${Y(p.v)}" r="${p.i === picked ? 7 : 5}" fill="var(--me)" stroke="var(--card)" stroke-width="2"/>`).join('');
  const name = { height: '키', weight: '몸무게', bmi: 'BMI' }[metric], unit = { height: 'cm', weight: 'kg', bmi: '' }[metric];
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${name} 성장 곡선. 주황색이 아이 기록">${g}</svg><div class="tip" hidden></div><p class="sub">주황색이 아이 기록이에요. 위쪽 선일수록 ${big} 아이, 아래쪽 선일수록 ${small} 아이예요. 점을 누르면 등수가 보여요.</p>`;
  const tip = el.querySelector('.tip'), svg = el.querySelector('svg');
  const show = e => {
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, s = r.width / W;
    const p = pts.reduce((q, c) => Math.abs(X(c.m) - x) < Math.abs(X(q.m) - x) ? c : q);
    tip.textContent = `${ageText(p.m)} ${n1(p.v)}${unit}, ${C.rankOf(C.pctOf(C.lmsZ(C.lmsAt(metric, sex, p.m), p.v)))}등`;
    tip.hidden = false;
    const w = tip.offsetWidth / 2;
    tip.style.left = C.clamp(X(p.m) * s, w, r.width - w) + 'px'; tip.style.top = Math.max(Y(p.v) * s - 6, 34) + 'px';
  };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', () => { tip.hidden = true });
}
