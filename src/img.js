// 앱 안의 그림. 빌드할 때 'img:이름' 이 실제 그림 데이터로 바뀐다(문자열을 그대로 써야 바뀜)
export const IMG = {
  sheet: 'img:sheet.webp', muscle: 'img:muscle.webp', fat: 'img:fat.webp', scale: 'img:scale.webp', goal: 'img:goal.webp', chart: 'img:chart.webp', camera: 'img:camera.webp', dumbbell: 'img:dumbbell.webp', shoe: 'img:shoe.webp', pushup: 'img:pushup.webp', cake: 'img:cake.webp', heart: 'img:heart.webp', leg: 'img:leg.webp', cal: 'img:cal.webp', backup: 'img:backup.webp', moon: 'img:moon.webp', ruler: 'img:ruler.webp', family: 'img:family.webp', hello: 'img:hello.webp', trophy: 'img:trophy.webp', bike: 'img:bike.webp', logo: 'img:logo.webp',
};
// 키 재기 화면에 서는 사람들(남녀 × 나이 8단계, 엄마, 아빠)
export const WHO = {
  km1: 'img:km1.webp', km3: 'img:km3.webp', km5: 'img:km5.webp', km7: 'img:km7.webp', km9: 'img:km9.webp', km12: 'img:km12.webp', km15: 'img:km15.webp', km18: 'img:km18.webp', kf1: 'img:kf1.webp', kf3: 'img:kf3.webp', kf5: 'img:kf5.webp', kf7: 'img:kf7.webp', kf9: 'img:kf9.webp', kf12: 'img:kf12.webp', kf15: 'img:kf15.webp', kf18: 'img:kf18.webp', mom: 'img:mom.webp', dad: 'img:dad.webp',
};
const TONE = { sheet: 'mint', muscle: 'peach', fat: 'butter', scale: 'sky', goal: 'lilac', chart: 'pink', camera: 'mint', dumbbell: 'peach', shoe: 'butter', pushup: 'sky', cake: 'lilac', heart: 'pink', leg: 'mint', cal: 'butter', backup: 'sky', moon: 'peach', bike: 'mint', trophy: 'butter', ruler: 'mint', family: 'sky' };
// 꾸밈 그림이라 화면 읽기에서는 건너뛴다. ico: 파스텔 동그라미 위의 작은 그림, ill: 큰 그림
export const ico = (n, cls = '') => `<span class="pic ${cls}" style="--c:var(--p-${TONE[n]})" aria-hidden="true"><img src="${IMG[n]}" alt=""></span>`;
export const ill = (n, cls = '') => `<img class="ill ${cls}" src="${IMG[n]}" alt="" aria-hidden="true">`;
