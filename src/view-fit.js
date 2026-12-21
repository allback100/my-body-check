// '체력' 화면: 운동 기록 입력, 100명 중 순위, 일반/운동선수 비교
import * as C from './calc.js';
import { ill } from './img.js';
import { detail } from './fit-detail.js';
import { $, n1, SEX, S, save, toast, josa, ageBand, num, field, select, choice, onChoice, val, mark, crowd, cleanFit } from './state.js';

let fresh = null, kind = 'lift', lastEx = 'bench', lastType = 'treadmill', refresh = () => {};
export const initFit = f => { refresh = f };

function rankFit(i, group) {
  const m = S.me, b = { sex: m.sex, age: m.age, bw: m.kg, group };
  if (i.k === 'lift') return C.liftRank({ ...b, ex: i.ex, kg: i.kg, reps: i.reps, sets: i.sets, spare: C.SPARE.find(s => s[0] === i.spare)[2] });
  if (i.k === 'pushup') return C.pushupRank({ ...b, reps: i.reps });
  return C.cardioRank({ ...b, type: i.type, km: i.km, min: i.min, incline: i.inc, watts: i.watts, effort: C.EFFORT.find(s => s[0] === i.effort)[2] });
}
function describe(i, r) {
  if (i.k === 'lift') return [C.LIFTS[i.ex].name, `${n1(i.kg)}kg ${i.reps}회 ${i.sets}세트. 1회 최대 약 ${Math.round(r.rm)}kg, 비교 집단 중간 ${Math.round(r.avg)}kg`];
  if (i.k === 'pushup') return [S.me.sex === 'F' ? '무릎 대고 팔굽혀펴기' : '팔굽혀펴기', `쉬지 않고 ${i.reps}회, 일반인 중간 ${Math.round(r.avg)}회`];
  const p = [];
  if (i.km) p.push(`${n1(i.km, 2)}km`);
  p.push(`${n1(i.min)}분`);
  if (i.inc) p.push(`경사 ${n1(i.inc)}%`);
  if (i.watts) p.push(`${i.watts}W`); else p.push(`시속 ${n1(r.kmh)}km`);
  return [C.CARDIO[i.type], `${p.join(', ')}. 심폐 점수 ${n1(r.vo2)}, 비교 집단 중간 ${n1(r.avg)}`];
}

function askProfile(el) {
  const m = S.me, young = m.age != null && m.age < 14;
  el.innerHTML = `<form class="card" id="fp" novalidate><div class="illrow"><div><h2>누구와 비교할까요?</h2><p class="sub">${young ? '체력 순위는 만 14세부터 볼 수 있어요.' : '같은 성별과 나이대 사람들과 비교하려면 세 가지가 필요해요.'}</p></div>${ill('gear', 'wide')}</div><div class="grid" style="margin-top:12px"><div class="wide">${choice('pSex', [['M', '남성'], ['F', '여성']], m.sex, '성별')}</div>${field('pAge', '만 나이', '세', m.age)}${field('pKg', '체중', 'kg', m.kg)}</div><p class="err" id="pErr" role="alert"></p><button class="btn">다음</button></form>`;
  let sex = m.sex;
  onChoice('pSex', v => { sex = v });
  $('#fp').addEventListener('submit', e => {
    e.preventDefault();
    const a = num(val('pAge'), 14, 100), k = num(val('pKg'), 25, 300);
    mark('pAge', a == null); mark('pKg', k == null);
    if (a == null || k == null) { $('#pErr').textContent = a == null ? '나이는 14~100 사이로 넣어 주세요.' : '체중은 25~300 사이로 넣어 주세요.'; return }
    Object.assign(S.me, { sex, age: a, kg: k }); save(); refresh();
  });
}

/* 체력 순위 고리: 내가 앞선 사람의 비율만큼 채운다 */
const ring = c => { const r = 52, L = 2 * Math.PI * r, f = (101 - c) / 100;
  return `<svg class="ring" viewBox="0 0 128 128" role="img" aria-label="100명 중 ${c}등"><circle cx="64" cy="64" r="${r}" class="rt"/><circle cx="64" cy="64" r="${r}" class="rv" stroke-dasharray="${(L * f).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 64 64)"/><text x="64" y="66" class="r1">${c}<tspan class="r2">등</tspan></text><text x="64" y="88" class="r3">/ 100명</text></svg>` };
const ICON = {
  upper: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10v4M6 7.5v9M18 7.5v9M21 10v4M6 12h12"/></svg>',
  lower: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3l-1 7 3 4-2 7M15 3l1 7-3 4 2 7"/></svg>',
  cardio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M4 12h4l2-3 3 6 2-3h5"/></svg>',
};

