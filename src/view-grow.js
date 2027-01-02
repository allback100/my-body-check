// '아이 성장' 화면. 안쪽 메뉴 넷: 지금(또래와 비교), 변화(등수와 성장 곡선), 앞으로(예상 키), 기록
import * as C from './calc.js';
import { ico, ill, bi, GO, IMG, WHO } from './img.js';
import { $, n1, S, save, toast, num, DATE, field, choice, onChoice, val, mark, today, dateField, dateVal, bindDate, newKid, kidName, josa, daysSince, addDays } from './state.js';
import { kidCard } from './view-card.js';
import { sheet, closeSheet } from './ui.js';
import { scene } from './figure.js';
import { hill, lineup, people } from './rank-art.js';
import { row, door, picks } from './grow-ahead.js';
import { RULER, ruler } from './ruler.js';
import { sibs, sibView, sibTitle, sibDraw, bindSibs, resetSibs } from './view-sibs.js';
import { curve, ageText, NAME, UNIT, SIDE } from './grow-chart.js';

const PARTS = [['now', '지금'], ['change', '변화'], ['next', '앞으로'], ['list', '기록']], KINDS = ['height', 'weight', 'bmi'], Y0 = new Date().getFullYear();
// part: 보고 있는 메뉴, picked: 보고 있는 기록, mate: 겹쳐 볼 다른 아이, at: '앞으로'에서 보고 있는 나이(개월)
let part = 'now', metric = 'height', picked = null, look = 'hill', range = 'near', mate = null, at = null, playing = 0, both = false; // both: 형제자매를 함께 보는 중
export const resetGrow = () => { part = 'now'; picked = mate = at = null; both = false; resetSibs() };
const stop = () => { clearTimeout(playing); playing = 0 };

/* 알기 쉬운 말. 백분위(pct: 작은 쪽에서 몇 %인지)로 정한다 */
const WORDS = { height: ['또래보다 아주 작아요', '또래보다 작은 편이에요', '또래와 비슷해요', '또래보다 큰 편이에요', '또래보다 아주 커요'], weight: ['또래보다 아주 가벼워요', '또래보다 가벼운 편이에요', '또래와 비슷해요', '또래보다 무거운 편이에요', '또래보다 아주 무거워요'], bmi: ['체질량지수가 아주 낮아요', '체질량지수가 낮은 편이에요', '체질량지수가 보통이에요', '체질량지수가 높은 편이에요', '체질량지수가 아주 높아요'] };
const KW = { height: ['크고', '작아요', '커요'], weight: ['무겁고', '가벼워요', '무거워요'], bmi: ['높고', '낮아요', '높아요'] };
const zone = pct => pct < 3 ? 0 : pct < 15 ? 1 : pct <= 85 ? 2 : pct <= 97 ? 3 : 4, say = (k, pct) => WORDS[k][zone(pct)], tone = pct => zone(pct) === 2 ? 'ok' : zone(pct) % 4 === 0 ? 'far' : 'mid';
const kidWord = G => G.sex === 'M' ? '남아' : '여아', who = G => G.name || '우리 아이', short = G => G.name && G.name.length < 5 ? G.name : '아이', dot = d => d.replaceAll('-', '.'), kday = d => { const [y, m, q] = d.split('-').map(Number); return `${y}년 ${m}월 ${q}일` };
const rankAll = (G, it) => C.growth({ sex: G.sex, months: it.m, cm: it.cm, kg: it.kg });
const signed = (v, u) => `${v < -.049 ? '-' : v > .049 ? '+' : ''}${n1(Math.abs(v))}${u}`;
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>', PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/></svg>';

