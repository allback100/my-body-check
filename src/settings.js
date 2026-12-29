// 화면 설정(화면색, 글자 크기, 시작 화면). 첫 화면이 번쩍이지 않게 <head> 안에서 먼저 실행된다.
// 기록과 다른 열쇠에 저장해서, 기록을 지워도 남는다.
(() => {
  const KEY = 'my-body-check-settings-v1';
  const OPT = {
    theme: [['device', '기기 설정'], ['light', '밝게'], ['dark', '어둡게']],
    text: [['s', '작게', .9], ['m', '보통', 1], ['l', '크게', 1.15], ['xl', '아주 크게', 1.3]],
    start: [['last', '마지막 화면'], ['body', '내 몸'], ['fit', '체력'], ['grow', '아이 성장']],
  };
  const DEF = { theme: 'device', text: 'm', start: 'last' };
  const BAR = { light: '#eaf1ee', dark: '#0f1715' }; // 폰 상단 바 색 = style.css 의 --top
  const mq = matchMedia('(prefers-color-scheme: dark)'), root = document.documentElement;
  if (window.ReactNativeWebView) root.classList.add('inapp');

  // 저장된 값이 이상하면 기본값을 쓴다
  const clean = s => Object.fromEntries(Object.keys(DEF).map(k => [k, OPT[k].some(o => o[0] === s?.[k]) ? s[k] : DEF[k]]));
  const parse = t => { try { return clean(JSON.parse(t)) } catch { return clean() } };
  let S;
  try { S = parse(localStorage.getItem(KEY)) } catch { S = clean() }

  const shown = () => S.theme === 'device' ? (mq.matches ? 'dark' : 'light') : S.theme;
  function apply() {
    const t = shown();
    root.dataset.theme = t; root.dataset.text = S.text;
    root.style.setProperty('--fs', OPT.text.find(o => o[0] === S.text)[2]);
    document.querySelector('meta[name=theme-color]').content = BAR[t];
    dispatchEvent(new CustomEvent('settingschange')); // 3D 와 성장 곡선은 이 신호를 받아 다시 그린다
  }
  function set(k, v) { S = clean({ ...S, [k]: v }); try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { /* 저장이 막혀도 이번에는 적용된다 */ } apply() }
  const follow = () => { if (S.theme === 'device') apply() };
  mq.addEventListener ? mq.addEventListener('change', follow) : mq.addListener(follow);
  addEventListener('storage', e => { if (e.key === KEY) { S = parse(e.newValue); apply() } });
  apply();
  window.AppSettings = { OPT, get: () => ({ ...S, shown: shown() }), set };
})();
