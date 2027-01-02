// 화면 검사. 개발 서버(node tools/serve.mjs)를 켠 브라우저 콘솔에서:
//   const t = await import('/test/ui-check.js'); await t.matrix(); await t.settings(); await t.monkey(300)
// 폭 × 글자 크기 설정 × 화면색 × 화면 조합에서 가로 넘침, 글자 잘림, 작은 터치 영역, 흐린 글자를 찾는다.
const KEY = 'my-body-check-v1', SKEY = 'my-body-check-settings-v1', W = ms => new Promise(r => setTimeout(r, ms));

// 시험용 얼굴: 얼굴 점 자리를 따라 그린 그림(실제 사람 아님)
import BASE from '../src/data/face-base.js';
import { OVAL, EYE_L, EYE_R, LIPS, BROW_L, BROW_R } from '../src/head.js';
function drawnFace() {
  const N = 256, pic = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }, [c, g] = pic(N), [s, q] = pic(N * 2, N);
  const shape = (g, ids, col, dx = 0) => { g.fillStyle = col; g.beginPath(); ids.forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](BASE[i * 3] / 1000 * N + dx, BASE[i * 3 + 1] / 1000 * N)); g.fill() }, cap = (g, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(N * .5, N * .47, N * .25, N * .3, 0, 0, 7); g.fill() };
  g.fillStyle = '#9db4c4'; g.fillRect(0, 0, N, N); cap(g, '#2a201b'); g.fillStyle = '#cf9f85'; g.fillRect(N * .42, N * .76, N * .16, N * .24); shape(g, OVAL, '#d9ac92'); for (const e of [BROW_L, BROW_R]) shape(g, e, '#3b2a22'); for (const e of [EYE_L, EYE_R]) shape(g, e, '#5a4638'); shape(g, LIPS, '#b5655f');
  q.fillStyle = '#000'; q.fillRect(0, 0, N * 2, N); cap(q, '#fff'); q.fillStyle = '#000'; q.fillRect(0, N * .62, N, N); shape(q, OVAL, '#000'); shape(q, OVAL, '#fff', N);
  const img = c.toDataURL('image/jpeg', .9); return { v: 2, img, n: N, L: BASE.map(v => v * 10), seg: s.toDataURL('image/jpeg', .9), out: [0, 0, 0, 0], pic: img, w: 118, old: false, skin: '#d1a48e', hair: '#2a201b', style: 'auto' };
}

