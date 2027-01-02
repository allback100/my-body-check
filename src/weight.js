// 날마다 잰 체중: 일주일 평균과 지난주와의 차이. 화면은 view-weight.js
import { addDays } from './state.js';

// 인바디로 잰 체중과 체중만 넣은 값을 날짜순으로 모은다. 같은 날이면 체중만 넣은 값을 쓴다
export function weights({ hist, wt }) {
  const M = new Map(hist.map(x => [x.d, { d: x.d, kg: x.kg, body: true }])); for (const x of wt) M.set(x.d, { ...x, body: false });
  return [...M.values()].sort((a, b) => a.d < b.d ? -1 : 1);
}
const mean = L => L.length ? L.reduce((a, x) => a + x.kg, 0) / L.length : null;
/* odd: 일주일 안에 체중이 10% 넘게 벌어졌을 때의 [가장 작은 값, 가장 큰 값]. 잘못 넣었을 가능성이 크다 */
/* 오늘까지 이레(days)와 그 앞 이레. diff: 두 평균의 차이. 하루 값은 많이 오르내려서 두 쪽 다 두 번 넘게 쟀을 때만 견준다 */
export function weekWt(o, now) {
  const L = weights(o), from = addDays(now, -6), was = addDays(now, -13), a = L.filter(x => x.d >= from && x.d <= now), b = L.filter(x => x.d >= was && x.d < from), avg = mean(a), old = mean(b), two = L.filter(x => x.d >= was && x.d <= now), odd = two.flatMap((x, i) => two.slice(i + 1).filter(y => y.d <= addDays(x.d, 7)).map(y => [Math.min(x.kg, y.kg), Math.max(x.kg, y.kg)])).filter(([p, q]) => q > p * 1.1).sort((p, q) => q[1] / q[0] - p[1] / p[0])[0] || null;
  return { days: Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i); return { d, kg: a.find(x => x.d === d)?.kg ?? null } }), n: a.length, avg, old, diff: a.length > 1 && b.length > 1 ? avg - old : null, odd };
}
