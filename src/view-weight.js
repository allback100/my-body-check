// 내 몸 → 변화: 일주일 평균 체중 카드와 '체중만 넣기' 창
import * as C from './calc.js';
import { $, n1, S, save, today, toast, num, LIM, DATE, val, mark, dateField, dateVal, bindDate, putWt, syncMe, delBtn, onDel } from './state.js';
import { sheet, closeSheet } from './ui.js';
import { ico, GO } from './img.js';
import { stepper, bindSteps } from './step.js';
import { weights, weekWt } from './weight.js';

const md = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`, signed = v => `${v > 0 ? '+' : '−'}${n1(Math.abs(v))}`, same = v => Math.abs(v) < .05;
let after = () => {}, shown = 20, open = false;
export const initWeight = f => { after = f };

export function renderWeight() {
  if (!S.hist.length) return '';
  const w = weekWt(S, today()), L = S.wt, add = `<button type="button" class="card wt-add" id="wtAdd">${ico('inbody')}<span><b>오늘 체중 넣기</b><small>숫자 하나면 끝나요</small></span>${GO}</button>`;
  if (!L.length) return add;
  const d = w.odd ? null : w.diff, say = w.odd ? `${n1(w.odd[0])}kg과 ${n1(w.odd[1])}kg이 일주일 안에 함께 있어요. 잘못 넣은 값이면 지워 주세요` : d == null ? '평균이 내려가면 빠지는 중이에요' : Math.abs(d) < .15 ? '지난주와 거의 같아요' : d < 0 ? '평균이 내려갔으니 빠지는 중이에요' : '평균이 올랐으니 늘고 있어요';
  const rows = L.slice().reverse().slice(0, shown).map(x => `<li><span><b>${n1(x.kg)}kg</b><small>${x.d.slice(0, 4)}년 ${md(x.d)}</small></span>${delBtn(L.indexOf(x), `${md(x.d)} 체중`)}</li>`).join('');
  const list = `<details class="fold" id="wtMore"${open ? ' open' : ''}><summary><span><b>체중만 넣은 날</b><small>${L.length}번 넣었어요</small></span>${GO}</summary><ul class="wt-l">${rows}</ul>${L.length > shown ? `<button type="button" class="btn2 full" id="wtNext">더 보기 (${L.length - shown}개 남음)</button>` : ''}</details>`;
  if (!w.n) return `<div class="card">${list}</div>${aim()}${add}`; // 이번 주에 안 쟀어도 지난 기록은 보고 지울 수 있다
  return `<div class="card wt" id="wtCard"><h2 class="hero"><small>${w.n > 1 ? '이번 주 평균' : '이번 주에 잰 체중'}</small><b>${n1(w.avg)}<i>kg</i></b></h2><p class="wt-d"><em>${w.odd ? '기록을 확인해 주세요' : d == null ? w.n > 1 ? '다음 주에 견줘 드려요' : '두 번 넘게 재면 평균이 나와요' : same(d) ? '지난주 평균과 같아요' : `지난주 평균보다 ${signed(d)}kg`}</em></p>
  <div class="chart" id="wtChart"></div><p class="fd-n"><small>하루 체중은 물과 밥 때문에 오르내려요</small><b>${say}</b></p>
  ${list}</div>${aim()}${add}`;
}
// 목표가 있으면 얼마나 남았는지
function aim() {
  const g = S.goal; if (!g || S.me.age < 19) return ''; const p = C.progress(g, S.me), v = S.me.kg - g.kg;
  return `<div class="card wt-g"><h2>${p >= 100 ? '목표에 닿았어요!' : same(v) ? '체중은 목표에 닿았어요' : v > 0 === g.from.kg > g.kg || same(g.from.kg - g.kg) ? `목표까지 ${n1(Math.abs(v))}kg` : `목표보다 ${n1(Math.abs(v))}kg ${v > 0 ? '많아요' : '적어요'}`}</h2><i class="pg"><i style="width:${Math.max(3, p)}%"></i></i><p class="ld-e"><span>처음 ${n1(g.from.kg)}kg</span><em>${p}% 왔어요</em><span>목표 ${n1(g.kg)}kg</span></p></div>`;
}
export function bindWeight() {
  $('#wtAdd')?.addEventListener('click', openWeight); $('#wtMore')?.addEventListener('toggle', e => { open = e.target.open });
  if ($('#wtMore')) onDel($('#wtMore'), i => { S.wt.splice(i, 1); syncMe(); save(); after(); toast('그날 체중을 지웠어요') });
  $('#wtNext')?.addEventListener('click', () => { shown += 20; after('list') }); weightChart();
}
// 이레 동안의 점. 안 잰 날은 비워 두고 앞뒤 점을 잇는다
export function weightChart() {
  const el = $('#wtChart'); if (!el) return; const now = today(), w = weekWt(S, now), P = w.days.map((x, i) => ({ ...x, i })).filter(x => x.kg != null); if (!P.length) return;
  const fk = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, W = Math.max(200, Math.min(560, el.clientWidth || 320)), H = Math.round(180 * Math.max(1, fk * .95)), c = W / 7, top = 34 * fk, foot = 40 * fk, v = P.map(p => p.kg), mid = (Math.min(...v) + Math.max(...v)) / 2, span = Math.max(1, Math.max(...v) - Math.min(...v));
  const X = i => c * (i + .5), Y = k => top + (.5 - (k - mid) / span) * (H - top - foot), long = Math.max(...v.map(k => n1(k).length)), fs = Math.min(13 * fk, (c - 3) / (long * .6)), ds = Math.min(13 * fk, (c - 2) / 2.1);
  const band = P.length > 1 ? `<rect x="0" y="${(Y(w.avg) - 13 * fk).toFixed(1)}" width="${W}" height="${(26 * fk).toFixed(1)}" rx="8" fill="var(--band)"/><path d="M0 ${Y(w.avg).toFixed(1)}H${W}" stroke="var(--navy)" stroke-width="2" stroke-dasharray="5 5"/>` : '';
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="이번 주 체중: ${P.map(p => `${md(p.d)} ${n1(p.kg)}kg`).join(', ')}">${band}<path d="M${P.map(p => `${X(p.i).toFixed(1)} ${Y(p.kg).toFixed(1)}`).join('L')}" fill="none" stroke="var(--curve)" stroke-width="3" stroke-linejoin="round"/>
  ${w.days.map((x, i) => { const on = x.d === now; return (x.kg == null ? '' : `<circle cx="${X(i).toFixed(1)}" cy="${Y(x.kg).toFixed(1)}" r="${on ? 8 : 6.5}" fill="${on ? 'var(--me)' : '#58b890'}" stroke="var(--card)" stroke-width="3"/><text class="wt-v${on ? ' on' : ''}" x="${X(i).toFixed(1)}" y="${(Y(x.kg) - 13 * Math.max(1, fk)).toFixed(1)}" text-anchor="middle" style="font-size:${fs.toFixed(1)}px">${n1(x.kg)}</text>`) + `<text x="${X(i).toFixed(1)}" y="${(H - 8 * fk).toFixed(1)}" text-anchor="middle" style="font-size:${ds.toFixed(1)}px">${on ? '오늘' : '일월화수목금토'[new Date(x.d + 'T00:00:00Z').getUTCDay()]}</text>` }).join('')}</svg>`;
}