export const SAMPLES = {
  empty: null,
  full: { face: drawnFace(), goal: { kg: 72, pbf: 17, from: { d: '2025-11-03', kg: 84.6, pbf: 28.1 } },
    me: { sex: 'M', age: 35, cm: 174, kg: 78, pbf: 24, smm: 33, seg: { lean: { ra: 3.4, la: 3.1, tr: 26.2, rl: 9.1, ll: 8.7 }, fat: { ra: 1.1, la: 1.2, tr: 10.4, rl: 2.6, ll: 2.7 } } },
    fit: { group: 'athlete', items: [{ k: 'lift', ex: 'legpress45', kg: 600, reps: 50, sets: 20, spare: '1' }, { k: 'lift', ex: 'bench', kg: 62.5, reps: 10, sets: 3, spare: '1', d: '2026-12-02' }, { k: 'cardio', type: 'treadmill', km: 10.25, min: 61.5, inc: 1.5, effort: '2' }, { k: 'cardio', type: 'bikein', km: 22.5, min: 45, watts: 165, effort: '2' }, { k: 'pushup', reps: 25, d: '2026-12-01' }], log: [{ k: 'pushup', reps: 15, d: '2026-06-01' }, { k: 'pushup', reps: 21, d: '2026-09-01' }] },
    wt: [[-12, 79.35], [-9, 79], [-6, 178.85], [-5, 78.55], [-4, 78.8], [-2, 100.05], [0, 78]].map(([n, kg]) => { const d = new Date(); d.setDate(d.getDate() + n); return { d: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, kg } }),
    kids: [{ name: '첫째아이이름여덟', sex: 'M', by: 'date', birth: '2019-03-20', pa: 175, ma: 162, items: [{ m: 0, cm: 50, kg: 3.3 }, { m: 70, cm: 116, kg: 21 }, { m: 87, cm: 128.4, kg: 29.5 }] }, { name: '', sex: 'F', by: 'months', birth: '', items: [] }, { name: '둘째', sex: 'F', by: 'date', birth: '2018-06-05', items: [{ m: 60, cm: 108, kg: 18 }, { m: 72, cm: 112.5, kg: 19.5 }, { m: 84, cm: 115.7, kg: 20.5, d: '2025-06-20' }, { m: 96, cm: 116.9, kg: 22, d: '2026-06-20' }] }, { name: '막내', sex: 'M', by: 'date', birth: '2026-02-10', items: [{ m: 0, cm: 50, kg: 3.4 }, { m: 9, cm: 72, kg: 9 }] }],
    hist: [['2025-11-03', 84.6, 28.1, 31.2], ['2026-02-14', 82.2, 26.9, 31.9], ['2026-05-30', 80.15, 25.4, null], ['2026-12-01', 78, 24, 33]].map(([d, kg, pbf, smm]) => ({ d, sex: 'M', age: 35, cm: 174, kg, pbf, smm, seg: { lean: {}, fat: {} } })),
  },
  female: { me: { sex: 'F', age: 82, cm: 148.5, kg: 92.5, pbf: 48.5, smm: 18.2, seg: { lean: {}, fat: {} } }, fit: { group: 'general', items: [{ k: 'pushup', reps: 3 }] }, grow: { sex: 'F', items: [{ m: 60, kg: 18 }] } },
  family: { me: { sex: 'F', age: 62, cm: 158, kg: 57, pbf: 31, seg: {} }, hist: [{ d: '2026-01-05', sex: 'F', age: 62, cm: 158, kg: 58, pbf: 32, seg: { lean: {}, fat: {} } }], fit: { group: 'general', items: [{ k: 'pushup', reps: 8 }] }, adult: 1, adults: [{ name: '가나다라마바사아', me: { sex: 'M', age: 35, cm: 174, kg: 78, pbf: 24 } }, { name: 'WWWWWWWW' }, { name: '', me: {} }], kids: [{ name: '첫째', sex: 'M', birth: '2019-03-20', by: 'date', items: [{ m: 75, cm: 119, kg: 22.5, d: '2025-06-25' }] }] },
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
  let b = null; for (let p = e.closest('.stackk em') ? e.closest('.stackk') : e; p && !b; /* 쌓은 블록 옆 숫자는 블록 밖 카드 위에 있다 */ p = p.parentElement) { const c = w.getComputedStyle(p), g = c.backgroundColor; if (c.backgroundImage !== 'none') return 99; if (!/, 0\)$/.test(g) && g !== 'transparent') b = g }
  const x = lum(w.getComputedStyle(e).color), y = lum(b || 'rgb(255,255,255)'); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}

export function inspect(d, w, width, root = d.body) {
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
      if (r.height < 34 || r.width < (e.closest('.yr') && r.height > 60 ? 28 : 34) /* 한 해 열두 달은 한 줄로 길게 */) out.push(`작은 터치 ${name(e)} ${r.width | 0}×${r.height | 0}`);
      if (e.tagName === 'BUTTON' && own) { const g = d.createRange(), tx = e.querySelector('svg,img') && [...e.childNodes].filter(c => c.nodeType === 3 && c.textContent.trim()); // 아이콘 위에 글자를 둔 탭은 글자만 잰다
        if (tx?.length) { g.setStartBefore(tx[0]); g.setEndAfter(tx.at(-1)) } else g.selectNodeContents(e); const n = new Set([...g.getClientRects()].map(q => Math.round(q.top))).size; if (n > 1 && e.offsetWidth < width * .6) out.push(`두 줄 버튼 ${name(e)}`) }
    }
  }
  return out;
}

// 그림(SVG) 속 글자: 그림 밖으로 나가거나 서로 겹치는지
function svgText(d) {
  const out = [];
  for (const s of d.querySelectorAll('#p-grow svg[role=img],#gWay svg,#hChart svg,#wtChart svg')) {
    const b = s.getBoundingClientRect(); if (!b.width) continue; const T = [...s.querySelectorAll('text')].map(e => [e.textContent, e.getBoundingClientRect()]).filter(([, r]) => r.width), n = (s.closest('[id]')?.id || '점판');
    T.forEach(([t, r], i) => {
      if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 2 || r.bottom > b.bottom + 2) out.push(`그림 글자 밖으로 ${n} ${t}`);
      for (const [u, q] of T.slice(i + 1)) if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > Math.min(r.height, q.height) * .4) out.push(`그림 글자 겹침 ${n} ${t}/${u}`);
    });
  }
  return out;
}

