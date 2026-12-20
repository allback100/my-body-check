// 화면 검사. 개발 서버(node tools/serve.mjs)를 켠 브라우저 콘솔에서:
//   const t = await import('/test/ui-check.js'); await t.matrix(); await t.monkey(300)
// 폭 × 폰 글꼴 배율 × 화면 조합에서 가로 넘침, 글자 잘림, 작은 터치 영역을 찾는다.
const KEY = 'my-body-check-v1', W = ms => new Promise(r => setTimeout(r, ms));

export const SAMPLES = {
  empty: null,
  full: {
    me: { sex: 'M', age: 35, cm: 174, kg: 78, pbf: 24, smm: 33, seg: { lean: { ra: 3.4, la: 3.1, tr: 26.2, rl: 9.1, ll: 8.7 }, fat: { ra: 1.1, la: 1.2, tr: 10.4, rl: 2.6, ll: 2.7 } } },
    fit: { group: 'athlete', items: [{ k: 'lift', ex: 'legpress45', kg: 600, reps: 50, sets: 20, spare: '1' }, { k: 'lift', ex: 'bench', kg: 62.5, reps: 10, sets: 3, spare: '1' }, { k: 'cardio', type: 'treadmill', km: 10.25, min: 61.5, inc: 1.5, effort: '2' }, { k: 'cardio', type: 'bikein', km: 22.5, min: 45, watts: 165, effort: '2' }, { k: 'pushup', reps: 25 }] },
    grow: { sex: 'M', by: 'date', birth: '2019-03-20', items: [{ m: 0, cm: 50, kg: 3.3 }, { m: 87, cm: 128.4, kg: 29.5 }, { m: 227, cm: 178.5, kg: 74.2 }] },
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

// 안드로이드 글꼴 배율은 모든 글자 크기에 곱해진다
function zoom(d, w, k) {
  if (k === 1) return;
  const all = [...d.body.querySelectorAll('*')].filter(e => !e.closest('svg') && !e.dataset.z), s = all.map(e => parseFloat(w.getComputedStyle(e).fontSize));
  all.forEach((e, i) => { e.style.fontSize = s[i] * k + 'px'; e.dataset.z = 1 });
}

function inspect(d, w, width) {
  const out = [], name = e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.replace(/ /g, '.') : ''} "${(e.textContent || e.value || '').trim().slice(0, 24)}"`;
  if (d.documentElement.scrollWidth > width) out.push(`가로 넘침 ${d.documentElement.scrollWidth}`);
  for (const e of d.body.querySelectorAll('*')) {
    if (e.closest('svg') || ['SCRIPT', 'NOSCRIPT', 'CANVAS', 'OPTION', 'OPTGROUP'].includes(e.tagName)) continue;
    const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if ((r.right > width + 1 || r.left < -1) && !e.closest('.scroll')) out.push('화면 밖 ' + name(e) + ` ${r.left | 0}~${r.right | 0}`);
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if (own && e.scrollWidth > e.clientWidth + 1 && w.getComputedStyle(e).display !== 'inline') out.push(`글자 넘침 ${name(e)} ${e.scrollWidth}>${e.clientWidth}`);
    if (['BUTTON', 'SELECT', 'SUMMARY'].includes(e.tagName) || (e.tagName === 'INPUT' && e.type !== 'checkbox')) {
      if (r.height < 34 || r.width < 34) out.push(`작은 터치 ${name(e)} ${r.width | 0}×${r.height | 0}`);
      if (e.tagName === 'BUTTON' && own) { const g = d.createRange(); g.selectNodeContents(e); const n = new Set([...g.getClientRects()].map(q => Math.round(q.top))).size; if (n > 1 && e.offsetWidth < width * .6) out.push(`두 줄 버튼 ${name(e)}`) }
    }
  }
  return out;
}

export async function matrix(widths = [320, 360, 390, 412, 768, 1280], zooms = [.9, 1, 1.15], samples = Object.keys(SAMPLES)) {
  const keep = localStorage.getItem(KEY), bad = {}; let n = 0;
  for (const s of samples) for (const width of widths) {
    if (SAMPLES[s]) localStorage.setItem(KEY, JSON.stringify(SAMPLES[s])); else localStorage.removeItem(KEY);
    for (const k of zooms) {
      const { f, d, w, errs } = await open(width);
      for (const p of ['body', 'fit', 'grow', 'info']) {
        d.querySelector('#t-' + p).click(); await W(30);
        d.querySelectorAll('details').forEach(x => { x.open = true });
        zoom(d, w, k);
        if (p === 'body') { await W(60) }
        n++;
        for (const b of inspect(d, w, width)) (bad[b] ||= []).push(`${s}/${width}/${k}/${p}`);
      }
      for (const e of errs) (bad['오류 ' + e] ||= []).push(`${s}/${width}/${k}`);
      f.remove();
    }
  }
  keep == null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, keep);
  return { 조합: n, 문제: Object.entries(bad).map(([k, v]) => `${k} ×${v.length} (${v[0]})`) };
}

// 무작위로 누르고 넣는다
export async function monkey(steps = 300, width = 390) {
  const keep = localStorage.getItem(KEY); localStorage.setItem(KEY, JSON.stringify(SAMPLES.full));
  const { f, d, w, errs } = await open(width), pick = a => a[Math.random() * a.length | 0], used = new Set(), over = new Set();
  const vals = ['', '0', '1', '12', '35', '60', '87', '128', '174', '9999', '-3', '24.5', '3,4', 'abc', '2019-03-20', '2026-12-01'];
  for (let i = 0; i < steps; i++) {
    const el = pick([...d.querySelectorAll('button,input,select,summary')].filter(e => e.offsetParent || e.closest('.tabs')));
    used.add(el.tagName + (el.id || el.dataset.p || el.dataset.v || el.textContent.slice(0, 12)));
    if (el.tagName === 'SELECT') { el.selectedIndex = Math.random() * el.options.length | 0; el.dispatchEvent(new w.Event('change', { bubbles: true })) }
    else if (el.tagName === 'INPUT' && el.type !== 'checkbox') { el.value = pick(vals); el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })) }
    else el.click();
    await W(12);
    const t = d.body.innerText; if (/NaN|undefined|Infinity|\[object/.test(t)) errs.push(`이상한 글자: ${t.match(/.{0,20}(NaN|undefined|Infinity|\[object).{0,20}/)[0]}`);
    if (d.documentElement.scrollWidth > width) over.add(d.querySelector('[aria-selected=true]').id);
  }
  f.remove(); keep == null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, keep);
  return { 누름: steps, '서로 다른 요소': used.size, 오류: [...new Set(errs)], 넘침: [...over] };
}