export function renderFit() {
  const el = $('#p-fit'), m = S.me, g = S.fit.group;
  if (m.age == null || m.kg == null || m.age < 14) return askProfile(el);
  const items = S.fit.items, res = items.map(i => rankFit(i, g)), o = C.overall(res);
  const people = `${ageBand(m.age)} ${SEX[m.sex]}${g === 'athlete' ? ' 운동선수' : ''}`;
  let h = `<div><div class="card"><span class="lab">비교할 집단</span>${choice('gSel', [['general', '일반'], ['athlete', '운동선수']], g, '비교할 집단')}<p class="sub" style="margin-top:8px">${g === 'general' ? '체력 검사를 받은 일반 성인과 비교해요.' : '근력은 파워리프팅 대회에 나간 선수, 심폐는 꾸준히 훈련하는 러너와 사이클 선수와 비교해요. 국가대표만 모은 집단은 아니에요.'}</p></div>`;
  const fi = fresh ? items.indexOf(fresh) : -1;
  if (fi >= 0) { const [nm] = describe(fresh, res[fi]); h += `<div class="card fresh" id="fresh"><h2>방금 넣은 기록</h2><p class="fd-t"><b>${nm}</b> <span>${res[fi].rank}등</span></p>${detail(fresh, res[fi], v => rankFit(v, g), m)}<button type="button" class="btn2" id="freshX">닫기</button></div>` }
  if (o) {
    const c = o.rank, other = C.overall(items.map(i => rankFit(i, g === 'general' ? 'athlete' : 'general'))), miss = C.CATS.filter(([k]) => !o.cats.some(x => x.k === k)).map(x => x[1]);
    h += `<div class="card rankc"><h2>내 체력 순위</h2><div class="rhero">${ring(c)}<div class="rtxt"><span class="pill">상위 ${c}%</span><p class="who">${people} 100명 중</p><p class="ahead">${c < 100 ? `<b>${100 - c}명</b>보다 앞서요` : '가장 뒤예요. 기록을 더 넣어 보세요'}</p></div></div>
    <div class="tiles">${o.cats.map(x => `<div class="tile t-${x.k}">${ICON[x.k]}<span class="tn">${x.name}</span><b>${x.rank}<small>등</small></b><div class="tbar" aria-hidden="true"><i style="width:${C.clamp(101 - x.rank, 4, 100)}%"></i></div><span class="tc">기록 ${x.n}개</span></div>`).join('')}</div>
    <p class="sub" style="margin-top:10px">${g === 'general' ? '운동선수와' : '일반인과'} 비교하면 ${other.rank}등이에요.${miss.length ? ` ${miss.join(', ')} 기록을 더하면 순위가 더 정확해져요.` : ''}</p>
    ${m.age < 20 ? '<p class="note">심폐 기준 자료가 20세부터라서 심폐는 20대와 비교했어요. 근력은 10대 기준이에요.</p>' : m.age >= 70 ? '<p class="note">이 나이대는 기준 자료의 사람 수가 적어서 오차가 커요.</p>' : ''}</div>`;
  } else h += `<div class="card"><div class="illrow"><div><h2>아직 기록이 없어요</h2><p class="sub">헬스장에서 드는 무게나 달린 시간을 하나만 넣어도 순위가 나와요.</p></div>${ill('gear', 'wide')}</div></div>`;
  h += `</div><div><form class="card" id="ff" novalidate><h2>운동 기록 추가</h2><div style="margin-top:10px">${choice('fKind', [['lift', '근력 기구'], ['cardio', '유산소'], ['pushup', '팔굽혀펴기']], kind, '운동 종류')}</div><div id="fFields"></div><p class="err" id="fErr" role="alert"></p><button class="btn">기록 추가</button></form>`;
  if (o) h += `<div class="card"><h2>기록별 순위</h2>${items.map((i, n) => { const [a, b] = describe(i, res[n]); return `<div class="rec"><div><b>${a}</b><p>${b}</p></div><div class="n">${res[n].rank}등<small>${res[n].real ? '측정 기준' : '추정 기준'}</small></div><button class="x" data-del="${n}" aria-label="${a} 기록 지우기">×</button><details class="rec-d"><summary>자세히 보기</summary>${detail(i, res[n], v => rankFit(v, g), m)}</details></div>` }).join('')}<p class="sub">측정 기준은 그 운동을 직접 잰 자료와 비교한 순위예요. 추정 기준은 비슷한 운동의 자료에서 환산했거나 전력이 아닌 기록이라 오차가 더 커요.</p></div>`;
  el.innerHTML = h + '</div>';
  onChoice('gSel', v => { S.fit.group = v; save(); renderFit() });
  onChoice('fKind', v => { kind = v; drawFields() });
  drawFields();
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { items.splice(+b.dataset.del, 1); save(); renderFit(); toast('기록을 지웠어요') });
  $('#ff').addEventListener('submit', add);
  $('#freshX')?.addEventListener('click', () => { fresh = null; renderFit() });
}