/* 체중만 넣기: 숫자 하나와 날짜. 체지방률은 마지막 인바디 값을 그대로 쓴다 */
export function openWeight() {
  const L = weights(S), last = L.at(-1), body = S.hist.at(-1), y = new Date().getFullYear(); let sure = '';
  sheet('오늘 체중', `<form class="card" id="fb" novalidate><div class="stpw"><div class="stps">${stepper('wKg', '체중', 'kg', last?.kg, 'wide', '')}</div></div>
  <details class="fold" id="wWhen"><summary><span><small>잰 날</small><b id="wDayT"></b></span>${GO}</summary><div class="grid">${dateField('wDay', '체중을 잰 날', today(), { minY: y - 10, maxY: y, x: 'wide' })}</div></details>
  <div class="stick"><p class="err" id="wErr" role="alert"></p><small>체지방률은 마지막 인바디(${md(body.d)}) 값을 그대로 써요</small><button class="btn">저장하기</button></div></form>`);
  bindDate('wDay');
  // 고른 날 바로 앞의 값과 견준다
  const see = () => { const d = dateVal('wDay'), v = num(val('wKg'), 0, 999), p = L.filter(x => x.d < d).at(-1), was = L.find(x => x.d === d), g = p && v != null ? v - p.kg : null, e = $('#wKgC');
    e.textContent = was && v != null && !same(v - was.kg) ? `그날 넣은 ${n1(was.kg)}kg을 바꿔요` : g == null ? '체중계의 숫자' : same(g) ? `${md(p.d)}과 같아요` : `${md(p.d)}보다 ${signed(g)}kg`; e.className = g != null && !same(g) ? 'on' : '';
    $('#wDayT').textContent = !d ? '날짜를 골라 주세요' : d === today() ? `오늘, ${md(d)}` : `${d.slice(0, 4)}년 ${md(d)}`; $('#shT').textContent = !d || d === today() ? '오늘 체중' : '그날 체중' };
  bindSteps($('#fb'), () => [.1, ...LIM.kg.slice(0, 2), last?.kg ?? 60], () => { sure = ''; see() }); see();
  for (const t of ['input', 'change', 'click', 'focusout']) $('#wWhen').addEventListener(t, () => setTimeout(() => $('#wDayT') && see()));
  $('#fb').addEventListener('submit', e => {
    e.preventDefault(); const kg = num(val('wKg'), LIM.kg[0], LIM.kg[1]), d = dateVal('wDay'), no = (id, t) => { mark(id, true); $('#wErr').textContent = t; const f = $('#' + id).closest('details'); if (f) f.open = true; $('#' + id).focus() }; $('#wErr').textContent = ''; mark('wDay', false);
    if (kg == null) return no('wKg', `체중은 ${LIM.kg[0]}~${LIM.kg[1]}kg 사이로 넣어 주세요.`);
    if (!DATE.test(d) || d > today() || d < '2000-01-01') return no('wDay', '잰 날짜를 오늘이나 그 전 날짜로 골라 주세요.');
    const v = Math.round(kg * 10) / 10, bmi = v / (S.me.cm / 100) ** 2, near = L.filter(x => x.d !== d).sort((a, b) => Math.abs(Date.parse(a.d) - Date.parse(d)) - Math.abs(Date.parse(b.d) - Date.parse(d)))[0];
    if (bmi < 10 || bmi > 75) return no('wKg', '키와 체중이 서로 맞지 않아요. 숫자를 다시 확인해 주세요.');
    // 자릿수를 잘못 쓰는 일이 많아서, 가까운 날과 많이 다르면 한 번 더 묻는다
    if (near && Math.abs(v - near.kg) > Math.max(5, near.kg * .1) && sure !== `${v}${d}`) { no('wKg', `${md(near.d)}의 ${n1(near.kg)}kg과 ${n1(Math.abs(v - near.kg))}kg 달라요. 맞으면 한 번 더 눌러 주세요.`); sure = `${v}${d}`; return }
    putWt(d, v); closeSheet(); save(); after(); const w = weekWt(S, today()); toast(w.n > 1 && !w.odd ? `저장했어요. 이번 주 평균은 ${n1(w.avg)}kg이에요` : '체중을 저장했어요');
  });
}
