// 화면 검사. 개발 서버(node tools/serve.mjs)를 켠 브라우저 콘솔에서:
//   const t = await import('/test/ui-check.js'); await t.matrix(); await t.settings(); await t.monkey(300)
// 폭 × 글자 크기 설정 × 화면색 × 화면 조합에서 가로 넘침, 글자 잘림, 작은 터치 영역, 흐린 글자를 찾는다.
const KEY = 'my-body-check-v1', SKEY = 'my-body-check-settings-v1', W = ms => new Promise(r => setTimeout(r, ms));

// 시험용 얼굴 특징점(0~1000)
const PTS = [217,319,220,356,227,390,234,419,244,453,261,481,281,502,307,525,346,538,386,524,412,503,432,482,449,453,461,418,466,387,472,354,475,317,242,295,257,283,276,281,294,283,310,289,379,290,395,284,412,280,433,283,447,293,345,335,345,362,345,386,345,407,325,418,334,422,345,424,357,420,365,418,268,326,279,322,296,322,311,331,298,336,280,334,378,331,393,322,411,321,422,327,410,335,393,334,303,460,317,453,335,448,345,449,354,446,374,454,389,461,373,475,360,484,345,486,331,484,317,476,306,461,332,459,345,459,358,460,385,461,358,467,345,468,332,467].map(v => Math.round((v - 130) / 440 * 1000));

export const SAMPLES = {
  empty: null,
  full: { face: { img: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCABAAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDaooorzT1AooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD/9k=', pts: PTS, skin: '#c39679', hair: '#3a2a22', style: 'auto' }, goal: { kg: 72, pbf: 17, from: { d: '2025-11-03', kg: 84.6, pbf: 28.1 } },
    me: { sex: 'M', age: 35, cm: 174, kg: 78, pbf: 24, smm: 33, seg: { lean: { ra: 3.4, la: 3.1, tr: 26.2, rl: 9.1, ll: 8.7 }, fat: { ra: 1.1, la: 1.2, tr: 10.4, rl: 2.6, ll: 2.7 } } },
    fit: { group: 'athlete', items: [{ k: 'lift', ex: 'legpress45', kg: 600, reps: 50, sets: 20, spare: '1' }, { k: 'lift', ex: 'bench', kg: 62.5, reps: 10, sets: 3, spare: '1' }, { k: 'cardio', type: 'treadmill', km: 10.25, min: 61.5, inc: 1.5, effort: '2' }, { k: 'cardio', type: 'bikein', km: 22.5, min: 45, watts: 165, effort: '2' }, { k: 'pushup', reps: 25, d: '2026-12-01' }], log: [{ k: 'pushup', reps: 15, d: '2026-06-01' }, { k: 'pushup', reps: 21, d: '2026-09-01' }] },
    kids: [{ name: '첫째아이이름여덟', sex: 'M', by: 'date', birth: '2019-03-20', pa: 175, ma: 162, items: [{ m: 0, cm: 50, kg: 3.3 }, { m: 70, cm: 116, kg: 21 }, { m: 87, cm: 128.4, kg: 29.5 }] }, { name: '', sex: 'F', by: 'months', birth: '', items: [] }],
    hist: [['2025-11-03', 84.6, 28.1, 31.2], ['2026-02-14', 82.2, 26.9, 31.9], ['2026-05-30', 80.15, 25.4, null], ['2026-12-01', 78, 24, 33]].map(([d, kg, pbf, smm]) => ({ d, sex: 'M', age: 35, cm: 174, kg, pbf, smm, seg: { lean: {}, fat: {} } })),
  },
  female: { me: { sex: 'F', age: 82, cm: 148.5, kg: 92.5, pbf: 48.5, smm: 18.2, seg: { lean: {}, fat: {} } }, fit: { group: 'general', items: [{ k: 'pushup', reps: 3 }] }, grow: { sex: 'F', items: [{ m: 60, kg: 18 }] } },
  minor: { me: { sex: 'F', age: 12, cm: 152, kg: 44, pbf: 23, seg: {} }, fit: {}, grow: { sex: 'F', items: Array.from({ length: 60 }, (_, i) => ({ m: i * 3, cm: 50 + i * 1.9, kg: 3.5 + i * .75 })) } },
};

async function open(width, height = 780) {
  document.querySelectorAll('iframe.chk').forEach(x => x.remove());
  const f = document.createElement('iframe');
  f.className = 'chk'; f.style.cssText = `position:fixed;left:0;top:0;z-index:99;width:${width}px;height:${height}px;border:0;background:#fff`;
  const errs = [];
  document.body.append(f);
  await new Promise(r => { f.onload = r; f.src = '/?chk=' + Math.random() });
  f.contentWindow.addEventListener('error', e => errs.push(e.message));
  f.contentWindow.addEventListener('unhandledrejection', e => errs.push(String(e.reason)));
  const ce = f.contentWindow.console.error; f.contentWindow.console.error = (...a) => { errs.push(a.join(' ')); ce(...a) };
  await W(250);
  return { f, d: f.contentDocument, w: f.contentWindow, errs };
}

// 글자와 배경의 명암비
const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] };
function contrast(w, e) {
  let b = null; for (let p = e; p && !b; p = p.parentElement) { const c = w.getComputedStyle(p), g = c.backgroundColor; if (c.backgroundImage !== 'none') return 99; if (!/, 0\)$/.test(g) && g !== 'transparent') b = g }
  const x = lum(w.getComputedStyle(e).color), y = lum(b || 'rgb(255,255,255)'); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

