// 인바디 결과지 사진에서 읽은 글자(OCR)로 입력값을 찾는다. 화면과 상관없는 순수 함수라 node 에서도 검사한다.
// 결과지마다 배치가 달라서 확실히 찾은 값만 돌려주고, 나머지는 비워 둔다.

const LIM = { age: [10, 100], cm: [90, 230], kg: [15, 300], pbf: [3, 65], smm: [4, 80] };
const SEGLIM = { lean: { arm: [.2, 10], trunk: [4, 60], leg: [1, 25] }, fat: { arm: [.05, 15], trunk: [.1, 60], leg: [.1, 25] } };
const SEGS = [['la', '왼팔', 'arm', /leftarm/], ['ra', '오른팔', 'arm', /rightarm/], ['tr', '몸통', 'trunk', /trunk/], ['ll', '왼다리', 'leg', /leftleg/], ['rl', '오른다리', 'leg', /rightleg/]];

// 이름 앞에 이 말이 붙으면 다른 값(적정체중, 표준체중 등)이라 건너뛴다
const NOT = /(적정|표준|목표|조절|변화|이상|평균|추천|(target|standard|ideal|average|recommended)(body)?)$/, NOT2 = /^(조절|변화|control|change)/; // NOT2: 이름 뒤에 붙는 말
// 줄에서 그 이름이 나오는 첫 자리. 다른 값의 이름이면 같은 줄의 다음 것을 본다
const hit = (low, re) => [...low.matchAll(new RegExp(re, 'g'))].find(m => !NOT.test(low.slice(0, m.index)) && !NOT2.test(low.slice(m.index + m[0].length)));
const LABELS = {
  kg: [/체중/, /몸무게/, /weight/, /체증/], // 뒤쪽은 글자 인식이 자주 틀리는 모양
  cm: [/신장/, /^키/, /height/],
  age: [/나이/, /연[령렁]/, /age(?=[:.]?\d)/],
  smm: [/골격근[량랑럄]/, /골격근(?!.*지방)/, /smm/, /skeletalmusclemass/],
  pbf: [/체지방[률율를룰]/, /pbf/, /percentbodyfat/],
};

// 글자 사이 띄어쓰기와 흔한 잘못 읽은 글자를 정리한다
function tidy(line) {
  return line
    .replace(/[，,](?=\d)/g, '.')          // 78,0 → 78.0
    .replace(/(\d)\s*[.·•]\s*(\d)/g, '$1.$2') // 78 . 0 → 78.0
    .replace(/([가-힣])\s+(?=[가-힣])/g, '$1') // 체 지 방 률 → 체지방률
    .replace(/(?<=\d)[oO](?=\d|\b)/g, '0').replace(/(?<=\d)[lI|](?=\d)/g, '1');
}
const key = s => s.toLowerCase().replace(/[\s_]/g, '');

// 막대그래프의 눈금(55 70 85 100 …)은 값이 아니다. 점점 커지는 정수가 넷 이상 이어지면 눈금으로 보고 지운다
const isScale = t => (t.match(/\d+(?:\.\d+)?/g) || []).length > 5; // 숫자가 여섯 개 넘게 늘어선 줄은 (조금 잘못 읽혀도) 눈금 줄
function noScale(t) {
  const L = [...t.matchAll(/\d+(?:\.\d+)?/g)].map(m => ({ a: m.index, b: m.index + m[0].length, v: +m[0] })); let out = '', from = 0;
  for (let i = 0; i < L.length;) {
    let j = i; while (j + 1 < L.length && Number.isInteger(L[j].v) && Number.isInteger(L[j + 1].v) && L[j + 1].v > L[j].v && /^[^\d가-힣a-z(]*$/i.test(t.slice(L[j].b, L[j + 1].a))) j++;
    if (j - i >= 3) { out += t.slice(from, L[i].a) + ' '; from = L[j].b } i = j + 1;
  }
  return out + t.slice(from);
}
// 이름 뒤에서 첫 번째 숫자를 꺼낸다. 괄호 속 범위(60.4~81.6)와 단위는 건너뛴다
function after(rest) {
  rest = rest.replace(/\([^)]*\)/g, ' '); if (isScale(rest.replace(/\d+(?:\.\d+)?\s*[~∼-]\s*\d+(?:\.\d+)?/g, ' '))) return null; rest = noScale(rest);
  const t = rest.replace(/\s+/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/\d+(?:\.\d+)?\s*[~∼-]\s*\d+(?:\.\d+)?/g, ' ').slice(0, 40);
  const m = t.match(/(?<!\d)\d{1,3}(?:\.\d{1,2})?(?!\d)/);
  return m ? m[0] : null;
}

