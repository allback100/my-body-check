// '내 몸'의 부위별 메뉴: 3D 몸 옆 숫자 이름표, 고른 부위 설명, 왼쪽과 오른쪽 견주기
import * as C from './calc.js';
import { $, n1, josa } from './state.js';
import { ico, GO } from './img.js';

const NAME = Object.fromEntries(C.SEGS.map(([k, n]) => [k, n])), KIND = { lean: ['근육', 'muscle'], fat: ['지방', 'fat'] };
const pct = o => Math.round((o.ratio - 1) * 100), sign = d => Math.abs(d) < 1 ? '평균' : `${d > 0 ? '+' : '−'}${Math.abs(d)}%`;
export const cmpText = o => { const d = pct(o); return Math.abs(d) < 1 ? '평균과 같아요' : `평균보다 ${Math.abs(d)}% ${d > 0 ? '많아요' : '적어요'}` };

/* 이름표. 위에서부터 몸통, 팔, 다리 줄. 왼쪽·오른쪽 자리는 몸을 돌리면 따라 바뀐다 */
let pos = [];
const ROW = { tr: 1, la: 2, ra: 2, ll: 3, rl: 3 };
// 처음에 골라 둘 부위: 평균과 가장 많이 다른 곳
export const farthest = (r, m) => C.SEGS.map(([k]) => k).filter(k => r.seg[k][m]).sort((a, b) => Math.abs(r.seg[b][m].z) - Math.abs(r.seg[a][m].z))[0] || null;
export const labels = (r, m, on) => C.SEGS.filter(([k]) => r.seg[k][m]).map(([k, n]) => { const o = r.seg[k][m]; return `<button type="button" class="${k === 'ra' || k === 'rl' ? 'lf' : 'rt'}" style="--row:${ROW[k]}" data-seg="${k}" aria-pressed="${k === on}" aria-label="${n} ${KIND[m][0]} ${n1(o.kg)}kg, ${cmpText(o)}"><small>${n}</small><b>${n1(o.kg)}<i>kg</i></b><em>${sign(pct(o))}</em></button>` }).join('');
// 이름표 자리를 재 둔다(3D 를 그릴 때마다 재면 느리다)
export const measure = el => { pos = [...el.children].map(b => ({ k: b.dataset.seg, b, x: b.offsetLeft + el.offsetLeft, y: b.offsetTop + el.offsetTop, w: b.offsetWidth, h: b.offsetHeight, on: b.getAttribute('aria-pressed') === 'true' })) };
// 이름표와 몸을 선으로 잇는다. at(k): 그 부위의 화면 자리
export function lines(el, svg, at) {
  if (el.hidden || !el.classList.contains('side')) { if (svg.firstChild) svg.textContent = ''; return }
  const L = new Map(pos.map(p => [p.k, at(p.k)])); let turned = false;
  for (const [a, b] of [['la', 'ra'], ['ll', 'rl']]) { const A = L.get(a), B = L.get(b), pa = pos.find(p => p.k === a), pb = pos.find(p => p.k === b); if (!A || !B || Math.abs(A[0] - B[0]) < 6) continue; const left = A[0] < B[0]; if (pa.b.classList.contains('lf') !== left) { pa.b.className = left ? 'lf' : 'rt'; pb.b.className = left ? 'rt' : 'lf'; turned = true } }
  if (turned) measure(el);
  svg.innerHTML = pos.map(p => { const q = L.get(p.k); if (!q) return ''; const lf = p.b.classList.contains('lf'), x = lf ? p.x + p.w : p.x, y = p.y + p.h / 2; return `<g${p.on ? ' class="on"' : ''}><path d="M${x.toFixed(1)} ${y.toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}"/><circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="5"/></g>` }).join('');
}