export function renderGrow() {
  stop(); const G = S.grow, el = $('#p-grow'), N = G.items.length;
  if (picked == null || !G.items[picked]) picked = N - 1; if (mate != null && (mate === S.kid || !S.kids[mate])) mate = null;
  if (both && sibs().length < 2) both = false;
  // 다시 그려도 누르던 단추를 잃지 않게(키보드, 화면 읽어 주는 기능)
  const f = document.activeElement, was = el.contains(f) ? f.id ? '#' + f.id : f.dataset.f ? `[data-f="${f.dataset.f}"]` : '' : '';
  el.innerHTML = kidBar() + (both ? sibView() : (N && part === 'now' ? remind(G) : '') + (N ? `<div class="seg menu gmenu" id="gMenu" role="group" aria-label="아이 성장 메뉴">${PARTS.map(([k, t]) => `<button type="button" data-v="${k}" data-f="m-${k}" aria-pressed="${k === part}">${t}</button>`).join('')}</div>` + { now, change, next, list }[part](G) : intro()));
  bind(G, el); growChart(); if (was) el.querySelector(was)?.focus({ preventScroll: true });
}
// 다시 재기 알림: 마지막으로 잰 지 6개월이 지나면 보여 준다(만 18세까지)
function remind(G) {
  const d = G.items.at(-1).d, n = d ? daysSince(d) : 0; if (n < 180 || G.later > today() || (G.birth && C.monthsBetween(G.birth, today()) > 227)) return '';
  return `<div class="rem" role="status"><p>${josa(who(G), '을', '를')} 잰 지 <b>${Math.floor(n / 30.4)}개월</b> 지났어요</p><button type="button" class="chip" id="grNow">새로 넣기</button><button type="button" class="pen" id="grLater" aria-label="한 달 뒤에 다시 알리기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
}
// 화면 맨 위의 큰 제목과 한 줄 설명(가장 마지막 기록)
export function growTitle() {
  if (both && sibs().length > 1) return sibTitle();
  const G = S.grow, it = G.items.at(-1); if (!it) return ['우리 아이, 얼마나 컸을까요?', '키와 몸무게를 한국 또래 100명과 견줘 봐요.'];
  const r = rankAll(G, it), k = KINDS.find(q => r[q]), o = r[k]; return [`${josa(who(G), '은', '는')} ${say(k, o.pct)}`, `${ageText(it.m)}, ${it.cm ? `키 ${n1(it.cm)}cm` : `몸무게 ${n1(it.kg)}kg`}. 또래 100명 중 ${o.rank}등이에요.`];
}
const goTo = v => { part = v; if (v !== 'next') at = null; renderGrow() };
const intro = () => `<div><div class="card"><div class="illrow"><div><h2>키만 넣어도 바로 알 수 있어요</h2><p class="sub">태어난 날부터 만 18세 11개월까지, 개월 수가 같은 한국 아이들과 키와 몸무게를 비교해요.</p></div>${ill('measure')}</div><button type="button" class="btn" id="gAdd1">키와 몸무게 넣기</button></div></div>
  <div><div class="card"><h2>이런 걸 볼 수 있어요</h2><ul class="gwhat"><li><b>지금</b> 또래 100명 중 몇 등인지, 또래 옆에 세우면 얼마나 차이 나는지</li><li><b>변화</b> 등수가 어떻게 바뀌는지, 또래만큼 자라고 있는지</li><li><b>앞으로</b> 생일마다 키가 얼마쯤 될지, 다 크면 엄마·아빠와 얼마나 차이 날지</li></ul></div></div>`;

/* ---------- 지금 ---------- */
function now(G) {
  const it = G.items[picked], r = rankAll(G, it), have = KINDS.filter(k => r[k]), k = have.includes(metric) ? metric : have[0], o = r[k], N = G.items.length, d = o.value - o.median, unit = UNIT[k];
  const hero = `<section class="card gh"><div class="gh-top"><button type="button" class="gh-n" id="gPrev" aria-label="앞 기록 보기"${picked ? '' : ' disabled'}>${ARROW}</button><div><h2>${ageText(it.m)}</h2><p class="sub">${it.d ? dot(it.d) + '에 잼, ' : ''}${N > 1 ? picked === N - 1 ? '마지막 기록' : `기록 ${N}개 중 ${picked + 1}번째` : '첫 기록'}</p></div><button type="button" class="gh-n" id="gNext" aria-label="다음 기록 보기"${picked < N - 1 ? '' : ' disabled'}>${ARROW}</button></div>
    ${it.cm ? '<div class="gh-s" id="gScene"></div>' : ''}<div class="gh-t"><p class="gh-r"><span>${NAME[k]} 100명 중</span><b>${o.rank}<small>등</small></b></p><div><p class="gv ${tone(o.pct)}">${say(k, o.pct)}</p><p class="sub">또래 중간(${n1(o.median)}${unit})${Math.abs(d) < .05 ? '과 똑같아요' : `보다 <b>${n1(Math.abs(d))}${unit} ${KW[k][d > 0 ? 2 : 1]}</b>`}</p></div></div></section>
    <div class="gt" role="group" aria-label="등수를 볼 항목">${have.map(q => `<button type="button" data-tile="${q}" data-f="t-${q}" aria-pressed="${q === k}"><span>${NAME[q]}</span><b>${n1(r[q].value)}<small>${UNIT[q]}</small></b><em>${r[q].rank}등</em></button>`).join('')}</div>`;
  // 살펴볼 점은 한 칸에 모은다
  const W = C.watch(G, it.m).map(w => w.k === 'slow' ? `최근 ${w.gap}개월 동안 한 해 <b>${n1(w.year)}cm꼴</b>로 자랐어요. 사춘기 전에는 보통 한 해에 5~6cm씩 자라요.${w.gap < 10 ? ' 잰 간격이 짧아 오차가 클 수 있으니 한두 달 뒤에 한 번 더 재 보세요.' : ''}` : `키 등수가 계속 뒤로 가고 있어요(${w.ranks.join('등 → ')}등).`), bad = [...r.notes.filter(n => n.k === 'warn').map(n => n.t), ...W];
  const alarm = (bad.length ? `<div class="note warn galarm"><b>살펴볼 점</b><ul>${bad.map(t => `<li>${t}</li>`).join('')}</ul>${W.length ? `<p>한 해에 4cm보다 적게 자라거나 성장 곡선에서 계속 내려가면 병원 검사가 필요하다고 해요. ${KDCA}</p>` : ''}</div>` : '') + r.notes.filter(n => n.k !== 'warn').map(n => `<p class="note">${n.t}</p>`).join('');
  const less = o.rank - 1, more = 100 - o.rank, [big, small] = SIDE[k];
  const detail = `<div class="card"><h2>${NAME[k]}, 또래 100명과 비교</h2><p class="sub">개월 수가 같은 한국 ${kidWord(G)} 100명과 비교한 등수예요. <b>1등이 가장 ${KW[k][0]}, 100등이 가장 ${KW[k][1]}.</b></p>
    <div class="lookp">${choice('gLook', [['hill', '언덕'], ['line', '줄 세우기']], look, '등수 그림 모양')}</div>${look === 'line' ? `<div class="chart" id="gLine"></div><p class="sub dotnote">${people(k, it.m) ? `오른쪽으로 갈수록 키가 커요. 점선이 ${who(G)}의 키예요. 키 차이는 실제 비율 그대로예요. 아래 숫자는 등수와 키(cm)예요.` : `막대 하나가 아이 한 명이고, 오른쪽이 ${big} 쪽이에요. <b>주황색</b>이 ${josa(who(G), '이에요', '예요')}. 점선은 또래 중간(${n1(o.median)}${unit})이에요.`}</p>` : `<div class="chart" id="gHill"></div><p class="sub dotnote">많은 아이가 모인 곳일수록 언덕이 높아요. ${josa(who(G), '이', '가')} 서 있는 곳이 지금 자리예요.</p>`}
    ${look === 'hill' ? '' : `<div class="gm-bar" role="img" aria-label="${NAME[k]} ${say(k, o.pct)}. 100명 중 ${o.rank}등"><i style="left:${Math.min(98, Math.max(2, o.pct))}%"></i></div><div class="gm-scale"><span>${small} 쪽</span><span>또래 중간</span><span>${big} 쪽</span></div>`}
    <p class="sub gm-t">100명 중 ${less}명이 더 ${KW[k][0]}, ${more}명이 더 ${KW[k][1]}.${k === 'bmi' ? ' 체질량지수(BMI)는 몸무게(kg)를 키(m)로 두 번 나눈 값이에요.' : ''}</p></div>`;
  return `<div>${hero}${alarm}${talk(G, it)}</div><div>${detail}</div>`;
}
const KDCA = '<a href="https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6767" target="_blank" rel="noopener">질병관리청 안내</a>';

/* 오늘의 한마디: 이 기록에서 알 수 있는 것과 다음에 할 일. 누르면 그 화면으로 간다 */
function talk(G, it) {
  const T = C.track(G, 'height'), me = T.find(p => p.i === picked), L = [], newest = picked === G.items.length - 1, age = G.birth ? C.monthsBetween(G.birth, today()) : -1;
  if (me) {
    const { to } = span(T); // '앞으로'에서 보여 주는 나이까지만 예상한다
    const a = T.filter(p => p.m < me.m).at(-1);
    if (a) { const d = me.v - a.v; L.push([Math.abs(d) < .05 ? '지난번과 키가 같아요' : `지난번보다 ${n1(Math.abs(d))}cm ${d > 0 ? '자랐어요' : '작아요'}`, `${ageText(a.m)}부터 ${me.m - a.m}개월 동안이에요. 또래 중간은 ${n1(me.med - a.med)}cm 자라요. 등수는 ${a.rank}등에서 ${me.rank}등이 됐어요.`, 'change']) }
    if (newest && age - me.m >= 3 && age <= to) L.push([`오늘 재면 ${n1(C.sizeAt(G, 'height', age, T))}cm쯤일 거예요`, `잰 지 ${age - me.m}개월 됐어요. 3~6개월마다 비슷한 아침 시간에 재면 자라는 속도를 잘 알 수 있어요.`, 'form']);
    if (newest && (age >= 0 ? age : me.m) < 216) { const b = age >= 0 ? C.birthday(G.birth, today()) : { age: Math.floor(me.m / 12) + 1 }; if (b.age * 12 <= to) L.push([b.d ? `다음 생일에는 ${n1(C.sizeAt(G, 'height', b.age * 12, T))}cm쯤이에요` : `만 ${b.age}세가 되면 ${n1(C.sizeAt(G, 'height', b.age * 12, T))}cm쯤이에요`, `${b.d ? `${kday(b.d)}에 만 ${b.age}세가 돼요. ` : ''}지금 등수를 지킬 때의 키예요.`, 'next']) }
    S.kids.forEach((K, i) => { const v = K !== G ? C.sameAge(K, 'height', me.m) : null; if (v == null) return; const d = me.v - v; L.push([`${josa(kidName(K, i), '이', '가')} 이 나이였을 때는 ${n1(v)}cm쯤`, `${Math.abs(d) < .5 ? '둘이 거의 같아요' : `지금 ${josa(who(G), '이', '가')} ${n1(Math.abs(d))}cm 더 ${d > 0 ? '커요' : '작아요'}`}. 눌러서 두 아이의 곡선을 겹쳐 보세요.`, 'mate' + i]) });
  }
  if (newest && !G.birth) L.push(['생년월일을 넣어 두면 편해요', '다음부터는 잰 날만 고르면 나이를 저절로 계산해요.', 'kid']);
  if (newest && me && me.m < 216 && !(G.pa && G.ma)) L.push(['부모 키로도 예상해 보세요', '아빠·엄마 키를 넣으면 다 컸을 때의 키를 견줘 볼 수 있어요.', 'parents']);
  if (!L.length) return '';
  return `<div class="card"><h2>오늘의 한마디</h2><ul class="coach">${L.slice(0, 4).map(([t, d, g]) => `<li><button type="button" data-go="${g}" data-f="g-${g}">${ico({ change: 'curve', form: it.m < 24 ? 'baby' : 'measure', next: 'cake', kid: 'bday', parents: 'parents' }[g] || 'sibs')}<span><b>${t}</b><small>${d}</small></span>${ARROW}</button></li>`).join('')}</ul></div>`;
}
function talkTo(g) {
  if (g === 'form') return openGrow(); if (g === 'kid') return kidSheet(false); if (g === 'parents') return parents();
  if (g.startsWith('mate')) { mate = +g.slice(4); metric = 'height'; g = 'change' } goTo(g); scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------- 변화 ---------- */
const during = n => n % 12 ? n < 24 ? `${n}개월` : `${n / 12 | 0}년 ${n % 12}개월` : `${n / 12}년`, bare = m => ageText(m).replace('만 ', '');
/* 자란 만큼 쌓기: 처음 잰 키 위에, 잴 때마다 자란 키를 블록으로 올린다. 블록이 많으면 앞의 것을 하나로 합친다 */
function stack(G, T) {
  const L = [T.at(-1)]; for (const p of T.slice(0, -1).reverse()) if (p.v < L[0].v - .04) L.unshift(p); // 줄어든 것으로 잰 기록은 뺀다
  if (L.length < 2) return ''; if (L[0] !== T[0]) return '';
  const S1 = L.length > 5 ? [L[0], ...L.slice(-4)] : L, a = L[0], b = L.at(-1), up = b.v - a.v, peer = b.med - a.med, d = up - peer, y = b.m / 12, near = [1, 3, 5, 8, 11, 14, 17, 19].reduce((p, v) => Math.abs(v - y) <= Math.abs(p - y) ? v : p);
  const blocks = S1.slice(1).map((p, i) => { const v = p.v - S1[i].v; return `<li style="--v:${v.toFixed(1)}"><b>＋${n1(v)}cm</b><small>${bare(p.m)}</small><em>${n1(p.v)}</em></li>` }).reverse().join('');
  return `<div class="card grow1"><h2 class="hero"><small>${ageText(a.m)}부터 ${during(b.m - a.m)} 동안</small><b>${n1(up)}<i>cm</i></b> <span>자랐어요</span></h2>
  <div class="stackk"><img src="${b.m < 12 ? IMG.baby : WHO[`k${G.sex.toLowerCase()}${near}`]}" alt=""><ol>${blocks}<li class="base"><b>${n1(a.v)}cm</b><small>${ageText(a.m)}</small><em>${n1(a.v)}</em></li></ol></div>
  <p class="fd-n"><small>같은 기간 또래 중간은 ${n1(peer)}cm</small><b>${Math.abs(d) < .05 ? '또래와 똑같이 자랐어요' : `또래보다 ${n1(Math.abs(d))}cm ${d > 0 ? '더' : '덜'} 자랐어요`}</b></p><p class="sub fu-n">블록은 보기 쉽게 그린 크기예요. 옆 숫자가 실제 키(cm)예요.</p></div>`;
}
// 등수 계단: 처음과 마지막, 그 사이에서 고른 둘까지
function stairs(T) {
  const n = T.length, P = n < 5 ? T : [0, Math.round((n - 1) / 3), Math.round((n - 1) * 2 / 3), n - 1].map(i => T[i]), r = P.map(p => p.rank), lo = Math.max(...r), k = Math.max(20, lo - Math.min(...r)), step = T[0].rank - T.at(-1).rank, [big, small] = SIDE[metric];
  const t = Math.abs(step) < 3 ? '등수를 잘 지키고 있어요' : metric === 'height' ? step > 0 ? '등수도 앞으로 왔어요' : '등수는 뒤로 갔어요' : `등수가 ${step > 0 ? big : small} 쪽으로 갔어요`;
  return `<div class="card"><h2>${t}</h2><ol class="stairs">${P.map(p => `<li style="--s:${((lo - p.rank) / k).toFixed(3)}"><b>${p.rank}등</b><small>${bare(p.m)}</small></li>`).join('')}</ol><p class="sub">1등이 가장 ${big} 쪽이에요. 등수는 조금씩 오르내리는 게 보통이에요.</p></div>`;
}
function change(G) {
  const T = C.track(G, metric), others = S.kids.map((K, i) => [K, i]).filter(([K]) => K !== G && K.items.length), unit = UNIT[metric], a = T[0], b = T.at(-1), tall = metric === 'height';
  const bar = `<div class="gbar">${choice('gMet', KINDS.map(k => [k, NAME[k]]), metric, '볼 항목')}${others.length ? `<div class="chips"><span class="sub">겹쳐 보기</span>${others.map(([K, i]) => `<button type="button" data-mate="${i}" data-f="k-${i}" aria-pressed="${i === mate}">${kidName(K, i)}</button>`).join('')}</div>` : ''}</div>`;
  if (!T.length) return `${bar}<div><div class="card"><h2>${NAME[metric]} 변화</h2><p class="sub">${metric === 'bmi' ? 'BMI는 만 2세부터, 키와 몸무게가 둘 다 있을 때 보여요.' : '이 항목의 기록이 없어요.'}</p>${metric === 'bmi' ? '' : '<button type="button" class="btn2 full" id="gAdd2">기록 넣기</button>'}</div></div><div></div>`;
  const many = T.length > 1, d = b.v - a.v, moved = Math.abs(d) < .05 ? `${josa(NAME[metric], '이', '가')} 그대로고` : metric === 'bmi' ? `BMI가 ${n1(Math.abs(d))} ${d > 0 ? '오르고' : '내리고'}` : `${n1(Math.abs(d))}${unit} ${tall ? d > 0 ? '자라고' : '작아지고' : d > 0 ? '늘고' : '줄고'}`;
  const title = many ? `${during(b.m - a.m)} 동안 ${moved} ${a.rank === b.rank ? `${b.rank}등을 지켰어요` : `${a.rank}등에서 ${b.rank}등이 됐어요`}` : `${ageText(a.m)}에 ${n1(a.v)}${unit}, ${a.rank}등이에요`;
  // 표: 키와 몸무게는 세 달이 안 된 기록을 앞 기록과 묶는다(잰 오차가 자란 양보다 클 수 있다)
  const L = metric === 'bmi' ? T.slice(1).map((p, i) => ({ to: p, v: p.v - T[i].v, avg: p.med - T[i].med, gap: 0 })) : C.gains(G, metric), base = metric === 'bmi' ? T[0] : L[0]?.from || a;
  const tr = g => `<tr><th scope="row">${bare(g.to.m)}</th><td>${n1(g.to.v)}</td><td><b>${signed(g.v, '')}</b>${tall && g.gap >= 6 && g.gap !== 12 ? `<small>1년에 ${n1(g.year)}꼴</small>` : ''}</td><td>${signed(g.avg, '')}</td></tr>`, R = L.map(tr).reverse(), un = unit && `<wbr>(${unit})`;
  const table = many ? `<table class="gtab gch"><thead><tr><th scope="col">나이</th><th scope="col">${NAME[metric]}${un}</th><th scope="col">${tall ? '자란 키' : '바뀐 양'}</th><th scope="col">또래 중간</th></tr></thead><tbody>${R.slice(0, 4).join('')}</tbody><tbody id="gMore"${R.length > 4 ? ' hidden' : ''}>${R.slice(4).join('')}<tr><th scope="row">${bare(base.m)}</th><td>${n1(base.v)}</td><td>처음</td><td></td></tr></tbody></table>${R.length > 4 ? '<button type="button" class="btn2 full" id="gMoreB">앞 기록도 보기</button>' : ''}<p class="sub fu-n">${metric === 'bmi' ? '' : '세 달이 안 된 기록은 앞 기록과 묶어서 계산해요. '}${tall ? '키는 재는 때와 자세에 따라 1cm쯤 달라질 수 있어요.' : ''}</p>` : `<p class="sub">기록이 두 번 이상이면 얼마나 바뀌었는지 보여 드려요.</p><button type="button" class="btn2 full" id="gAdd2">기록 넣기</button>`;
  const one = `<div class="card"><h2 class="one-t">${title}</h2><div class="lookp">${choice('gRange', [['near', '기록 가까이'], ['all', '만 18세까지']], range, '성장 곡선에서 볼 나이')}</div><div class="chart" id="gChart"></div>${table}</div>`;
  const left = `${tall && many ? stack(G, T) : ''}${many ? stairs(T) : ''}`;
  return `${bar}<div>${left || one}</div><div>${left ? one : ''}</div>`;
}

/* ---------- 앞으로 ---------- */
// 보여 줄 나이의 처음과 끝. 두 돌 전에는 등수가 자주 바뀌어서 만 6세까지만 본다
const span = T => { const last = T.at(-1); return { from: T[0].m, now: last.m, to: last.m < 24 ? 72 : 227, baby: last.m < 24 } };
function next(G) {
  const T = C.track(G, 'height'); if (!T.length) return `<div><div class="card"><h2>앞으로 얼마나 클까요?</h2><p class="sub">키를 넣으면 앞으로의 예상 키를 보여 드려요.</p><button type="button" class="btn" id="gAdd2">키 넣기</button></div></div><div></div>`;
  const { from, now, to, baby } = span(T), last = T.at(-1), { own, mid } = C.adult(G, last, last), grown = now >= 216; at = C.clamp(at ?? now, from, to);
  const move = `<div class="card"><details class="fold solo" id="gMove"><summary>${ico('curve')}<span><b>나이를 옮겨 가며 보기</b><small>또래와 나란히 자라는 모습</small></span>${GO}</summary><div class="gh-s" id="gStage"></div><div class="time"><button type="button" class="tl-play" id="gPlay" aria-label="자라는 모습 이어서 보기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></button><div class="tl-m"><p id="gAt" role="status"></p><input type="range" id="gAge" min="${from}" max="${to}" step="1" value="${at}" aria-label="볼 나이"><div class="tl-e"><span>${ageText(from)}</span><span>${ageText(to)}</span></div></div></div></details></div>`;
  const nums = `<div class="card"><h2>다 크면 얼마나 될까요?${ico('adult')}</h2>${grown ? '<p class="sub">거의 다 자란 나이예요.</p>' : ''}<div class="fu">${own != null && !grown ? `<div><span>지금 등수를 지키면</span><b>${n1(own)}cm</b><small>만 18세 11개월 때</small></div>` : ''}${mid ? `<div><span>부모 키로 보면</span><b>${n1(mid)}cm</b><small>보통 ${Math.round(mid - 8.5)}~${Math.round(mid + 8.5)}cm</small></div>` : ''}</div>${baby ? '<p class="note">두 돌 전에는 등수가 자주 바뀌어서, 지금 등수로는 만 6세까지만 보여 드려요.</p>' : ''}<button type="button" class="btn2 full" id="fuBtn">${mid ? '부모 키 고치기' : '부모 키를 넣어 비교하기'}</button><p class="sub fu-n">사춘기가 빠르거나 늦으면 많이 달라질 수 있어요. 참고만 해 주세요.</p></div>`;
  const today0 = G.birth ? C.clamp(C.monthsBetween(G.birth, today()), now, 227) : now, k0 = Math.floor(today0 / 12) + 1, ages = []; // 이미 지난 생일은 빼고
  for (let a = k0; a * 12 <= to && a <= 18; a++) ages.push(a);
  const line = a => { const m = a * 12, v = C.sizeAt(G, 'height', m, T), q = C.lmsAt('height', G.sex, m)[1]; return `<tr><th scope="row">만 ${a}세${G.birth ? `<small>${C.dayAt(G.birth, m).slice(0, 7).replace('-', '.')}</small>` : ''}</th><td><b>${n1(v)}</b></td><td>${n1(q)}</td></tr>` };
  const b = ages.length ? G.birth ? C.birthday(G.birth, today()) : { age: ages[0] } : null, keep = `지금 등수(${last.rank}등)를 지킬 때예요.`;
  const ahead = ages.length ? `<section class="card ahead"><h2>${josa(who(G), '은', '는')} 이렇게 클 거예요</h2><p class="sub">${keep}</p><div class="chart" id="gRow"></div>${b && b.age * 12 <= to ? `<div class="nextb">${ico('cake')}<span><b>${G.birth ? '다음 생일에는' : `만 ${b.age}세에는`} ${n1(C.sizeAt(G, 'height', b.age * 12, T))}cm쯤</b><small>${b.d ? `${kday(b.d)}에 만 ${b.age}세가 돼요` : keep}</small></span></div>` : ''}
    <details class="fold" id="gTab"><summary><span><b>생일마다 모두 보기</b><small>${ages.length > 1 ? `만 ${ages[0]}세부터 ${ages.at(-1)}세까지` : `만 ${ages[0]}세`}, 또래와 비교</small></span>${GO}</summary><table class="gtab"><thead><tr><th scope="col">나이</th><th scope="col">예상 키(cm)</th><th scope="col">또래 중간</th></tr></thead><tbody>${ages.map(line).join('')}</tbody></table></details></section>` : `<section class="card"><h2>${grown ? '거의 다 자랐어요' : '새로 재면 앞으로를 볼 수 있어요'}</h2><p class="sub">${grown ? '만 18세가 지나면 키가 거의 그대로예요.' : `마지막 기록이 ${ageText(now)} 때예요. 키를 새로 넣어 주세요.`}</p></section>`;
  const frame = `<section class="card"><h2>문틀에 표시한 키${ico('ruler')}</h2><p class="sub">진한 줄은 잰 키${ages.length ? ', 점선은 앞으로의 예상' : ''}이에요.</p><div class="chart" id="gDoor"></div></section>`;
  return `<div>${ahead}${nums}</div><div>${frame}${move}</div>`;
}
// 나란히 선 아이와 문틀. 아이 그림은 나이에 맞는 것으로 바뀐다
function drawAhead(G) {
  const T = C.track(G, 'height'); if (!T.length) return; const { now, to } = span(T), last = T.at(-1), day0 = G.birth ? C.clamp(C.monthsBetween(G.birth, today()), now, 227) : now, call = day0 - now < 3 ? '지금' : ageText(now), v = a => C.sizeAt(G, 'height', a * 12, T);
  const L = picks(day0, to).map(a => ({ cm: v(a), m: a * 12, sex: G.sex, name: `만 ${a}세`, soft: true })), me = { cm: last.v, m: now, sex: G.sex, name: call }, more = []; for (let a = Math.floor(day0 / 12) + 1; a * 12 <= to && a <= 18; a++) more.push({ cm: v(a), name: `만 ${a}세`, soft: true });
  if ($('#gRow')) row($('#gRow'), [me, ...L.map(p => ({ ...p, soft: false }))]);
  if ($('#gDoor')) door($('#gDoor'), { me, was: T.slice(0, -1).reverse().map(p => ({ cm: p.v, name: ageText(p.m) })), will: [...L.slice().reverse(), ...more] });
}
function drawNext(G) {
  const T = C.track(G, 'height'); if (!T.length) return; const { now, to } = span(T), v = C.sizeAt(G, 'height', at, T), q = m => C.lmsAt('height', G.sex, m)[1], last = T.at(-1).v;
  const people = [{ cm: v, m: at, sex: G.sex, name: short(G), top: Math.max(last, C.sizeAt(G, 'height', to, T)) }, { cm: q(at), m: at, sex: G.sex, name: '또래', soft: true, top: q(to) }]; if (G.ma) people.push({ cm: G.ma, m: 420, sex: 'F', name: '엄마', who: 'mom' }); if (G.pa) people.push({ cm: G.pa, m: 420, sex: 'M', name: '아빠', who: 'dad' });
  scene($('#gStage'), people, { h: 260, still: true });
  const known = T.some(p => p.m === at); $('#gAt').innerHTML = `<b>${ageText(at)}</b> ${n1(v)}cm <span>${known ? at === now ? '마지막 기록' : '기록' : at < now ? '기록 사이 어림값' : '예상'}</span>`; const e = $('#gAge'); e.value = at; e.setAttribute('aria-valuetext', `${ageText(at)} ${n1(v)}cm`);
}
function play(G) {
  if (playing) return stop(); const { from, to } = span(C.track(G, 'height')), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, step = calm ? 12 : Math.max(1, Math.round((to - from) / 64)); at = from; drawNext(G);
  const go = () => { if (!$('#gStage')) return stop(); at = Math.min(to, at + step); drawNext(G); playing = at < to ? setTimeout(go, calm ? 900 : 80) : 0 }; playing = setTimeout(go, 500);
}

