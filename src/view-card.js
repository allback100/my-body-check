// 한 장 요약: 병원이나 가족에게 보여 줄 그림 한 장(JPEG)을 만든다. 만든 그림은 기기 밖으로 보내지 않는다
import * as C from './calc.js';
import { $, n1, S, SEX, ageBand, adultName, kidName, today, toast, saveFile, guessed, choice, onChoice } from './state.js';
import { sheet } from './ui.js';
import { ageText } from './grow-chart.js';
import { fitCard } from './view-fit.js';

const W = 1080, P = 64, INK = '#17241f', INK2 = '#56695f', GREEN = '#1a7a57', TINT = '#e3f2ea', LINE = '#d6e1db', FONT = 'Pretendard,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif';
const dot = d => d.replaceAll('-', '.'), signed = v => `${v > 0 ? '+' : '−'}${n1(Math.abs(v))}`;

function paper(title, sub) {
  const c = document.createElement('canvas'); c.width = W; c.height = 3200; const g = c.getContext('2d'); let y = 0;
  const text = (t, x, yy, size, { w = 500, col = INK, al = 'left', max } = {}) => { let s = size; do g.font = `${w} ${s}px ${FONT}`; while (max && g.measureText(t).width > max && (s -= 1) > 16); g.fillStyle = col; g.textAlign = al; g.fillText(t, x, yy) };
  const box = (x, yy, w, h, r, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x + r, yy); g.arcTo(x + w, yy, x + w, yy + h, r); g.arcTo(x + w, yy + h, x, yy + h, r); g.arcTo(x, yy + h, x, yy, r); g.arcTo(x, yy, x + w, yy, r); g.fill() };
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, c.height); g.fillStyle = GREEN; g.fillRect(0, 0, W, 190);
  text(title, P, 92, 54, { w: 800, col: '#fff', max: W - P * 2 - 230 }); text(sub, P, 146, 30, { col: '#e3f2ea', max: W - P * 2 }); text('내몸체크', W - P, 92, 34, { w: 800, col: '#fff', al: 'right' }); y = 190;
  return {
    head(t) { y += 72; text(t, P, y, 36, { w: 800 }); y += 24 },
    // [이름, 값, 설명] 을 한 줄에 셋씩
    boxes(L) { const G = 18, w = (W - P * 2 - G * 2) / 3, h = 168; L.forEach(([a, b, s], i) => { const x = P + i % 3 * (w + G), t = y + (i / 3 | 0) * (h + G); box(x, t, w, h, 26, TINT); text(a, x + 26, t + 46, 26, { col: INK2, max: w - 52 }); text(b, x + 26, t + 100, 46, { w: 800, col: GREEN, max: w - 52 }); if (s) text(s, x + 26, t + 142, 24, { col: INK2, max: w - 52 }) }); y += Math.ceil(L.length / 3) * (h + G) - G },
    // 왼쪽 글, 가운데 글, 오른쪽 굵은 글
    rows(L) { for (const [a, b, r] of L) { text(a, P, y + 42, 29, { w: 700, max: 330 }); const x = r ? 350 : 190; text(b, P + x, y + 42, 27, { col: INK2, max: W - P * 2 - x - (r ? 130 : 0) }); text(r, W - P, y + 42, 31, { w: 800, col: GREEN, al: 'right', max: 120 }); y += 62; g.fillStyle = LINE; g.fillRect(P, y, W - P * 2, 2) } },
    // 점이 둘 이상인 꺾은선. pts: [이름, 값]
    line(name, unit, pts) {
      const x0 = P + 20, x1 = W - P - 20, h = 190, v = pts.map(p => p[1]), lo = Math.min(...v), hi = Math.max(...v), q = Math.max(hi - lo, .5), X = i => x0 + 40 + (x1 - x0 - 80) * i / (pts.length - 1), Y = z => y + 108 + (h - 70) * (1 - (z - lo) / q);
      text(name, P, y + 34, 28, { w: 700 }); g.strokeStyle = GREEN; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(i), Y(p[1]))); g.stroke();
      const every = Math.ceil(pts.length / 6), last = pts.length - 1; pts.forEach((p, i) => { g.fillStyle = GREEN; g.beginPath(); g.arc(X(i), Y(p[1]), 9, 0, 7); g.fill(); if ((last - i) % every) return; text(n1(p[1]) + unit, X(i), Y(p[1]) - 20, 24, { w: 700, al: 'center' }); text(p[0], X(i), y + h + 90, 22, { col: INK2, al: 'center' }) });
      y += h + 114;
    },
    gap(n) { y += n },
    end(L) { y += 48; for (const t of L) { text(t, P, y, 23, { col: INK2, max: W - P * 2 }); y += 36 } y += 30; const o = document.createElement('canvas'); o.width = W; o.height = Math.min(y, c.height); o.getContext('2d').drawImage(c, 0, 0); return o },
  };
}