// 범위 안이면 그대로, 소수점을 놓쳐 10배가 된 값(780 → 78.0)이면 고친다. 키와 나이는 고치지 않는다
function fit(text, [a, b], tenth = true) {
  if (text == null) return null;
  let v = parseFloat(text);
  if (tenth && !(v >= a && v <= b) && /^\d{3}$/.test(text) && v / 10 >= a && v / 10 <= b) v /= 10;
  return v >= a && v <= b ? Math.round(v * 100) / 100 : null;
}

// 결과지의 체중·체지방·근육 값은 늘 소수점 한 자리까지 적혀 있다. 소수점이 없으면 놓친 것(780 → 78.0)이고, 두 자리면 다른 숫자라 버린다
const dec = t => t == null || t.includes('.') ? t : t.length === 3 ? `${t.slice(0, 2)}.${t[2]}` : null;

function findScalar(lines, k) {
  for (const re of LABELS[k]) for (const raw of lines) {
    const line = tidy(raw), low = key(line), m = hit(low, re);
    if (!m) continue;
    // 띄어쓰기를 지운 문자열의 위치를 원래 줄의 위치로 옮긴다
    let i = 0, seen = 0; const want = m.index + m[0].length;
    while (i < line.length && seen < want) { if (!/[\s_]/.test(line[i])) seen++; i++ }
    const t = after(line.slice(i)), v = fit(k === 'cm' || k === 'age' ? t : dec(t), LIM[k], false);
    if (v != null) return v;
  }
  return below(lines, k);
}

// 이름은 윗줄, 값은 아랫줄에 있는 결과지. 이름 줄에 (눈금 말고는) 숫자가 없을 때만 바로 아랫줄을 본다
const ANY = /체[중증]|몸무게|weight|신장|height|나이|연[령렁]|골격근|smm|체지방|fat|bmi|체수분|단백질|무기질|제지방|오른|왼|몸통|arm|leg|trunk|점수|적정|조절/;
function below(lines, k) {
  for (const re of LABELS[k]) for (let n = 0; n + 1 < lines.length; n++) {
    const low = key(tidy(lines[n])), m = hit(low, re), next = tidy(lines[n + 1]);
    if (!m || ANY.test(key(next))) continue;
    const head = /신장|height|나이|연[령렁]|성별|gender/.test(low);
    if (!head && /\d/.test(noScale(tidy(lines[n]).replace(/\([^)]*\)/g, ' ')))) continue;
    const t = next.replace(/\d{2,4}[.\/-]\s?\d{1,2}[.\/-]\s?\d{1,2}.*$/, ' '); // 검사일은 뺀다
    if (k === 'cm') { const c = t.match(/(\d{2,3}(?:\.\d)?)\s*cm/i), v = c && fit(c[1], LIM.cm, false); if (v != null) return v; continue }
    if (k === 'age') { const c = t.match(/(\d{2})\s*세/) || t.replace(/\d+(?:\.\d+)?\s*(cm|kg)/gi, ' ').match(/(?:^|\s)([1-9]\d)(?=\s|$)/), v = c && fit(c[1], LIM.age, false); if (v != null) return v; continue }
    if (head) continue; // 키·나이와 한 줄에 놓인 이름은 어느 값인지 알 수 없다
    const v = fit(dec(after(t)), LIM[k], false); if (v != null) return v;
  }
  return null;
}

function findSex(text) {
  const t = key(tidy(text));
  const m = t.match(/(성별|gender|sex)[:.]?(남성|여성|남자|여자|남|여|male|female|m|f)/);
  if (m) return /^(여|female|f)/.test(m[2]) ? 'F' : 'M';
  if (/여성|female/.test(t) && !/남성|(?<!fe)male/.test(t)) return 'F';
  if (/남성|(?<!fe)male/.test(t) && !/여성|female/.test(t)) return 'M';
  return null;
}

