// '성장' 화면: 개월별 키·몸무게 순위와 성장 곡선
import * as C from './calc.js';
import { $, n1, S, save, toast, num, DATE, field, choice, onChoice, val, mark, crowd } from './state.js';

let metric = 'height', picked = null;
export const resetGrow = () => { picked = null };
const ageText = m => { m = Math.floor(m); return m < 24 ? `${m}개월` : `만 ${m / 12 | 0}세${m % 12 ? ` ${m % 12}개월` : ''}` };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };

export function renderGrow() {
  const G = S.grow, el = $('#p-grow'), kid = G.sex === 'M' ? '남아' : '여아';
  if (picked == null || !G.items[picked]) picked = G.items.length - 1;
  const it = G.items[picked];
  let h = '<div>';
  if (it) {
    const r = C.growth({ sex: G.sex, months: it.m, cm: it.cm, kg: it.kg }), main = r.height || r.weight;
    const stat = (name, v, unit, order, o) => `<div><dt>${name}</dt><dd><b>${n1(v)}${unit}</b><small>${order} 순서 ${o.rank}등, 중간 ${n1(o.median)}${unit}</small></dd></div>`;
    h += `<div class="card"><h2>${ageText(it.m)} ${kid} 성장 순위</h2><div class="crowd">${crowd(main.rank, `${r.height ? '키' : '몸무게'} 100명 중 ${main.rank}등`)}<div><p class="sub">${r.height ? '키가 큰 순서로' : '몸무게가 많이 나가는 순서로'}</p><p class="big">${main.rank}등<small>/ 100명</small></p></div></div>
    <dl class="stats">${r.height ? stat('키', it.cm, 'cm', '큰', r.height) : ''}${r.weight ? stat('몸무게', it.kg, 'kg', '무거운', r.weight) : ''}${r.bmi ? stat('체질량지수(BMI)', r.bmi.value, '', '높은', r.bmi) : ''}</dl>${r.notes.map(n => `<p class="note ${n.k}">${n.t}</p>`).join('')}</div>
    <div class="card"><h2>성장 곡선</h2><div style="margin-top:8px">${choice('gMet', [['height', '키'], ['weight', '몸무게'], ['bmi', 'BMI']], metric, '성장 곡선 항목')}</div><div class="chart" id="gChart"></div></div>`;
  } else h += '<div class="card"><h2>우리 아이는 100명 중 몇 등일까요?</h2><p class="sub">태어난 날부터 만 18세 11개월까지, 개월 수가 같은 한국 아이들과 키와 몸무게를 비교해요.</p></div>';
  h += `</div><div><form class="card" id="fg" novalidate><h2>키와 몸무게 기록</h2><div class="grid" style="margin-top:10px"><div class="wide">${choice('gSex', [['M', '남아'], ['F', '여아']], G.sex, '성별')}</div><div class="wide">${choice('gBy', [['months', '개월 수로 입력'], ['date', '생년월일로 입력']], G.by, '나이 입력 방법')}</div>
  ${G.by === 'date' ? `<label class="f"><span>생년월일</span><div class="in"><input type="date" id="gBirth" value="${G.birth}" max="${today()}"></div></label><label class="f"><span>잰 날짜</span><div class="in"><input type="date" id="gDay" value="${today()}" max="${today()}"></div></label>` : field('gM', '만 나이를 개월로', '개월', '', 'wide') + '<p class="sub wide">만 7세 3개월이면 7 × 12 + 3 = 87개월이에요.</p>'}${field('gCm', '키', 'cm', '')}${field('gKg', '몸무게', 'kg', '')}</div><p class="err" id="gErr" role="alert"></p><button class="btn">기록 추가</button></form>`;
  if (G.items.length) h += `<div class="card"><h2>개월별 기록</h2>${G.items.map((x, n) => { const r = C.growth({ sex: G.sex, months: x.m, cm: x.cm, kg: x.kg }); return `<div class="rec"><div><b>${ageText(x.m)}</b><p>${[x.cm && n1(x.cm) + 'cm', x.kg && n1(x.kg) + 'kg'].filter(Boolean).join(', ')}</p></div><button class="btn2" data-pick="${n}" aria-pressed="${n === picked}">${n === picked ? '보는 중' : r.height ? `키 ${r.height.rank}등` : `몸무게 ${r.weight.rank}등`}</button><button class="x" data-del="${n}" aria-label="${ageText(x.m)} 기록 지우기">×</button></div>` }).reverse().join('')}</div>`;
  el.innerHTML = h + '</div>';
  onChoice('gSex', v => { G.sex = v; save(); renderGrow() });
  onChoice('gBy', v => { G.by = v; save(); renderGrow() });
  if (it) { onChoice('gMet', v => { metric = v; growChart() }); growChart() }
  el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { picked = +b.dataset.pick; renderGrow() });
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { G.items.splice(+b.dataset.del, 1); picked = null; save(); renderGrow(); toast('기록을 지웠어요') });
  $('#fg').addEventListener('submit', e => { e.preventDefault(); add(G, kid) });
}

function add(G, kid) {
  const bad = (id, t) => { mark(id, true); $('#gErr').textContent = t; $('#' + id).focus() };
  for (const x of document.querySelectorAll('#fg .bad')) x.classList.remove('bad');
  let mo;
  if (G.by === 'date') {
    const b = $('#gBirth').value, d = $('#gDay').value;
    if (!DATE.test(b)) return bad('gBirth', '생년월일을 골라 주세요.');
    if (!DATE.test(d) || d < b) return bad('gDay', '잰 날짜는 생년월일보다 뒤여야 해요.');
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
  save(); renderGrow(); toast('기록을 추가했어요'); scrollTo({ top: 0, behavior: 'smooth' });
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