function inspect(d, w, width, root = d.body) {
  const out = [], name = e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.replace(/ /g, '.') : ''} "${(e.textContent || e.value || '').trim().slice(0, 24)}"`;
  if (d.documentElement.scrollWidth > width) out.push(`가로 넘침 ${d.documentElement.scrollWidth}`);
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('svg') || ['SCRIPT', 'NOSCRIPT', 'CANVAS', 'OPTION', 'OPTGROUP'].includes(e.tagName)) continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if ((r.right > width + 1 || r.left < -1) && !e.closest('.scroll')) out.push('화면 밖 ' + name(e) + ` ${r.left | 0}~${r.right | 0}`);
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if (own && e.scrollWidth > e.clientWidth + 1 && w.getComputedStyle(e).display !== 'inline') out.push(`글자 넘침 ${name(e)} ${e.scrollWidth}>${e.clientWidth}`);
    if (own) { const c = contrast(w, e); if (c < 4.5) out.push(`흐린 글자 ${c.toFixed(1)} ${name(e)}`) }
    if (['BUTTON', 'SELECT', 'SUMMARY'].includes(e.tagName) || (e.tagName === 'INPUT' && e.type !== 'checkbox')) {
      if (r.height < 34 || r.width < 34) out.push(`작은 터치 ${name(e)} ${r.width | 0}×${r.height | 0}`);
      if (e.tagName === 'BUTTON' && own) { const g = d.createRange(), tx = e.querySelector('svg,img') && [...e.childNodes].filter(c => c.nodeType === 3 && c.textContent.trim()); // 아이콘 위에 글자를 둔 탭은 글자만 잰다
        if (tx?.length) { g.setStartBefore(tx[0]); g.setEndAfter(tx.at(-1)) } else g.selectNodeContents(e); const n = new Set([...g.getClientRects()].map(q => Math.round(q.top))).size; if (n > 1 && e.offsetWidth < width * .6) out.push(`두 줄 버튼 ${name(e)}`) }
    }
  }
  return out;
}

export async function matrix(widths = [320, 360, 390, 412, 768, 1280], texts = ['s', 'm', 'l', 'xl'], themes = ['light', 'dark'], samples = Object.keys(SAMPLES)) {
  const keep = [KEY, SKEY].map(k => [k, localStorage.getItem(k)]), bad = {}; let n = 0;
  for (const s of samples) for (const width of widths) for (const text of texts) for (const theme of themes) {
    if (SAMPLES[s]) localStorage.setItem(KEY, JSON.stringify(SAMPLES[s])); else localStorage.removeItem(KEY);
    localStorage.setItem(SKEY, JSON.stringify({ text, theme }));
    const { f, d, w, errs } = await open(width), at = `${s}/${width}/${text}/${theme}`;
    const look = (p, root) => { n++; for (const b of inspect(d, w, width, root)) (bad[b] ||= []).push(at + '/' + p) };
    // 버튼을 눌러 창을 열고, 창 안만 검사한 뒤 닫는다
    const pop = async (p, sel) => { const b = d.querySelector(sel); if (!b || b.hidden || !b.offsetWidth) return; b.click(); await W(20); const x = d.querySelector('.sheet'); if (!x) { (bad['창이 안 열림 ' + sel] ||= []).push(at); return } look(p + '>' + sel, x); d.querySelector('#shX').click(); await W(30) };
    for (const p of ['body', 'fit', 'grow', 'info']) {
      d.querySelector('#t-' + p).click(); await W(20);
      d.querySelectorAll('details').forEach(x => { x.open = true });
      look(p);
      if (p === 'body') { for (const v of d.querySelector('#bMenu').hidden ? [] : ['part', 'hist', 'goal', 'sum']) { d.querySelector(`#bMenu [data-v=${v}]`).click(); await W(20); d.querySelectorAll('details').forEach(x => { x.open = true }); look(p + '-' + v) } await pop(p, '#avaB') }
      await pop(p, '#fab');
      if (p === 'fit') await pop(p, '#fAdd1');
      if (p === 'grow') for (const q of ['#gAdd1', '#kidNew', '#kidEdit', '#fuBtn']) await pop(p, q);
    }
    for (const e of errs) (bad['오류 ' + e] ||= []).push(at);
    f.remove();
  }
  for (const [k, v] of keep) v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  return { 조합: n, 문제: Object.entries(bad).map(([k, v]) => `${k} ×${v.length} (${v[0]})`) };
}