/* 고른 부위 하나를 크게 */
export function partCard(r, k, m) {
  const o = k && r.seg[k][m]; if (!o) return `<div class="card pd" id="pDet"><h2>부위별 ${KIND[m][0]} 값이 없어요</h2><p class="sub">인바디 결과지의 ${m === 'lean' ? '부위별 근육분석' : '부위별 체지방분석'}에 적힌 kg 값을 넣어 보세요.</p><button type="button" class="btn2" data-add>부위별 ${KIND[m][0]} 넣기</button></div>`;
  return `<div class="card pd" id="pDet"><div class="pd-h"><h2>${NAME[k]} ${KIND[m][0]}</h2><span class="pill">${C.LEVEL_TEXT[o.level]}</span><strong>${o.rank}<small>등</small></strong></div><p>내 ${josa(KIND[m][0], '은', '는')} <b>${n1(o.kg, 2)}kg</b>, 같은 키와 나이의 평균 ${n1(o.avg, 2)}kg${Math.abs(pct(o)) < 1 ? '과 같아요' : `보다 <b>${Math.abs(pct(o))}% ${pct(o) > 0 ? '많아요' : '적어요'}</b>`}.</p><p class="sub">등수는 100명 중 많은 순이에요. 다른 부위의 숫자를 누르면 바뀌어요.</p></div>`;
}

/* 왼쪽과 오른쪽 견주기: 가운데에서 뻗은 길이가 실제 kg 에 비례한다 */
const PAIR = [['팔', 'la', 'ra'], ['다리', 'll', 'rl']];
function wing(r, m, [t, a, b]) {
  const l = r.seg[a][m]?.kg, q = r.seg[b][m]?.kg; if (!l || !q) return '';
  const top = Math.max(l, q) / .92, d = Math.abs(l - q) / ((l + q) / 2) * 100, few = l < q ? '왼' : '오른', many = few === '왼' ? '오른' : '왼', gap = n1(Math.max(.1, Math.abs(l - q)), Math.abs(l - q) < .1 ? 2 : 1), w = v => (v / top * 100).toFixed(1);
  const say = d < 3 ? '거의 같아요' : m === 'fat' ? `${many}${josa(t, '이', '가')} ${gap}kg 더 많아요` : d < 8 ? `${gap}kg 차이, 흔히 있는 작은 차이예요` : `${few}${josa(t, '이', '가')} ${gap}kg 적어요. 한쪽씩 하는 운동은 ${few}${t}부터, 한 세트 더 해 보세요`;
  return `<div class="wing ${m}"><p><span>${n1(l, 2)}kg</span><b>${t}</b><span>${n1(q, 2)}kg</span></p><div role="img" aria-label="${t} ${KIND[m][0]} 왼쪽 ${n1(l, 2)}kg, 오른쪽 ${n1(q, 2)}kg"><i><u style="width:${w(l)}%"></u></i><i><u style="width:${w(q)}%"></u></i></div><small${m === 'lean' && d >= 8 ? ' class="warn"' : ''}>${say}</small></div>`;
}
export function parts(r, segRows, legend) {
  const M = ['lean', 'fat'].map(m => [m, PAIR.map(p => wing(r, m, p)).join('')]).filter(x => x[1]);
  const pair = M.length ? `<div class="card wings"><h2>왼쪽과 오른쪽 견주기</h2><p class="sub">가운데에서 길게 뻗을수록 많아요.</p><p class="wg-h" aria-hidden="true"><span>왼쪽</span><span>오른쪽</span></p>${M.map(([m, h]) => `<h3>${ico(KIND[m][1])}${KIND[m][0]}</h3>${h}`).join('')}</div>` : '';
  const T = ['lean', 'fat'].filter(m => r.seg.tr[m]), trunk = T.length ? `<div class="card"><h2>몸통</h2><div class="trk">${T.map(m => `<div><small>${KIND[m][0]}</small><b>${n1(r.seg.tr[m].kg, 2)}<i>kg</i></b><small>${cmpText(r.seg.tr[m])}</small></div>`).join('')}</div></div>` : '';
  const all = `<div class="card"><details class="fold solo" id="pAll"><summary>${ico('people')}<span><b>평균과 견준 숫자 모두 보기</b><small>부위마다 등수와 평균</small></span>${GO}</summary><p class="sub">가운데 선이 같은 키, 같은 나이대 평균이에요.</p>${['lean', 'fat'].filter(m => r[m === 'lean' ? 'hasLean' : 'hasFat']).map(m => `<h3>부위별 ${KIND[m][0]}</h3>${segRows(r, m)}`).join('')}${legend()}</details></div>`;
  return pair + trunk + all;
}