const GUESS = g => `체중은 ${dot(g.d)}, 체지방률은 ${dot(g.of)} 인바디 값이라 근육과 지방은 어림값이에요.`;
/* 병원용 큰 글자: 꼭 필요한 다섯 숫자를 지난번과 나란히. 기준보다 높거나 낮은 값은 색과 글로 알린다. ask: 물어볼 것 */
export function drawClinicCard(ask = '') {
  const m = S.me, H = S.hist, g = guessed(), a = g ? H.at(-1) : H.at(-2), d = g ? g.d : H.at(-1)?.d || today(), kid = m.age < 19, [lo, hi] = m.sex === 'M' ? [10, 20] : [18, 28], bmi = x => x.kg / (x.cm / 100) ** 2, fat = x => x.kg * x.pbf / 100, RED = '#b3410f', md = q => `${+q.slice(5, 7)}월 ${+q.slice(8)}일`, yr = q => q.slice(0, 4) === d.slice(0, 4) ? md(q) : `${q.slice(2, 4)}년 ${md(q)}`;
  const mark = (v, l, h) => kid || v == null ? '' : v < l ? '낮아요' : v > h ? '높아요' : '';
  const L = [['체중', S.goal && !kid ? `목표 ${n1(S.goal.kg)}kg` : '', x => x.kg, 'kg', ''], ['BMI', kid ? '' : '정상 18.5~23', bmi, '', mark(bmi(m), 18.5, 23 - 1e-9)], ['체지방률', kid ? '' : `인바디 표준 ${lo}~${hi}%`, x => x.pbf, '%', mark(m.pbf, lo, hi)], ['골격근량', g ? `${md(g.of)}에 잰 값` : '', x => x.smm, 'kg', ''], ['체지방량', g ? '어림값' : '', fat, 'kg', '']].filter(q => q[2](m) != null);
  const c = document.createElement('canvas'); c.width = W; c.height = 2600 + ask.split('\n').length * 62; const x = c.getContext('2d'); let y = 0;
  const T = (t, px, py, size, { w = 500, col = INK, al = 'left', max } = {}) => { let s = size; do x.font = `${w} ${s}px ${FONT}`; while (max && x.measureText(t).width > max && (s -= 1) > 18); x.fillStyle = col; x.textAlign = al; x.fillText(t, px, py) }, rule = () => { x.fillStyle = LINE; x.fillRect(P, y, W - P * 2, 3) };
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, c.height);
  T(`${S.adult || S.adults[0].name ? adultName() + '님 ' : ''}몸 기록`, P, 118, 72, { w: 800, max: 520 }); T(`${SEX[m.sex]}, 만 ${m.age}세, ${n1(m.cm)}cm`, W - P, 114, 40, { col: INK2, al: 'right', max: 410 }); y = 160;
  const c1 = 700, c2 = W - P; if (a) T(yr(a.d), c1, y + 52, 36, { col: INK2, al: 'right', max: 250 }); T(a ? yr(d) : `잰 날 ${dot(d)}`, c2, y + 52, 36, { col: INK2, al: 'right', max: 280 }); y += 76;
  for (const [n, s, f, u, k] of L) {
    rule(); const v = f(m), o = a && f(a); T(n, P, y + (s || k ? 66 : 88), 50, { w: 800, max: 300 }); if (s || k) T(s, P, y + 116, 34, { col: INK2, max: 330 });
    if (o != null) T(n1(o), c1, y + 92, 48, { col: INK2, al: 'right', max: 190 }); T(n1(v) + u, c2, y + (k ? 76 : 94), 72, { w: 800, al: 'right', col: k ? RED : INK, max: 290 }); if (k) T(`기준보다 ${k}`, c2, y + 122, 32, { w: 700, al: 'right', col: RED, max: 290 }); y += 146;
  }
  rule();
  // 체중의 흐름: 인바디로 잰 날과 마지막 체중만
  const Q = H.slice(g ? -5 : -6).map(q => [q.d, q.kg]).concat(g ? [[g.d, m.kg]] : []); if (Q.length > 1) {
    T('체중의 변화', P, y + 64, 40, { w: 700, col: INK2 }); const v = Q.map(q => q[1]), l = Math.min(...v), q = Math.max(Math.max(...v) - l, .5), X = i => P + 70 + (W - P * 2 - 140) * i / (Q.length - 1), Y = z => y + 160 + 90 * (1 - (z - l) / q);
    x.strokeStyle = GREEN; x.lineWidth = 7; x.lineJoin = 'round'; x.beginPath(); Q.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(i), Y(p[1]))); x.stroke();
    Q.forEach((p, i) => { x.fillStyle = GREEN; x.beginPath(); x.arc(X(i), Y(p[1]), 12, 0, 7); x.fill(); T(n1(p[1]), X(i), Y(p[1]) - 26, 38, { w: 800, al: 'center' }); T(p[0].slice(2, 7).replace('-', '.'), X(i), y + 312, 30, { col: INK2, al: 'center' }) }); y += 346;
  }
  if (ask.trim()) {
    // 물어볼 것: 칸 너비에 맞춰 줄을 바꾼다
    x.font = `800 46px ${FONT}`; const R = []; for (const t of ask.trim().split(/\n+/)) { let s = ''; for (const w of t.trim().split(/\s+/)) { for (let k = s ? s + ' ' + w : w; ;) { if (x.measureText(k).width <= W - P * 2 - 80) { s = k; break } if (s) { R.push(s); s = ''; k = w; continue } let n = k.length; while (n > 1 && x.measureText(k.slice(0, n)).width > W - P * 2 - 80) n--; R.push(k.slice(0, n)); k = k.slice(n) } } if (s) R.push(s) }
    const B = R, h = 104 + B.length * 62; y += 30; x.fillStyle = '#ffefc0'; x.beginPath(); x.roundRect ? x.roundRect(P, y, W - P * 2, h, 32) : x.rect(P, y, W - P * 2, h); x.fill(); T('물어볼 것', P + 40, y + 62, 34, { w: 700, col: '#4c4a36' }); B.forEach((t, i) => T(t, P + 40, y + 122 + i * 62, 46, { w: 800 })); y += h;
  }
  y += 56; for (const t of [...(g ? [GUESS(g)] : []), `내몸체크 앱에 넣은 기록이에요. 만든 날 ${dot(today())}`]) { T(t, P, y, 28, { col: INK2, max: W - P * 2 }); y += 42 } y += 20;
  const o = document.createElement('canvas'); o.width = W; o.height = Math.min(y, c.height); o.getContext('2d').drawImage(c, 0, 0); return o;
}
export function drawBodyCard() {
  const m = S.me, r = C.body(m), H = S.hist, g = guessed(), a = g ? H.at(-1) : H.at(-2), d = g ? g.d : H.at(-1)?.d || today(), was = (k, u) => a?.[k] != null && m[k] != null ? (Math.abs(m[k] - a[k]) < .05 ? '지난번과 같아요' : `지난번보다 ${signed(m[k] - a[k])}${u}`) : '';
  const p = paper(`${S.adult || S.adults[0].name ? adultName() + '님의 ' : '내 '}몸 요약`, `${SEX[m.sex]} · 만 ${m.age}세 · 키 ${n1(m.cm)}cm · 잰 날 ${dot(d)}`);
  p.head('인바디'); p.boxes([['체중', n1(m.kg) + 'kg', was('kg', 'kg')], ['체지방률', n1(m.pbf) + '%', g ? `${dot(g.of)}에 잰 값` : was('pbf', '%p')], ['골격근량', m.smm != null ? n1(m.smm) + 'kg' : '기록 없음', g && m.smm != null ? `${dot(g.of)}에 잰 값` : was('smm', 'kg')], ['BMI', n1(r.bmi), '몸무게 ÷ 키²'], ['제지방량', n1(r.ffm) + 'kg', `많은 순 ${r.lean.rank}등 / 100명`], ['체지방량', n1(r.fat) + 'kg', `많은 순 ${r.fatty.rank}등 / 100명`]]);
  const L = H.slice(-12); if (L.length > 1) { const day = x => dot(x.d).slice(2); p.head('변화'); p.line('체중', 'kg', L.map(x => [day(x), x.kg])); p.line('체지방률', '%', L.map(x => [day(x), x.pbf])) }
  const f = fitCard(); if (f) { p.head(`체력: 100명 중 ${f.rank}등${f.athlete ? ' (운동선수와 비교)' : ''}`); p.rows(f.rows.slice(0, 8).map(([a, b, n]) => [a, b, n + '등'])) }
  return p.end([`등수는 ${ageBand(m.age)} ${SEX[m.sex]} 기준 자료로 계산한 추정값이에요.${f ? ' 체력 등수는 앞선 순서예요.' : ''} 진단이 아니에요.`, ...(g ? [GUESS(g)] : []), `만든 날 ${dot(today())}`]);
}
export function drawKidCard() {
  const G = S.grow, it = G.items.at(-1), all = i => C.growth({ sex: G.sex, months: i.m, cm: i.cm, kg: i.kg }), r = all(it), box = (n, o, v) => [n, v || '기록 없음', o ? `${{ 키: '큰', 몸무게: '무거운', BMI: '높은' }[n]} 순 ${o.rank}등 / 100명` : ''], pt = (k, u) => { const L = G.items.filter(i => i[k]).slice(-12); return L.length > 1 && L.map(i => [ageText(i.m).replace('만 ', ''), i[k]]) };
  const p = paper(`${kidName(G, S.kid)} 성장 요약`, `${G.sex === 'M' ? '남아' : '여아'} · ${ageText(it.m)}${G.birth ? ` · 생년월일 ${dot(G.birth)}` : ''}${it.d ? ` · 잰 날 ${dot(it.d)}` : ''}`);
  p.head('가장 최근 기록'); p.boxes([box('키', r.height, it.cm && n1(it.cm) + 'cm'), box('몸무게', r.weight, it.kg && n1(it.kg) + 'kg'), box('BMI', r.bmi, it.cm && it.kg && n1(it.kg / (it.cm / 100) ** 2))]);
  const h = pt('cm'), k = pt('kg'); if (h || k) { p.head('변화'); if (h) p.line('키', 'cm', h); if (k) p.line('몸무게', 'kg', k) }
  p.head('기록'); p.rows(G.items.slice(-10).reverse().map(i => { const q = all(i); return [i.d ? dot(i.d) : ageText(i.m), [i.d && ageText(i.m).replace('만 ', ''), i.cm && `키 ${n1(i.cm)}cm${q.height ? ` (${q.height.rank}등)` : ''}`, i.kg && `몸무게 ${n1(i.kg)}kg${q.weight ? ` (${q.weight.rank}등)` : ''}`].filter(Boolean).join(' · '), ''] }));
  return p.end(['등수는 또래 100명을 큰 순서로 세운 추정값이에요. 진단이 아니에요.', '자료: 질병관리청·대한소아청소년과학회, 2017 소아청소년 성장도표', `만든 날 ${dot(today())}`]);
}

