// 앱 안의 그림. 빌드할 때 'img:이름' 이 실제 그림 데이터로 바뀐다(문자열을 그대로 써야 바뀜)
export const IMG = {
  muscle: 'img:muscle.webp', fat: 'img:fat.webp', chart: 'img:chart.webp', sync: 'img:sync.webp', scale: 'img:scale.webp',
  clip: 'img:clip.webp', gear: 'img:gear.webp', boy: 'img:boy.webp', graph: 'img:graph.webp', kid: 'img:kid.webp', logo: 'img:logo.webp',
};
// 꾸밈 그림이라 화면 읽기에서는 건너뛴다
export const ico = n => `<img class="hi" src="${IMG[n]}" alt="" aria-hidden="true">`;
export const ill = (n, cls = '') => `<img class="ill ${cls}" src="${IMG[n]}" alt="" aria-hidden="true" loading="lazy">`;