// 무작위로 누르고 넣는다
export async function monkey(steps = 300, width = 390) {
  const keep = [KEY, SKEY].map(k => [k, localStorage.getItem(k)]); localStorage.setItem(KEY, JSON.stringify(SAMPLES.full));
  const { f, d, w, errs } = await open(width), pick = a => a[Math.random() * a.length | 0], used = new Set(), over = new Set();
  const vals = ['', '0', '1', '12', '35', '60', '87', '128', '174', '9999', '-3', '24.5', '3,4', 'abc', '2019-03-20', '2026-12-01'];
  for (let i = 0; i < steps; i++) {
    const el = pick([...(d.querySelector('.sheet') || d).querySelectorAll('button,input,select,summary')].filter(e => (e.offsetParent || (e.offsetWidth && !e.hidden)) && !['save', 'load', 'file', 'faceAdd', 'mixOpen', 'upd'].includes(e.id) && e.type !== 'file')); // 파일 창이 뜨는 버튼은 뺀다
    used.add(el.tagName + (el.id || el.dataset.p || el.dataset.v || el.textContent.slice(0, 12)));
    if (el.tagName === 'SELECT') { el.selectedIndex = Math.random() * el.options.length | 0; el.dispatchEvent(new w.Event('change', { bubbles: true })) }
    else if (el.tagName === 'INPUT' && el.type !== 'checkbox') { el.value = pick(vals); el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })) }
    else el.click();
    await W(12);
    const t = d.body.innerText; if (/NaN|undefined|Infinity|\[object/.test(t)) errs.push(`이상한 글자: ${t.match(/.{0,20}(NaN|undefined|Infinity|\[object).{0,20}/)[0]}`);
    if (d.documentElement.scrollWidth > width) over.add(d.querySelector('[aria-selected=true]').id);
  }
  f.remove(); for (const [k, v] of keep) v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  return { 누름: steps, '서로 다른 요소': used.size, 오류: [...new Set(errs)], 넘침: [...over] };
}