function show(c, name, title = '한 장 요약', why = '병원이나 가족에게 보여 주기 좋은 그림이에요.', top = '') {
  let url = c.toDataURL('image/jpeg', .92);
  sheet(title, `${top}<p class="sub">${why} 저장하기 전에는 어디로도 보내지 않아요.</p><button type="button" class="btn" id="cSave">그림 저장하기</button><img class="cardimg" id="cImg" alt="${title} 그림" src="${url}" style="margin-top:12px">`);
  $('#cSave').onclick = async () => {
    if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'image', name, data: url })); return toast('저장할 곳을 골라 주세요') }
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92)); if (await saveFile(name, blob)) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); toast('그림을 저장했어요. 다운로드 폴더를 확인하세요');
  };
  // 그림만 바꾸기
  return n => { c = n; url = c.toDataURL('image/jpeg', .92); $('#cImg').src = url };
}
const day = () => today().replaceAll('-', '');
export const monthCard = (m, tiles, rows) => {
  const p = paper(`${+m.slice(5)}월 돌아보기`, `${S.adult || S.adults[0].name ? adultName() + '님의 ' : ''}${m.slice(0, 4)}년 ${+m.slice(5)}월`);
  p.head('이만큼 했어요'); p.boxes(tiles); p.head('한 운동'); p.rows(rows.slice(0, 14)); show(p.end([`만든 날 ${dot(today())}`]), `내몸체크-${m}-돌아보기.jpg`, `${+m.slice(5)}월 돌아보기`, '한 달 동안 한 것을 모은 그림이에요.');
};
// 내 몸: 자세한 한 장과 병원용 큰 글자 가운데 고른다. 물어볼 것은 저장하지 않고 창을 닫을 때까지만 둔다
export function bodyCard() {
  const name = `내몸체크-요약-${day()}.jpg`, box = pick => `${choice('cKind', [['all', '자세히'], ['big', '병원용 큰 글자']], pick, '그림 모양')}${pick === 'big' ? '<label class="f ask1"><span>물어볼 것 (안 써도 돼요)</span><textarea id="cAsk" rows="2" maxlength="120" placeholder="예: 무릎이 아플 때 해도 되는 운동은?"></textarea></label>' : ''}`;
  const all = () => { show(drawBodyCard(), name, undefined, undefined, box('all')); onChoice('cKind', v => v === 'big' && big()); $('#cKind [aria-pressed=true]').focus({ preventScroll: true }) };
  const big = () => { const put = show(drawClinicCard(), `내몸체크-병원용-${day()}.jpg`, '병원에 보여 줄 한 장', '꼭 필요한 숫자만 크게 넣었어요.', box('big')); let tm = 0; onChoice('cKind', v => v === 'all' && all()); $('#cKind [aria-pressed=true]').focus({ preventScroll: true }); $('#cAsk').oninput = e => { clearTimeout(tm); tm = setTimeout(() => $('#cAsk') && put(drawClinicCard(e.target.value)), 250) }; $('#cAsk').onchange = e => { clearTimeout(tm); put(drawClinicCard(e.target.value)) } };
  all();
}
export const kidCard = () => show(drawKidCard(), `내몸체크-성장-${day()}.jpg`);