// 부위별 값: '부위별 근육' 아래는 근육, '부위별 체지방' 아래는 지방. 제목을 못 읽었으면 처음 나온 값이 근육, 다음이 지방
function findSegs(lines) {
  const out = { lean: {}, fat: {} };
  let part = null; const order = {};
  for (const raw of lines) {
    const line = tidy(raw), low = key(line);
    if (/부위별(근육|근량)|segmentallean/.test(low)) part = 'lean';
    else if (/부위별(체지방|지방)|segmentalfat/.test(low)) part = 'fat';
    for (const [k, name, p, en] of SEGS) {
      const at = low.indexOf(name), atEn = low.search(en);
      const pos = at >= 0 ? at : atEn;
      if (pos < 0) continue;
      // 같은 줄에 다른 부위 이름이 또 있으면, 그 앞까지만 이 부위의 값으로 본다
      let i = 0, seen = 0; const want = pos + (at >= 0 ? name.length : low.match(en)[0].length);
      while (i < line.length && seen < want) { if (!/[\s_]/.test(line[i])) seen++; i++ }
      let rest = line.slice(i); const cut = rest.search(/[가-힣]{2}|right|left|trunk/i); if (cut > 0) rest = rest.slice(0, cut);
      const kgm = rest.match(/(\d{1,2}(?:\.\d{1,2})?)\s*kg/i), txt = kgm ? kgm[1] : after(rest);
      const n = (order[k] = (order[k] || 0) + 1), t = part || (n === 1 ? 'lean' : 'fat');
      if (out[t][k] != null) continue;
      const v = /\./.test(txt || '') ? fit(txt, SEGLIM[t][p]) : null; // 부위별 값에는 늘 소수점이 있다
      if (v != null) out[t][k] = v;
    }
  }
  return out;
}

// 막대그래프: 눈금 줄 바로 아래 한두 줄의 맨 끝 숫자가 값이다. 이름이 깨져도 눈금 모양과 놓인 순서로 무엇인지 안다
const SCALE = [['kg', [55, 85, 115, 145, 175, 190, 205], 3], ['fat', [40, 60, 160, 220, 280, 340, 400, 460, 520], 4], ['smm', [70, 80, 90, 100, 110, 120, 130, 140, 150], 4]];
function graphs(lines) {
  const L = lines.map(tidy), out = {}; let was = '';
  for (let i = 0; i < L.length; i++) {
    if (!isScale(L[i]) || /[~∼]/.test(L[i])) continue;
    const v = L[i].match(/\d+(?:\.\d+)?/g).map(Number), k = /bmi/i.test(L[i]) ? 'bmi' : was === 'bmi' ? 'pbf' : SCALE.find(([, s, n]) => s.filter(x => v.includes(x)).length >= n)?.[0] || (was === 'fat' ? 'bmi' : '');
    was = k; if (!k) continue;
    for (let j = i + 1; j < Math.min(L.length, i + 3) && !isScale(L[j]) && !/부위별|segmental/i.test(L[j]); j++) {
      const low = key(L[j]), N = LABELS[k] || []; if (N.some(re => re.test(low)) && !N.some(re => hit(low, re))) continue; // 목표 체중처럼 다른 값의 줄
      const m = [...L[j].matchAll(/(?<![\d.])\d{1,3}\.\d(?!\d)/g)].at(-1), x = m && fit(m[0], k === 'fat' ? [1, 200] : k === 'bmi' ? [8, 90] : LIM[k]); if (x != null) { out[k] ??= x; break }
    }
  }
  return out;
}
const label = (lines, re, lim) => { for (const l of lines.map(tidy)) { const m = l.match(re); if (m) { const v = fit(dec(after(l.slice(m.index + m[0].length))), lim, false); if (v != null) return v } } };
const defined = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));