function drawFields() {
  const el = $('#fFields'); $('#fErr').textContent = '';
  if (kind === 'lift') {
    const L = C.LIFTS, grp = (g, n) => `<optgroup label="${n}">${Object.entries(L).filter(([, v]) => v.g === g).map(([k, v]) => `<option value="${k}"${k === lastEx ? ' selected' : ''}>${v.name}</option>`).join('')}</optgroup>`;
    el.innerHTML = `<div class="grid" style="margin-top:12px"><label class="f wide"><span>기구</span><select id="ex">${grp('up', '상체')}${grp('low', '하체')}</select></label><p class="sub wide" id="exHint"></p>${field('lkg', '무게', 'kg', '', 'wide')}${field('reps', '횟수', '회', '')}${field('sets', '세트', '세트', '3')}${select('spare', '마지막 세트를 끝냈을 때', C.SPARE, '1', 'wide')}</div>`;
    const hint = () => { lastEx = $('#ex').value; const t = L[lastEx].hint; $('#exHint').textContent = t || ''; $('#exHint').hidden = !t };
    $('#ex').onchange = hint; hint();
  } else if (kind === 'pushup') {
    el.innerHTML = `<p class="sub" style="margin:12px 0">쉬지 않고 한 번에 할 수 있는 최대 횟수를 넣으세요.${S.me.sex === 'F' ? ' 여성 기준 자료는 무릎을 대고 하는 자세예요.' : ''}</p>${field('reps', '횟수', '회', '')}`;
  } else {
    const bike = lastType.startsWith('bike'), indoor = lastType === 'bikein', slope = lastType === 'treadmill' || lastType === 'walk';
    el.innerHTML = `<div class="grid" style="margin-top:12px">${select('ctype', '종류', Object.entries(C.CARDIO), lastType, 'wide')}${field('km', indoor ? '표시된 거리 (선택)' : '거리', 'km', '')}${field('min', '걸린 시간', '분', '')}${slope ? field('inc', '경사 (선택)', '%', '', 'wide') : ''}${bike ? field('watts', indoor ? '평균 파워' : '평균 파워 (선택)', 'W', '', 'wide') : ''}${select('eff', '얼마나 힘들었나요', C.EFFORT, '2', 'wide')}${bike ? `<p class="sub wide">${indoor ? '기구마다 거리 계산이 달라서 파워(W)를 넣으면 훨씬 정확해요.' : '파워를 모르면 평지, 바람 없는 날로 보고 계산해요.'}</p>` : ''}</div>`;
    $('#ctype').onchange = () => { lastType = $('#ctype').value; drawFields() };
  }
}

class Invalid extends Error {}
function add(e) {
  e.preventDefault();
  document.querySelectorAll('#fFields .bad').forEach(x => x.classList.remove('bad'));
  const fail = (id, t) => { mark(id, true); $('#fErr').textContent = t; $('#' + id).focus(); throw new Invalid() };
  const need = (id, a, b, label, opt) => { const t = val(id); if (opt && t === '') return null; const v = num(t, a, b); return v ?? fail(id, `${josa(label, '은', '는')} ${a}~${b} 사이로 넣어 주세요.`) };
  let o;
  try {
    if (kind === 'lift') o = { k: 'lift', ex: $('#ex').value, kg: need('lkg', 1, 600, '무게'), reps: need('reps', 1, 50, '횟수'), sets: need('sets', 1, 20, '세트'), spare: $('#spare').value };
    else if (kind === 'pushup') o = { k: 'pushup', reps: need('reps', 0, 200, '횟수') };
    else {
      const t = $('#ctype').value, indoor = t === 'bikein';
      o = { k: 'cardio', type: t, km: need('km', .2, 300, '거리', indoor), min: need('min', 1, 1000, '시간'), effort: $('#eff').value };
      if ($('#inc')) o.inc = need('inc', 0, 30, '경사', true) || 0;
      if ($('#watts')) o.watts = need('watts', 10, 600, '파워', true);
      if (indoor && !o.km && !o.watts) fail('watts', '파워나 거리 중 하나는 넣어 주세요.');
      const v = o.km && o.km / o.min * 60, max = { treadmill: 25, run: 25, walk: 9, bikein: 60, bikeout: 60 }[t];
      if (v && (v > max || v < 1.5)) fail(v > max ? 'km' : 'min', `시속 ${n1(v)}km로 계산돼요. 거리와 시간을 다시 확인해 주세요.`);
    }
  } catch (x) { if (x instanceof Invalid) return; throw x }
  // 같은 운동은 최신 기록 하나만 순위에 쓴다
  const items = S.fit.items, j = items.findIndex(i => i.k === o.k && i.ex === o.ex && i.type === o.type);
  if (j >= 0) items.splice(j, 1);
  fresh = cleanFit(o); items.unshift(fresh); save(); renderFit();
  toast(j >= 0 ? '같은 운동의 이전 기록을 새 기록으로 바꿨어요' : '기록을 추가했어요');
  scrollTo({ top: 0, behavior: 'smooth' });
}