/* ---------- 기록 ---------- */
function list(G) {
  const N = G.items.length, rows = G.items.map((x, n) => {
    const r = rankAll(G, x), line = (k, f, u) => { if (!x[f]) return ''; const p = G.items.slice(0, n).findLast(q => q[f]); return `<span>${NAME[k]} <b>${n1(x[f])}${u}</b> ${r[k].rank}등${p ? ` <i>${signed(x[f] - p[f], u)}</i>` : ''}</span>` };
    return `<div class="rec"><button type="button" class="gl" data-see="${n}" data-f="s-${n}"><span><b>${ageText(x.m)}</b>${x.d ? ` <small>${dot(x.d)}</small>` : ''}</span>${line('height', 'cm', 'cm')}${line('weight', 'kg', 'kg')}${ARROW}</button><button type="button" class="pen" data-fix="${n}" data-f="x-${n}" aria-label="${ageText(x.m)} 기록 고치기">${PEN}</button></div>`;
  }).reverse().join('');
  const a = G.items[0], b = G.items[N - 1], g = [a.cm && b.cm && `키 <b>${signed(b.cm - a.cm, 'cm')}</b>`, a.kg && b.kg && `몸무게 <b>${signed(b.kg - a.kg, 'kg')}</b>`].filter(Boolean).join(', ');
  const sum = N > 1 && g ? `<div class="card"><h2>지금까지 이만큼 자랐어요${ico('family')}</h2><p class="gsum">${ageText(a.m)}부터 ${ageText(b.m)}까지 ${g}</p></div>` : '';
  return `<div><div class="card"><h2>기록 ${N}개${ico('folder')}</h2><p class="sub">누르면 그때의 등수를 자세히 볼 수 있어요.${N > 1 ? ' 색이 있는 숫자는 바로 앞 기록보다 늘어난 양이에요.' : ''}</p><button type="button" class="btn2 full" id="gCard" style="margin-top:10px">${bi('export')}한 장으로 저장하기</button>${rows}</div></div><div>${sum}<div class="card"><h2>키를 정확히 재려면${ico('measure')}</h2>${TIPS}</div></div>`;
}
const TIPS = '<ul class="gwhat"><li>3~6개월마다, 되도록 비슷한 아침 시간에 재요. 키는 저녁이 되면 조금 줄어요.</li><li>신발과 양말을 벗고 머리 장식을 풀어요.</li><li>뒤꿈치·엉덩이·등을 벽에 붙이고 정면을 봐요. 두 번 재서 비슷하면 가운데 값을 써요.</li><li>두 돌 전에는 눕혀서 재요.</li></ul>';