export async function matrix(widths = [320, 360, 390, 412, 768, 1280], texts = ['s', 'm', 'l', 'xl'], themes = ['light', 'dark'], samples = Object.keys(SAMPLES), tabs = ['body', 'fit', 'grow', 'info']) {
  const keep = [KEY, SKEY].map(k => [k, localStorage.getItem(k)]), bad = {}; let n = 0;
  for (const s of samples) for (const width of widths) for (const text of texts) for (const theme of themes) {
    if (SAMPLES[s]) localStorage.setItem(KEY, JSON.stringify(SAMPLES[s])); else localStorage.removeItem(KEY);
    localStorage.setItem(SKEY, JSON.stringify({ text, theme }));
    const { f, d, w, errs } = await open(width), at = `${s}/${width}/${text}/${theme}`;
    const look = (p, root) => { n++; for (const b of [...inspect(d, w, width, root), ...(root ? [] : svgText(d))]) (bad[b] ||= []).push(at + '/' + p) };
    // 버튼을 눌러 창을 열고, 창 안만 검사한 뒤 닫는다
    const pop = async (p, sel) => { const b = d.querySelector(sel); if (!b || b.hidden || !b.offsetWidth) return; b.click(); await W(20); const x = d.querySelector('.sheet'); if (!x && sel === '#fab' && ['pAge', 'age'].includes(d.activeElement?.id)) return; /* 나이를 먼저 넣어야 하거나 화면에 이미 입력칸이 있으면 그 칸으로 간다 */ if (!x) { (bad['창이 안 열림 ' + sel] ||= []).push(at); return } look(p + '>' + sel, x); d.querySelector('#shX').click(); await W(30) };
    for (const p of tabs) {
      d.querySelector('#t-' + p).click(); await W(20);
      d.querySelectorAll('details').forEach(x => { x.open = true });
      look(p);
      if (p === 'body') { for (const v of d.querySelector('#bMenu').hidden ? [] : ['part', 'hist', 'goal', 'sum']) { d.querySelector(`#bMenu [data-v=${v}]`).click(); await W(20); d.querySelectorAll('details').forEach(x => { x.open = true }); look(p + '-' + v); const g = d.querySelector('#gEdit'); if (g) { g.click(); await W(20); look(p + '-goal-edit') } } await pop(p, '#avaB') }
      // 처음 켰을 때: 세 걸음과 사진으로 넣는 창
      if (p === 'body' && d.querySelector('#goNum')) { await pop(p, '#goPhoto'); d.querySelector('#goNum').click(); await W(20); for (const o of [{ age: 35, cm: 174 }, { kg: 78, pbf: 24 }, {}]) { d.querySelectorAll('.sheet details').forEach(x => { x.open = true }); look(p + '>first', d.querySelector('.sheet')); d.querySelector('#sG').click(); await W(5); if (o.age || o.kg) look(p + '>first-err', d.querySelector('.sheet')); for (const k in o) d.querySelector('#' + k).value = o[k]; if (o.age || o.kg) d.querySelector('#sG').click(); await W(10) } }
      if (p === 'body' && d.querySelector('#bMenu [data-v=hist]')?.offsetWidth) { d.querySelector('#bMenu [data-v=hist]').click(); await W(20); await pop(p, '#wtAdd'); d.querySelector('#bMenu [data-v=sum]').click(); await W(20) }
      if (p === 'body' && d.querySelector('#bCard')?.offsetWidth) { d.querySelector('#bCard').click(); await W(20); d.querySelector('#cKind [data-v=big]')?.click(); await W(20); look(p + '>big', d.querySelector('.sheet')); d.querySelector('#shX')?.click(); await W(30) }
      if (p === 'body') await pop(p, '#bCard'); if (p === 'info') for (const q of ['#setPeople [data-who=new]', '#setPeople [data-who=edit]']) await pop(p, q);
      await pop(p, '#fab');
      if (p === 'fit') { await pop(p, '#fAdd1'); await pop(p, '#calGo'); const S = () => d.querySelector('.sheet'), hit = async q => { d.querySelector(q)?.click(); await W(20) };
        if (d.querySelector('#calGo')) { await hit('#calGo'); await hit('#calV [data-v=year]'); look(p + '>year', S()); await hit('#calV [data-v=cal]'); await hit('#calP'); if (d.querySelector('#calR:not([hidden])')) { await hit('#calR'); look(p + '>month', S()) } await hit('#shX') }
        if (d.querySelector('#calGo')) { await hit('#fab'); await hit('[data-same]'); look(p + '>same', S()); await hit('#qDone'); if (S()) { look(p + '>today', S()); await hit('#shX') }
          for (const v of ['lift', 'cardio', 'pushup']) { await hit('#fab'); await hit('#qNew'); await hit(`#fKind [data-v=${v}]`); await hit('#exMore'); d.querySelector('#fWhen').open = true; look(p + '>form-' + v, S()); const o = { lift: { lkg: 65, reps: 10, sets: 3 }, cardio: { km: 5, min: 28 }, pushup: { reps: 30 } }[v]; for (const k in o) { const e = d.querySelector('#' + k); if (e) { e.value = o[k]; e.dispatchEvent(new w.Event('input', { bubbles: true })) } } await hit('#ff .stick .btn'); S()?.querySelectorAll('details').forEach(x => { x.open = true }); look(p + '>done-' + v, S()); await hit('#shX') } }
        const g = d.querySelector('#calGo'); if (g) { g.click(); await W(20); d.querySelector('#calV [data-v=past]').click(); await W(10); look(p + '>past', d.querySelector('.sheet')); d.querySelector('#shX').click(); await W(30) } }
      if (p === 'grow') {
        // 아이마다 네 메뉴. 첫째에서 끝나고, 창은 첫째에서만 연다
        for (let k = d.querySelectorAll('[data-kid]').length - 1; k >= 0; k--) { d.querySelector(`[data-kid="${k}"]`).click(); if (!d.querySelector('#gMenu')) continue;
          for (const v of ['now', 'change', 'next', 'list']) { d.querySelector(`#gMenu [data-v=${v}]`).click(); if (v === 'now') d.querySelector(`#gLook [data-v=${k % 2 ? 'hill' : 'line'}]`).click(); if (v === 'change') { d.querySelector('[data-mate][aria-pressed=false]')?.click(); d.querySelector('#gMoreB')?.click(); d.querySelector(`#gRange [data-v=${k % 2 ? 'all' : 'near'}]`)?.click() } await W(10); look(`${p}${k}-${v}`) } }
        if (d.querySelector('#kidAll')) { d.querySelector('#kidAll').click(); await W(20); look(p + '-both'); await pop(p, '#fab'); d.querySelectorAll('[data-who]').forEach(b => b.getAttribute('aria-pressed') === 'false' && b.click()); await W(10); look(p + '-both2'); d.querySelector('[data-kid="0"]').click(); await W(10) }
        await pop(p, '[data-fix="0"]'); d.querySelector('#gMenu [data-v=next]')?.click(); for (const q of ['#gAdd1', '#kidNew', '#kidEdit', '#fuBtn']) await pop(p, q);
      }
    }
    for (const e of errs) (bad['오류 ' + e] ||= []).push(at);
    f.remove();
  }
  for (const [k, v] of keep) v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  return { 조합: n, 문제: Object.entries(bad).map(([k, v]) => `${k} ×${v.length} (${v[0]})`) };
}