// 한 번 읽은 글에서 찾은 그대로. 서로 맞는지는 settle 이 본다
export function readRaw(text) {
  const lines = String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean), r = { seg: findSegs(lines) };
  // '174.0cm 35 남성' 처럼 한 줄에 놓인 값은 윗줄 이름을 못 읽었어도 안다
  const w = tidy(lines.join('\n').replace(/[ \t]+/g, ' ')).match(/(?:^|[^\d.])(\d{3}(?:\.\d)?|1\d{3})cm (\d{2}) ?(남|여)/m);
  if (w) { const c = +w[1] > 999 ? w[1] / 10 : +w[1]; if (c >= LIM.cm[0] && c <= LIM.cm[1]) r.cm = c; r.age = +w[2]; r.sex = w[3] === '여' ? 'F' : 'M' }
  for (const k of Object.keys(LABELS)) if (r[k] == null) { const v = findScalar(lines, k); if (v != null) r[k] = v }
  r.sex ??= findSex(text) ?? undefined;
  return defined({ fat: label(lines, /체지방[량랑럄]|body\s*fat\s*mass/i, [1, 200]), bmi: label(lines, /bmi/i, [8, 90]), ...r, ...graphs(lines) });
}

/* 여러 번 읽은 결과를 모아 한 벌로 정한다. 키·체중·BMI, 체중·체지방량·체지방률은 서로 계산이 맞아야 하므로
   맞는 짝을 고르고, 맞지 않으면 틀린 값을 넣는 대신 비워 둔다 */
export function settle(L) {
  const pick = k => { const a = [...new Set(L.map(r => r[k]).filter(v => v != null))]; return a.length ? a : [undefined] };
  const near = (a, b) => a == null || b == null || Number.isNaN(a) ? null : Math.abs(a - b) <= .6;
  let best = null;
  for (const cm of pick('cm')) for (const kg of pick('kg')) for (const bmi of pick('bmi')) for (const fat of pick('fat')) for (const pbf of pick('pbf')) {
    const A = near(cm && kg && kg / (cm / 100) ** 2, bmi ?? null), B = near(fat && kg && fat / kg * 100, pbf ?? null), n = (A ? 1 : A === false ? -1 : 0) + (B ? 1 : B === false ? -1 : 0);
    if (!best || n > best.n) best = { n, A, B, cm, kg, fat, pbf };
  }
  let { A, B, cm, kg, fat, pbf } = best;
  if (B === false) { pbf = fat = undefined } if ((A === false && B !== true) || (B === false && A !== true)) kg = undefined;
  if (kg && cm && !(kg / (cm / 100) ** 2 > 10 && kg / (cm / 100) ** 2 < 80)) kg = undefined; // 78 을 18 로 읽은 것 같은 값
  if (pbf == null && fat && kg && fat < kg) pbf = Math.round(fat / kg * 1000) / 10; // 체지방률이 없으면 체지방량과 체중으로 구한다
  const smm = pick('smm').find(v => v == null || !kg || (v < kg * .65 && v > kg * .15)), seg = { lean: {}, fat: {} };
  for (const t of ['lean', 'fat']) for (const r of L) for (const k in r.seg[t]) seg[t][k] ??= r.seg[t][k];
  // 몸통 근육은 팔 근육이 많은 사람도 팔 하나의 네 배가 넘는다. 아니면 지방 줄을 잘못 가져온 것
  const arm = Math.max(seg.lean.ra || 0, seg.lean.la || 0); if (seg.lean.tr && (seg.lean.tr < arm * 4 || (kg && seg.lean.tr < kg * .18))) delete seg.lean.tr;
  return { ...defined({ age: pick('age')[0], cm, kg, pbf, smm, sex: pick('sex')[0] }), seg };
}
export const parseSheet = text => settle([readRaw(text)]);

// 찾은 값의 이름 목록(화면 안내용)
export function foundNames(r) {
  const N = { sex: '성별', age: '나이', cm: '키', kg: '체중', pbf: '체지방률', smm: '골격근량' };
  const a = Object.keys(N).filter(k => r[k] != null).map(k => N[k]);
  const s = Object.keys(r.seg.lean).length + Object.keys(r.seg.fat).length;
  if (s) a.push(`부위별 값 ${s}개`);
  return a;
}
