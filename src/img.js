// 앱 안의 그림. 빌드할 때 'img:이름' 이 실제 그림 데이터로 바뀐다(문자열을 그대로 써야 바뀜)
export const IMG = {
  legpress: 'img:legpress.webp', curl: 'img:curl.webp', deadlift: 'img:deadlift.webp', lat: 'img:lat.webp', chest: 'img:chest.webp', row: 'img:row.webp', pushdown: 'img:pushdown.webp', lp45: 'img:lp45.webp', legext: 'img:legext.webp', legcurl: 'img:legcurl.webp', gen: 'img:gen.webp', ath: 'img:ath.webp', upper: 'img:upper.webp', lower: 'img:lower.webp', cardio: 'img:cardio.webp',
  muscle: 'img:muscle.webp', fat: 'img:fat.webp', goal: 'img:goal.webp', moon: 'img:moon.webp', dumbbell: 'img:dumbbell.webp', pushup: 'img:pushup.webp', cake: 'img:cake.webp', heart: 'img:heart.webp', ruler: 'img:ruler.webp', family: 'img:family.webp', trophy: 'img:trophy.webp', bday: 'img:bday.webp', inbody: 'img:inbody.webp', scan: 'img:scan.webp', bench: 'img:bench.webp', squat: 'img:squat.webp', run: 'img:run.webp', walk: 'img:walk.webp', bike: 'img:bike.webp', spin: 'img:spin.webp', tread: 'img:tread.webp', trash: 'img:trash.webp', folder: 'img:folder.webp', compare: 'img:compare.webp', lock: 'img:lock.webp', export: 'img:export.webp', 'import': 'img:import.webp', size: 'img:size.webp', home: 'img:home.webp', update: 'img:update.webp', baby: 'img:baby.webp', measure: 'img:measure.webp', curve: 'img:curve.webp', sibs: 'img:sibs.webp', adult: 'img:adult.webp', parents: 'img:parents.webp', shoulder: 'img:shoulder.webp', balance: 'img:balance.webp', look: 'img:look.webp', face: 'img:face.webp', cards: 'img:cards.webp', people: 'img:people.webp', before: 'img:before.webp', hellom: 'img:hellom.webp', hellof: 'img:hellof.webp', logo: 'img:logo.webp',
};
// 키 재기 화면에 서는 사람들(남녀 × 나이 8단계, 엄마, 아빠)과 재는 판에 누운 아기
export const WHO = {
  km1: 'img:km1.webp', km3: 'img:km3.webp', km5: 'img:km5.webp', km8: 'img:km8.webp', km11: 'img:km11.webp', km14: 'img:km14.webp', km17: 'img:km17.webp', km19: 'img:km19.webp', kf1: 'img:kf1.webp', kf3: 'img:kf3.webp', kf5: 'img:kf5.webp', kf8: 'img:kf8.webp', kf11: 'img:kf11.webp', kf14: 'img:kf14.webp', kf17: 'img:kf17.webp', kf19: 'img:kf19.webp', mom: 'img:mom.webp', dad: 'img:dad.webp', lie: 'img:lie.webp',
};
const TONE = { legpress: 'lilac', curl: 'pink', deadlift: 'butter', lat: 'mint', chest: 'peach', row: 'sky', pushdown: 'lilac', lp45: 'pink', legext: 'mint', legcurl: 'butter', gen: 'butter', ath: 'lilac', upper: 'peach', lower: 'mint', cardio: 'pink', muscle: 'peach', fat: 'butter', goal: 'lilac', dumbbell: 'peach', pushup: 'sky', cake: 'lilac', heart: 'pink', bday: 'butter', moon: 'lilac', trophy: 'butter', ruler: 'sky', family: 'sky', inbody: 'sky', bench: 'peach', squat: 'butter', run: 'pink', walk: 'sky', bike: 'butter', spin: 'lilac', tread: 'lilac', folder: 'butter', lock: 'butter', size: 'sky', home: 'peach', curve: 'lilac', baby: 'sky', measure: 'sky', sibs: 'butter', adult: 'lilac', parents: 'pink', shoulder: 'sky', balance: 'butter', look: 'peach', face: 'butter', cards: 'pink', people: 'butter', before: 'sky', update: 'butter', compare: 'sky', scan: 'sky' };
// 꾸밈 그림이라 화면 읽기에서는 건너뛴다. ico: 파스텔 동그라미 위의 작은 그림, ill: 큰 그림
const FULL = ['gen', 'ath', 'upper', 'lower']; // 동그라미 끝까지 차는 그림
// 검은 기구가 있는 운동 그림. 어두운 화면에서는 뒤의 동그라미를 밝게 해서 묻히지 않게 한다
const SPORT = new Set(['bench', 'squat', 'legpress', 'shoulder', 'curl', 'deadlift', 'lat', 'chest', 'row', 'pushdown', 'lp45', 'legext', 'legcurl', 'tread', 'run', 'walk', 'bike', 'spin', 'pushup']);
export const ico = (n, cls = '') => `<span class="pic ${cls}${FULL.includes(n) ? ' full-c' : ''}${SPORT.has(n) ? ' sport' : ''}" style="--c:var(--p-${TONE[n]})" aria-hidden="true"><img src="${IMG[n]}" alt=""></span>`;
export const ill = (n, cls = '') => `<img class="ill ${cls}" src="${IMG[n]}" alt="" aria-hidden="true">`;
// 단추 안에 들어가는 아주 작은 그림
export const bi = n => `<img class="bi" src="${IMG[n]}" alt="" aria-hidden="true">`;

// 누르면 더 보이는 줄 끝의 꺾쇠
export const GO = '<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