// 설정: 저장, 망가진 값, 시작 화면, 백업과 불러오기, 지우기
export async function settings() {
  const keep = [KEY, SKEY].map(k => [k, localStorage.getItem(k)]), out = [], ok = (n, v) => out.push(`${v ? '통과' : '실패'} ${n}`);
  const run = async (data, set, fn) => {
    data == null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, JSON.stringify(data));
    set == null ? localStorage.removeItem(SKEY) : localStorage.setItem(SKEY, typeof set === 'string' ? set : JSON.stringify(set));
    const { f, d, w, errs } = await open(390); await fn(d, w); if (errs.length) ok('오류 ' + errs[0], false); f.remove();
  };
  const click = (d, s) => d.querySelector(s).click();
  await run(SAMPLES.full, null, async (d, w) => {
    ok('처음에는 기기 설정과 보통 크기', w.AppSettings.get().theme === 'device' && w.AppSettings.get().text === 'm');
    click(d, '#t-info'); click(d, '#s-theme [data-v=dark]'); click(d, '#s-text [data-v=l]'); click(d, '#s-start [data-v=fit]');
    ok('고르면 바로 적용', d.documentElement.dataset.theme === 'dark' && d.documentElement.style.getPropertyValue('--fs') === '1.15' && d.querySelector('#s-theme [data-v=dark]').getAttribute('aria-pressed') === 'true');
    const s = JSON.parse(localStorage.getItem(SKEY)); ok('저장됨', s.theme === 'dark' && s.text === 'l' && s.start === 'fit');
  });
  await run({ ...SAMPLES.full, tab: 'grow' }, { theme: 'dark', text: 'l', start: 'fit' }, async d => ok('다시 열면 유지, 시작 화면은 체력', d.documentElement.dataset.theme === 'dark' && !d.querySelector('#p-fit').hidden));
  await run({ ...SAMPLES.full, tab: 'grow' }, { start: 'last' }, async d => ok('마지막 화면으로 시작', !d.querySelector('#p-grow').hidden));
  for (const bad of ['{oops', '{"theme":"pink","text":9,"start":[]}', 'null', '[]']) await run(null, bad, async (d, w) => ok('망가진 설정 ' + bad, JSON.stringify([w.AppSettings.get().theme, w.AppSettings.get().text, w.AppSettings.get().start]) === '["device","m","last"]'));
  // 백업한 내용을 빈 앱에서 불러온다
  let text;
  await run(SAMPLES.full, null, async (d, w) => {
    const real = w.URL.createObjectURL; let blob; w.URL.createObjectURL = b => { blob = b; return real.call(w.URL, b) };
    w.HTMLAnchorElement.prototype.click = function () { if (!this.download) ok('내려받기 이름', false) };
    click(d, '#t-info'); click(d, '#save'); await W(80); text = blob && await blob.text(); ok('백업 파일 만들기', !!text && JSON.parse(text).app === 'my-body-check');
  });
  const give = async (d, w, t) => { const x = new w.DataTransfer(); x.items.add(new w.File([t], 'a.json')); const i = d.querySelector('#file'); i.files = x.files; i.dispatchEvent(new w.Event('change')); await W(120) };
  await run(null, { theme: 'dark' }, async (d, w) => {
    click(d, '#t-info');
    for (const t of ['안녕', '{}', '{"app":"my-body-check","data":{}}', '{"app":"other","data":{"me":{"cm":170}}}']) { await give(d, w, t); ok('잘못된 파일 거절 ' + t.slice(0, 30), !!d.querySelector('#ask .err') && !d.querySelector('#yes')) }
    await give(d, w, text); click(d, '#no'); ok('취소하면 그대로', d.querySelector('#ask').textContent === '' && !localStorage.getItem(KEY)?.includes('62.5'));
    await give(d, w, text); click(d, '#yes'); await W(60); const s = JSON.parse(localStorage.getItem(KEY));
    ok('불러오기', s.me.cm === 174 && s.fit.items.length === 5 && s.grow.items.length === 3 && s.me.seg.lean.tr === 26.2);
    click(d, '#wipe'); ok('한 번 누르면 안 지움', JSON.parse(localStorage.getItem(KEY)).me.cm === 174);
    click(d, '#wipe'); ok('두 번 누르면 기록만 지움', JSON.parse(localStorage.getItem(KEY)).me.cm === null && w.AppSettings.get().theme === 'dark');
  });
  for (const [k, v] of keep) v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  return out;
}
