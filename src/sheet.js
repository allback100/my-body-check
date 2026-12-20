// 인바디 결과지 사진에서 읽은 글자(OCR)로 입력값을 찾는다. 화면과 상관없는 순수 함수라 node 에서도 검사한다.
// 결과지마다 배치가 달라서 확실히 찾은 값만 돌려주고, 나머지는 비워 둔다.

const LIM = { age: [10, 100], cm: [90, 230], kg: [15, 300], pbf: [3, 65], smm: [4, 80] };
const SEGLIM = { lean: { arm: [.2, 10], trunk: [4, 60], leg: [1, 25] }, fat: { arm: [.05, 15], trunk: [.1, 60], leg: [.1, 25] } };
const SEGS = [['la', '왼팔', 'arm', /leftarm/], ['ra', '오른팔', 'arm', /rightarm/], ['tr', '몸통', 'trunk', /trunk/], ['ll', '왼다리', 'leg', /leftleg/], ['rl', '오른다리', 'leg', /rightleg/]];

// 이름 앞에 이 말이 붙으면 다른 값(적정체중, 표준체중 등)이라 건너뛴다
const NOT = /(적정|표준|목표|조절|변화|이상|평균|추천)$/;
const LABELS = {
  kg: [/체중/, /몸무게/, /weight/],
  cm: [/신장/, /^키/, /height/],
  age: [/나이/, /연령/, /age(?=[:.]?\d)/],
  smm: [/골격근량/, /골격근(?!.*지방)/, /smm/, /skeletalmusclemass/],
  pbf: [/체지방률/, /체지방율/, /pbf/, /percentbodyfat/],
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

// 이름 뒤에서 첫 번째 숫자를 꺼낸다. 괄호 속 범위(60.4~81.6)와 단위는 건너뛴다
function after(rest) {
  const t = rest.replace(/\s+/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/\d+(?:\.\d+)?\s*[~∼-]\s*\d+(?:\.\d+)?/g, ' ').slice(0, 40);
  const m = t.match(/\d{1,3}(?:\.\d{1,2})?/);
  return m ? m[0] : null;
}

// 범위 안이면 그대로, 소수점을 놓쳐 10배가 된 값(780 → 78.0)이면 고친다. 키와 나이는 고치지 않는다
function fit(text, [a, b], tenth = true) {
  if (text == null) return null;
  let v = parseFloat(text);
  if (tenth && !(v >= a && v <= b) && /^\d{3}$/.test(text) && v / 10 >= a && v / 10 <= b) v /= 10;
  return v >= a && v <= b ? Math.round(v * 100) / 100 : null;
}

function findScalar(lines, k) {
  for (const re of LABELS[k]) for (const raw of lines) {
    const line = tidy(raw), low = key(line), m = low.match(re);
    if (!m) continue;
    if (NOT.test(low.slice(0, m.index)) || /^(조절|변화)/.test(low.slice(m.index + m[0].length))) continue;
    // 띄어쓰기를 지운 문자열의 위치를 원래 줄의 위치로 옮긴다
    let i = 0, seen = 0; const want = m.index + m[0].length;
    while (i < line.length && seen < want) { if (!/[\s_]/.test(line[i])) seen++; i++ }
    const v = fit(after(line.slice(i)), LIM[k], k !== 'cm' && k !== 'age');
    if (v != null) return v;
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
      const v = fit(txt, SEGLIM[t][p]);
      if (v != null) out[t][k] = v;
    }
  }
  return out;
}

export function parseSheet(text) {
  const lines = String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const r = { seg: findSegs(lines) };
  for (const k of Object.keys(LABELS)) { const v = findScalar(lines, k); if (v != null) r[k] = v }
  const sex = findSex(text); if (sex) r.sex = sex;
  // 체지방률이 없으면 체지방량과 체중으로 구한다
  if (r.pbf == null && r.kg) {
    const fl = lines.map(tidy).find(l => /체지방량|bodyfatmass/.test(key(l)));
    const fm = fl && fit(after(fl.slice(fl.search(/량|mass/i) + 1)), [1, 200]);
    if (fm && fm < r.kg) r.pbf = Math.round(fm / r.kg * 1000) / 10;
  }
  return r;
}

// 찾은 값의 이름 목록(화면 안내용)
export function foundNames(r) {
  const N = { sex: '성별', age: '나이', cm: '키', kg: '체중', pbf: '체지방률', smm: '골격근량' };
  const a = Object.keys(N).filter(k => r[k] != null).map(k => N[k]);
  const s = Object.keys(r.seg.lean).length + Object.keys(r.seg.fat).length;
  if (s) a.push(`부위별 값 ${s}개`);
  return a;
}