// 무작위로 누르고 넣는다. tab 을 주면 그 화면만 누른다
export async function monkey(steps = 300, width = 390, tab = '') {
  const keep = [KEY, SKEY].map(k => [k, localStorage.getItem(k)]); localStorage.setItem(KEY, JSON.stringify(SAMPLES.full));
  const { f, d, w, errs } = await open(width), pick = a => a[Math.random() * a.length | 0], used = new Set(), over = new Set(); if (tab) d.querySelector('#t-' + tab).click();
  const vals = ['', '0', '1', '12', '35', '60', '87', '128', '174', '9999', '-3', '24.5', '3,4', 'abc', '2019-03-20', '2026-12-01'];
  for (let i = 0; i < steps; i++) {
    const el = pick([...(d.querySelector('.sheet') || d).querySelectorAll('button,input,select,summary')].filter(e => (e.offsetParent || (e.offsetWidth && !e.hidden)) && !['save', 'load', 'file', 'faceAdd', 'mixOpen', 'upd'].includes(e.id) && e.type !== 'file' && !(tab && e.closest('.tabs,header')))); // 파일 창이 뜨는 버튼은 뺀다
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
    const real = w.URL.createObjectURL; let blob; w.URL.createObjectURL = b => { if (b.type === 'application/json') blob = b; return real.call(w.URL, b) };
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
