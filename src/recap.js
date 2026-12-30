// 돌아보기: 한 달, 한 해 동안의 운동·내 몸·아이 키를 모은다. 화면은 view-recap.js
import { sameFit } from './state.js';
import { catOf } from './calendar.js';

const list = fit => [...fit.log, ...fit.items].filter(i => i.d), last = L => L.at(-1);
// L 의 기록을 같은 운동끼리 묶는다(오래된 것부터)
function groups(L) { const G = []; for (const i of [...L].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0)) { const g = G.find(x => sameFit(x[0], i)); g ? g.push(i) : G.push([i]) } return G }
export const daysIn = (fit, from) => new Set(list(fit).filter(i => i.d.startsWith(from)).map(i => i.d)).size;
/* 가장 크게 는 운동. from: '2026-12' 나 '2026'. 그 기간의 가장 좋은 기록을, 기간 앞의 마지막 기록(없으면 기간 안의 첫 기록)과 견준다 */
export function grew(fit, from, rate) {
  let top = null;
  for (const g of groups(list(fit))) {
    const L = g.filter(i => i.d.startsWith(from)); if (!L.length) continue;
    const best = L.reduce((a, b) => rate(b) > rate(a) ? b : a), p = last(g.filter(i => i.d < L[0].d)) || L[0], up = p === best ? 0 : rate(best) / rate(p) - 1;
    if (up > .005 && (!top || up > top.up)) top = { i: best, p, up };
  }
  return top;
}
// 가장 자주 한 운동
export function often(fit, from) { const G = groups(list(fit).filter(i => i.d.startsWith(from))).sort((a, b) => b.length - a.length)[0]; return G ? { i: last(G), n: G.length } : null }
const prevMonth = m => { const t = +m.slice(0, 4) * 12 + +m.slice(5) - 2; return `${t / 12 | 0}-${String(t % 12 + 1).padStart(2, '0')}` };
export function recapMonth({ fit, hist = [], kids = [] }, m, rate) {
  const L = list(fit).filter(i => i.d.startsWith(m)), n = { upper: 0, lower: 0, cardio: 0 }; for (const i of L) n[catOf(i)]++;
  const few = Object.entries(n).sort((a, b) => a[1] - b[1]), H = hist.filter(x => x.d.startsWith(m)), body = last(H), kid = [];
  kids.forEach((k, at) => { const t = k.items.findLastIndex(x => x.cm && x.d?.startsWith(m)); if (t >= 0) kid.push({ at, i: k.items[t], p: k.items.slice(0, t).findLast(x => x.cm) || null }) });
  return { m, days: daysIn(fit, m), before: daysIn(fit, prevMonth(m)), grew: rate ? grew(fit, m, rate) : null, often: often(fit, m), n, least: few[0][1] < last(few)[1] ? few[0][0] : null,
    body: body ? { now: body, was: last(hist.filter(x => x.d < body.d)) || null } : null, kid, rows: groups(L).map(g => ({ i: rate ? g.reduce((a, b) => rate(b) > rate(a) ? b : a) : last(g), n: g.length })) };
}
export function recapYear({ fit }, y, rate, rank) {
  const months = Array.from({ length: 12 }, (_, k) => daysIn(fit, `${y}-${String(k + 1).padStart(2, '0')}`)), L = list(fit).filter(i => i.d.startsWith(y)), max = Math.max(...months);
  return { y, months, total: months.reduce((a, b) => a + b, 0), max, top: max ? months.indexOf(max) + 1 : 0, best: rank && L.length ? L.map(i => ({ i, rank: rank(i) })).reduce((a, b) => b.rank <= a.rank ? b : a) : null, grew: rate ? grew(fit, y, rate) : null };
}