/* ---------- 누르기 ---------- */
function bind(G, el) {
  const on = (s, f) => $(s)?.addEventListener('click', f), each = (k, f) => el.querySelectorAll(`[data-${k}]`).forEach(b => b.addEventListener('click', () => f(b.dataset[k])));
  each('kid', v => { seeKid(+v); renderGrow() }); on('#kidAll', () => { both = true; dispatchEvent(new Event('title')); renderGrow(); scrollTo({ top: 0, behavior: 'smooth' }) }); on('#kidNew', () => kidSheet(true)); if (both) return bindSibs(el, { redraw: renderGrow, add: i => { seeKid(i); renderGrow(); openGrow() } }); on('#kidEdit', () => kidSheet(false));
  $('#gMenu')?.addEventListener('click', e => { const b = e.target.closest('button'); if (b) goTo(b.dataset.v) });
  for (const s of ['#gAdd1', '#gAdd2']) on(s, () => openGrow()); on('#gPrev', () => { picked--; renderGrow() }); on('#gNext', () => { picked++; renderGrow() }); on('#fuBtn', parents); on('#gCard', kidCard); on('#grNow', () => openGrow()); on('#grLater', () => { G.later = addDays(today(), 30); save(); renderGrow(); toast('한 달 뒤에 다시 알려 드릴게요') });
  each('tile', v => { metric = v; renderGrow() }); each('go', talkTo); each('mate', v => { mate = mate === +v ? null : +v; renderGrow() }); each('see', v => { picked = +v; goTo('now'); scrollTo({ top: 0, behavior: 'smooth' }) }); each('fix', v => openGrow(+v));
  if ($('#gLook')) onChoice('gLook', v => { look = v; renderGrow() }); if ($('#gMet')) onChoice('gMet', v => { metric = v; renderGrow(); $(`#gMet [data-v=${v}]`)?.focus({ preventScroll: true }) }); if ($('#gRange')) onChoice('gRange', v => { range = v; growChart() });
  on('#gMoreB', e => { $('#gMore').hidden = false; e.currentTarget.remove(); $('#gMore').tabIndex = -1; $('#gMore').focus({ preventScroll: true }) }); on('#gPlay', () => play(G)); $('#gMove')?.addEventListener('toggle', () => $('#gStage') && drawNext(G)); $('#gAge')?.addEventListener('input', e => { stop(); at = +e.target.value; drawNext(G) });
}
const seeKid = i => { S.kid = i; S.grow = S.kids[i]; picked = mate = at = null; both = false; save() };
// 그림만 다시 그린다. 화면 크기나 설정이 바뀌면 app.js 가 부른다
export function growChart() {
  if (both) return sibDraw();
  const G = S.grow, it = G.items[picked]; if (!it) return; const name = who(G), K = S.kids[mate], m = K && { G: K, name: kidName(K, mate) }, o = { G, kind: metric, on: picked, name, mate: m };
  if ($('#gScene')) { const h = C.lmsAt('height', G.sex, it.m)[1]; scene($('#gScene'), [{ cm: it.cm, m: it.m, sex: G.sex, name: who(G), alt: '우리 아이' }, { cm: h, m: it.m, sex: G.sex, name: '또래 중간', soft: true }], { h: 236 }) }
  if ($('#gLine')) { const r = rankAll(G, it), k = r[metric] ? metric : KINDS.find(q => r[q]); lineup($('#gLine'), { G, kind: k, p: C.track(G, k).find(p => p.i === picked), name: short(G) }) }
  if ($('#gHill')) { const r = rankAll(G, it), k = r[metric] ? metric : KINDS.find(q => r[q]), W = { height: ['더 커요', '더 작아요'], weight: ['더 무거워요', '더 가벼워요'], bmi: ['더 높아요', '더 낮아요'] }[k]; hill($('#gHill'), { G, kind: k, p: { ...C.track(G, k).find(p => p.i === picked), cm: it.cm }, name: short(G), word: W, side: SIDE[k] }) }
  if ($('#gChart')) curve($('#gChart'), { ...o, range }); if ($('#gStage')) { drawNext(G); drawAhead(G) }
}

