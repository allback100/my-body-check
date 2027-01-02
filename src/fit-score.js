// 운동 기록의 등수와 점수, 지난 기록과 견주기. 체력 화면, 기록 넣은 뒤 화면, 돌아보기가 같이 쓴다
import * as C from './calc.js';
import { S, n1, sameFit, cleanFit } from './state.js';

export const fitReady = () => S.me.age != null && S.me.kg != null && S.me.age >= 14;
export function rankFit(i, group) {
  const m = S.me, b = { sex: m.sex, age: m.age, bw: m.kg, group };
  if (i.k === 'lift') return C.liftRank({ ...b, ex: i.ex, kg: i.kg, reps: i.reps, sets: i.sets, spare: C.SPARE.find(s => s[0] === i.spare)[2] });
  if (i.k === 'pushup') return C.pushupRank({ ...b, reps: i.reps });
  return C.cardioRank({ ...b, type: i.type, km: i.km, min: i.min, incline: i.inc, watts: i.watts, effort: C.EFFORT.find(s => s[0] === i.effort)[2] });
}
// 같은 운동의 지난 기록(오래된 것부터)
/* 기록 하나를 d 날짜로 넣는다. 같은 운동은 가장 최근 기록 하나만 순위에 쓰고 나머지는 지난 기록에 둔다.
   지난 날짜로 넣었는데 더 최근 기록이 있으면 지난 기록으로만 들어간다(late) */
export function addFit(fit, o, d, late = false) {
  const now = cleanFit({ ...o, d }), j = fit.items.findIndex(i => sameFit(i, o));
  if (late && j >= 0 && fit.items[j].d > d) { fit.log.push(now); fit.log.sort((a, b) => (a.d || '').localeCompare(b.d || '')); return { now, was: null, j, late: true } }
  const was = j >= 0 ? fit.items.splice(j, 1)[0] : null; if (was) fit.log.push(was);
  fit.items.unshift(now); return { now, was, j };
}
// 방금 넣은 기록을 빼고 앞 기록을 제자리에 돌려놓는다. 이미 없으면 false
export function undoFit(fit, { now, was, j }) {
  const q = fit.log.indexOf(now); if (q >= 0) { fit.log.splice(q, 1); return true }
  const { items, log } = fit, k = items.indexOf(now); if (k < 0) return false; items.splice(k, 1);
  if (was) { items.splice(Math.min(j, items.length), 0, was); const p = log.lastIndexOf(was); if (p >= 0) log.splice(p, 1) }
  return true;
}
export const past = i => S.fit.log.filter(x => sameFit(x, i));
// 기록 하나를 숫자 하나로: [점수, 단위, 이름]. 클수록 좋다
export const score = (i, g) => { if (i.k === 'pushup') return [i.reps, '회', '횟수']; const r = rankFit(i, g); return i.k === 'lift' ? [r.rm, 'kg', '1회 최대'] : [r.vo2, '점', '심폐 점수'] };
export const isBest = (i, g) => { const L = past(i); return L.length > 0 && score(i, g)[0] > Math.max(...L.map(x => score(x, g)[0])) + .05 };
/* 앞 기록 p 에서 뒤 기록 i 로 무엇이 바뀌었는지. 점수가 오르면 오른 값을, 내리면 내린 값을 하나만 고른다. 점수가 같으면 하나만 바뀌었을 때 그 값을, 아니면 null
   돌려주는 값: { up, from, to, text } */
export function changed(p, i, g) {
  const [a, u, name] = score(p, g), [b] = score(i, g), top = b > a + .05 ? 1 : b < a - .05 ? -1 : 0;
  const F = i.k === 'lift' ? [['kg', 'kg', 1, '더 들었어요', '가볍게 들었어요'], ['reps', '회', 1, '더 했어요', '덜 했어요'], ['sets', '세트', 1, '더 했어요', '덜 했어요']] : i.k === 'pushup' ? [['reps', '회', 1, '더 했어요', '덜 했어요']]
    : [...(p.km && p.km === i.km && p.watts === i.watts ? [['min', '분', -1, '빨라졌어요', '더 걸렸어요']] : []), ['km', 'km', 1, '더 갔어요', '덜 갔어요'], ['watts', 'W', 1, '더 세게 탔어요', '약하게 탔어요']];
  const D = F.filter(([k]) => p[k] != null && i[k] != null && p[k] !== i[k]), dir = top || (D.length === 1 ? Math.sign(i[D[0][0]] - p[D[0][0]]) * D[0][2] : 0); if (!dir) return null;
  const f = F.find(([k, , s]) => p[k] != null && i[k] != null && (i[k] - p[k]) * s * dir > 0), out = (x, y, un, d, w) => ({ up: dir > 0, from: x, to: y, unit: un, text: `지난번보다 ${d}${un} ${w}` });
  return f ? out(n1(p[f[0]], 2), n1(i[f[0]], 2), f[1], n1(Math.abs(i[f[0]] - p[f[0]]), 2), f[dir > 0 ? 3 : 4]) : { ...out(n1(a), n1(b), u, n1(Math.abs(b - a)), dir > 0 ? '올랐어요' : '내려갔어요'), name };
}