/* ---------- 아이 고르기와 정보 ---------- */
const kidBar = () => `<div class="kids"><div class="chips">${S.kids.map((k, i) => `<button type="button" data-kid="${i}" data-f="c-${i}" aria-pressed="${!both && i === S.kid}">${kidName(k, i)}</button>`).join('')}${sibs().length > 1 ? `<button type="button" id="kidAll" aria-pressed="${both}">함께</button>` : ''}${S.kids.length < 6 ? '<button type="button" class="ghost" id="kidNew">+ 아이 추가</button>' : ''}</div>${both ? '' : `<button type="button" class="pen" id="kidEdit" aria-label="아이 정보 고치기">${PEN}</button>`}</div>`;
function kidSheet(isNew) {
  const k = isNew ? newKid() : S.grow; let sex = k.sex, sure = 0;
  sheet(isNew ? '아이 추가' : '아이 정보', `<form id="fk" novalidate><div class="grid"><label class="f wide"><span>이름이나 별명 (8자까지)</span><div class="in"><input id="kName" maxlength="8" autocomplete="off" value="${k.name}" placeholder="예: 첫째"></div></label><div class="wide"><span class="lab">성별</span>${choice('kSex', [['M', '남아'], ['F', '여아']], k.sex, '성별')}</div>${dateField('kBirth', '생년월일 (넣으면 나이를 저절로 계산해요)', k.birth, { minY: Y0 - 19, maxY: Y0, x: 'wide' })}</div><p class="err" id="kErr" role="alert"></p><button class="btn">${isNew ? '추가하기' : '저장하기'}</button>${!isNew && S.kids.length > 1 ? '<button type="button" class="btn2 danger full" id="kDel">이 아이 기록 지우기</button>' : ''}</form>`);
  bindDate('kBirth'); onChoice('kSex', v => { sex = v });
  $('#fk').addEventListener('submit', e => {
    e.preventDefault(); const raw = $('#kBirth').value.trim(), b = dateVal('kBirth'), no = t => { mark('kBirth', true); $('#kErr').textContent = t };
    if (raw && (!b || b > today())) return no('생년월일을 2019.03.20 처럼 오늘 이전 날짜로 넣어 주세요.');
    const bad = C.rebirth(k.items, b); if (bad) return no(`${dot(bad)}에 잰 기록과 맞지 않아요. 생년월일을 다시 확인해 주세요.`);
    Object.assign(k, { name: $('#kName').value.replace(/[<>&"'`]/g, '').trim().slice(0, 8), sex, birth: b || '', by: b ? 'date' : k.by });
    if (isNew) { S.kids.push(k); S.kid = S.kids.length - 1; S.grow = k; resetGrow() }
    save(); closeSheet(); renderGrow(); toast(isNew ? '아이를 추가했어요' : '저장했어요');
  });
  $('#kDel')?.addEventListener('click', e => { if (!sure) { sure = 1; e.target.textContent = '한 번 더 누르면 지워요'; return } S.kids.splice(S.kid, 1); S.kid = 0; S.grow = S.kids[0]; resetGrow(); save(); closeSheet(); renderGrow(); toast('기록을 지웠어요') });
}
function parents() {
  const G = S.grow, like = S.kids.find(k => k.pa && k.ma) || {}; // 형제자매에 넣어 둔 부모 키가 있으면 채워 둔다
  sheet('부모 키', `<form id="fp2" novalidate><div class="exr">${ico('parents', 'huge')}<p class="sub">엄마와 아빠의 키로 아이가 다 컸을 때의 키를 어림해요.</p></div><div class="grid">${field('pPa', '아빠 키', 'cm', G.pa ?? like.pa)}${field('pMa', '엄마 키', 'cm', G.ma ?? like.ma)}</div><p class="err" id="p2Err" role="alert"></p><button class="btn">예상 키 보기</button>${G.pa || G.ma ? '<button type="button" class="btn2 danger full" id="pDel">부모 키 지우기</button>' : ''}</form>`);
  const done = (a, b, t) => { G.pa = a; G.ma = b; save(); closeSheet(); if (part !== 'next') goTo('next'); else renderGrow(); if (t) toast(t) };
  $('#fp2').addEventListener('submit', e => {
    e.preventDefault(); const a = num(val('pPa'), 120, 230), b = num(val('pMa'), 120, 230); mark('pPa', a == null); mark('pMa', b == null);
    if (a == null || b == null) { $('#p2Err').textContent = '키는 120~230cm 사이로 넣어 주세요.'; return } done(a, b);
  });
  $('#pDel')?.addEventListener('click', () => done(null, null, '부모 키를 지웠어요'));
}

/* ---------- 키·몸무게 넣기와 고치기 ---------- */
// 함께 보던 중에 ＋를 누르면 누구 것인지 먼저 묻는다
function askKid() {
  sheet('누구를 쟀나요?', `<div class="ways">${S.kids.map((k, i) => { const l = k.items.at(-1); return `<button type="button" class="way1" data-i="${i}">${ico(l && l.m < 24 ? 'baby' : 'measure')}<span><b>${kidName(k, i)}</b><small>${l ? `지난번 ${l.cm ? n1(l.cm) + 'cm' : n1(l.kg) + 'kg'}` : '아직 기록이 없어요'}</small></span>${GO}</button>` }).join('')}</div>`);
  document.querySelectorAll('.ways [data-i]').forEach(b => { b.onclick = () => { seeKid(+b.dataset.i); renderGrow(); openGrow() } });
}
// fix: 고칠 기록의 순서. 없으면 새 기록. typed: 나이 넣는 방식을 바꾸기 전에 써 둔 값
export function openGrow(fix = null, typed = {}) {
  if (both) return askKid();
  const G = S.grow, old = fix == null ? null : G.items[fix], dated = !!G.birth || G.by === 'date'; let sure = '', del = 0;
  // 1.12 전에 넣은 기록에는 잰 날이 없다. 그 나이가 되는 날을 넣어 두고, 고치지 않으면 저장하지 않는다
  const guess = old && !old.d && G.birth ? C.dayAt(G.birth, old.m) : '', day = old ? old.d || guess : today(), byDay = dated && (!old || G.birth);
  const age = G.birth || old ? '' : `<div class="wide"><span class="lab">성별</span>${choice('gSex', [['M', '남아'], ['F', '여아']], G.sex, '성별')}</div><div class="wide">${choice('gBy', [['date', '생년월일로'], ['months', '개월 수로']], G.by, '나이 입력 방법')}</div>${dated ? dateField('gBirth', '아이 생년월일', '', { minY: Y0 - 19, maxY: Y0, x: 'wide' }) : ''}`;
  sheet(old ? `${ageText(old.m)} 기록 고치기` : G.name ? `${G.name} 키와 몸무게 넣기` : '키와 몸무게 넣기', `<form id="fg" novalidate>${G.birth ? `<p class="gk"><span>${kidWord(G)}, ${dot(G.birth)}생</span><button type="button" class="lnk" id="gKid">아이 정보 고치기</button></p>` : ''}<div class="grid">${age}
  ${byDay ? '' : field('gM', '만 나이를 개월로', '개월', old?.m, 'wide') + '<p class="sub wide">만 7세 3개월이면 7 × 12 + 3 = 87개월이에요.</p>'}${RULER}${field('gCm', '키', 'cm', old?.cm)}${field('gKg', '몸무게', 'kg', old?.kg)}<p class="note glive wide" id="gLive" aria-live="polite"></p>
  ${byDay ? dateField('gDay', '키·몸무게를 잰 날', day, { minY: Y0 - 19, maxY: Y0, x: 'wide' }) + (guess ? '<p class="sub wide">날짜 없이 넣은 기록이라 어림한 날이에요. 다르면 고쳐 주세요.</p>' : '') : ''}</div>
  ${old ? '<button type="button" class="btn2 danger full" id="gRm">이 기록 지우기</button>' : `<details class="gtip"><summary>키를 정확히 재려면</summary>${TIPS}</details>`}<div class="stick"><p class="err" id="gErr" role="alert"></p><button class="btn" id="gOk">${old ? '저장하기' : '기록 넣기'}</button></div></form>`);
  const form = $('#fg'), read = () => {
    const by = $('#gDay') ? 'date' : 'months', b = G.birth || ($('#gBirth') ? dateVal('gBirth') : ''), d = by === 'date' ? dateVal('gDay') : '', m = by === 'date' ? DATE.test(b) && DATE.test(d) && d >= b && d <= today() ? C.monthsBetween(b, d) : null : num(val('gM'), 0, 227);
    return { by, b, d, m: m == null ? null : Math.floor(m), ct: val('gCm'), kt: val('gKg'), cm: num(val('gCm'), 30, 220), kg: num(val('gKg'), 1, 200) };
  };
  // 줄자: 아직 안 맞췄으면 지난번 키(없으면 또래 중간)를 흐리게 가리킨다
  const rul = ruler($('#gRul'), v => { $('#gCm').value = v; mark('gCm', false); $('#gCm').dispatchEvent(new Event('input', { bubbles: true })) });
  const tape = v => {
    const ok = v.m != null && v.m <= 227, p = G.items.filter(x => x !== old && x.cm && (!ok || x.m <= v.m)).at(-1), med = ok ? C.lmsAt('height', G.sex, v.m)[1] : null, on = v.cm != null, d = on ? p ? v.cm - p.cm : med ? v.cm - med : null : null, date = p?.d ? p.d.slice(0, 4) === today().slice(0, 4) ? kday(p.d).slice(6) : kday(p.d) : p ? ageText(p.m) : '';
    rul.show({ v: v.cm ?? Math.round((p?.cm ?? med ?? 110) * 10) / 10, on, last: p?.cm, m: ok ? v.m : null, sex: G.sex, small: p ? `지난번(${date}) ${n1(p.cm)}cm` : med ? `또래 중간 ${n1(med)}cm` : '키', big: d == null ? on ? `${n1(v.cm)}cm로 맞췄어요` : '막대를 아이 머리에 맞춰 주세요' : p ? Math.abs(d) < .05 ? '지난번과 키가 같아요' : d > 0 ? `${n1(d)}cm 자랐어요` : `${n1(-d)}cm 작아요. 한 번 더 재 보세요` : Math.abs(d) < .05 ? '또래 중간과 똑같아요' : `또래 중간보다 ${n1(Math.abs(d))}cm ${d > 0 ? '커요' : '작아요'}` });
  };
  const live = () => { const v = read(); tape(v); const ok = v.m != null && v.m <= 227, r = ok ? C.growth({ sex: G.sex, months: v.m, cm: v.cm, kg: v.kg }) : {}, L = [r.height && `키 <b>${r.height.rank}등</b>`, r.weight && `몸무게 <b>${r.weight.rank}등</b>`].filter(Boolean); $('#gLive').innerHTML = ok ? `${ageText(v.m)} ${L.length ? `100명 중 ${L.join(', ')}` : '아이의 키나 몸무게를 쓰면 등수가 바로 보여요.'}` : v.by === 'date' && !v.b ? '생년월일을 넣으면 나이를 계산해 드려요.' : '나이를 넣으면 등수가 바로 보여요.' };
  for (const id of ['gBirth', 'gDay']) if ($('#' + id)) bindDate(id);
  for (const e of ['input', 'change']) form.addEventListener(e, () => { sure = ''; $('#gOk').textContent = old ? '저장하기' : '기록 넣기'; live() }); live();
  if ($('#gSex')) onChoice('gSex', v => { G.sex = v; save(); renderGrow(); live() }); if ($('#gBy')) onChoice('gBy', v => { const now = { ...typed }; for (const id of ['gBirth', 'gM', 'gDay', 'gCm', 'gKg']) if ($('#' + id)) now[id] = val(id); G.by = v; save(); openGrow(null, now); for (const id in now) { const el = $('#' + id); if (el) { el.value = now[id]; for (const t of ['input', 'change']) el.dispatchEvent(new Event(t, { bubbles: true })) } } }); $('#gKid')?.addEventListener('click', () => kidSheet(false));
  $('#gRm')?.addEventListener('click', e => { if (!del) { del = 1; e.target.textContent = '한 번 더 누르면 지워요'; return } G.items.splice(fix, 1); picked = null; save(); closeSheet(); renderGrow(); toast('기록을 지웠어요') });
  form.addEventListener('submit', e => { e.preventDefault(); const t = put(G, read(), { old, guess, sure }); if (t) { sure = t; $('#gOk').textContent = '이대로 저장' } });
}

// 넣은 값을 검사해서 저장한다. 이상하지만 있을 수 있는 값이면 저장하지 않고 이유를 돌려준다(한 번 더 누르면 저장)
function put(G, v, { old, guess, sure }) {
  const bad = (id, t) => { mark(id, true); $('#gErr').textContent = t; $('#' + id).focus() }, kid = kidWord(G); for (const x of document.querySelectorAll('#fg .bad')) x.classList.remove('bad'); $('#gErr').textContent = '';
  if (v.by === 'date') {
    if (!DATE.test(v.b)) return bad('gBirth', '생년월일을 년·월·일로 골라 주시거나 2019.03.20 처럼 써 주세요.');
    if (!DATE.test(v.d) || v.d > today()) return bad('gDay', '잰 날은 오늘이나 그 전 날짜로 넣어 주세요.');
    if (v.d < v.b) return bad('gDay', '잰 날은 생년월일보다 뒤여야 해요.');
    if (v.m > 227) return bad('gDay', '만 18세 11개월까지 비교할 수 있어요.');
  } else if (v.m == null) return bad('gM', '개월 수는 0~227 사이로 넣어 주세요. 227개월은 만 18세 11개월이에요.');
  if (v.ct === '' && v.kt === '') return bad('gCm', '키나 몸무게 중 하나는 넣어 주세요.');
  if (v.ct !== '' && v.cm == null) return bad('gCm', '키는 30~220cm 사이로 넣어 주세요.');
  if (v.kt !== '' && v.kg == null) return bad('gKg', '몸무게는 1~200kg 사이로 넣어 주세요.');
  // 표준점수 6을 넘으면 단위나 자릿수를 잘못 넣은 것으로 본다
  const z = C.growth({ sex: G.sex, months: v.m, cm: v.cm, kg: v.kg });
  if (z.height && Math.abs(z.height.z) > 6) return bad('gCm', `${ageText(v.m)} ${kid} 키로는 너무 ${z.height.z > 0 ? '커요' : '작아요'}. 숫자를 다시 확인해 주세요.`);
  if (z.weight && Math.abs(z.weight.z) > 6) return bad('gKg', `${ageText(v.m)} ${kid} 몸무게로는 너무 ${z.weight.z > 0 ? '많아요' : '적어요'}. 숫자를 다시 확인해 주세요.`);
  const rest = G.items.filter(x => x !== old), a = rest.filter(x => x.cm && x.m < v.m).at(-1), b = rest.find(x => x.cm && x.m > v.m), odd = v.cm && a && v.cm < a.cm - 1 ? a : v.cm && b && v.cm > b.cm + 1 ? b : null;
  if (odd && !sure) { const t = `${ageText(odd.m)}에 잰 ${n1(odd.cm)}cm보다 ${odd === a ? '작아요' : '커요'}. 맞으면 한 번 더 눌러 주세요.`; bad('gCm', t); return t }
  // 같은 달 기록은 하나로 합친다. 키만 새로 넣었으면 전에 넣은 몸무게는 그대로 둔다. 전에 넣은 값이 없어지면 먼저 알린다
  const same = rest.find(x => x.m === v.m), gone = [v.cm && same?.cm && v.cm !== same.cm && `키 ${n1(same.cm)}cm`, v.kg && same?.kg && v.kg !== same.kg && `몸무게 ${n1(same.kg)}kg`].filter(Boolean);
  if (gone.length) { const t = `${same.d ? dot(same.d) : ageText(same.m)}에 넣은 ${gone.join(', ')}이 있어요. 한 달에 하나만 남아서, 한 번 더 누르면 지금 값으로 바꿔요.`; if (sure !== t) { bad(gone[0][0] === '키' ? 'gCm' : 'gKg', t); return t } }
  if (v.by === 'date') G.birth = v.b;
  const rec = { m: v.m, cm: v.cm ?? same?.cm ?? null, kg: v.kg ?? same?.kg ?? null }; 
  // 날짜는 키를 잰 날이다. 몸무게만 더 넣었으면 바꾸지 않는다
  const d = v.cm == null && same?.cm ? same.d : v.d !== guess && v.d; if (d) rec.d = d; G.items = rest.filter(x => x !== same).concat(rec).sort((p, q) => p.m - q.m); picked = G.items.indexOf(rec);
  closeSheet(); save(); if (!old) { part = 'now'; at = null; scrollTo({ top: 0, behavior: 'smooth' }) } renderGrow(); toast(same ? `${ageText(v.m)} 기록이 있어서 새 값으로 고쳤어요` : old ? '기록을 고쳤어요' : '기록을 추가했어요');
}
