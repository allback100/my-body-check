// 내몸체크 안드로이드 앱: 웹 주소의 앱을 전체 화면으로 보여 주는 껍데기.
// 웹(index.html)을 고쳐 GitHub에 올리면 앱도 바로 바뀐다. 이 파일이나 app.json을 바꿀 때만 새로 빌드한다.
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { clearShared } from './clean';

const HOME = 'https://allback100.github.io/my-body-check/';
const LIGHT = '#eaf1ee'; // 웹의 바탕색과 같게(처음 켤 때)

// 웹의 화면색(theme-color)이 바뀌면 앱의 위쪽 막대 색도 맞춘다
const WATCH_THEME = `(function(){
  function send(){var m=document.querySelector('meta[name=theme-color]');
    if(m&&window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify({type:'theme',color:m.content}))}
  addEventListener('settingschange',send);send();
})();true;`;

// '#123' 또는 '#112233' 색이 어두운지
function isDark(hex) {
  let h = String(hex || '').replace('#', '');
  if (h.length === 3) h = h.replace(/./g, c => c + c);
  if (!/^[0-9a-f]{6}$/i.test(h)) return false;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 < 128;
}

// 웹에서 받은 내용을 파일로 만들어 공유 창을 연다(백업 파일, 겹쳐 본 사진)
async function shareFile(name, data, { mimeType, base64, title }) {
  const safe = String(name || 'file').replace(/[\\/:*?"<>|]/g, '_');
  clearShared(Paths.cache);
  const file = new File(Paths.cache, safe);
  if (file.exists) file.delete();
  file.create();
  await file.write(String(data), base64 ? { encoding: 'base64' } : undefined);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: title });
}

function Main() {
  const web = useRef(null);
  const back = useRef(false);
  const [color, setColor] = useState(LIGHT);
  // 카메라 권한을 막아 두어야 사진 고르기 창에 카메라가 같이 나온다(app.json blockedPermissions)
  const [offline, setOffline] = useState(false); // 인터넷이 없으면 저장해 둔 화면으로 연다
  const [failed, setFailed] = useState(false);
  const [key, setKey] = useState(0);

  useEffect(() => clearShared(Paths.cache), []); // 지난번에 공유하고 남은 파일

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (back.current && web.current) { web.current.goBack(); return true }
      return false;
    });
    return () => sub.remove();
  }, []);

  const onMessage = useCallback(async e => {
    let m; try { m = JSON.parse(e.nativeEvent.data) } catch { return }
    if (m?.type === 'theme' && typeof m.color === 'string') setColor(m.color);
    if (m?.type === 'wipe') clearShared(Paths.cache, 0); // 웹에서 '모두 지우기'를 했을 때
    if (m?.type === 'backup') {
      try { await shareFile(m.name || 'backup.json', m.text, { mimeType: 'application/json', title: '백업 파일 저장하기' }) }
      catch { web.current?.injectJavaScript(`window.appToast&&appToast('백업 파일을 저장하지 못했어요');true;`) }
    }
    if (m?.type === 'image' && typeof m.data === 'string') {
      try { await shareFile(m.name || 'photo.jpg', m.data.replace(/^data:[^,]*,/, ''), { mimeType: 'image/jpeg', base64: true, title: '사진 저장하기' }) }
      catch { web.current?.injectJavaScript(`window.appToast&&appToast('사진을 저장하지 못했어요');true;`) }
    }
  }, []);

  // 앱 주소 밖의 링크(자료 출처 등)는 휴대폰 브라우저로 연다
  const inApp = url => url.startsWith(HOME) || url.startsWith('about:') || url.startsWith('blob:') || url.startsWith('data:');
  const openOutside = url => { Linking.openURL(url).catch(() => {}); };

  const retry = () => { setFailed(false); setOffline(false); setKey(k => k + 1) };

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: color }]} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar style={isDark(color) ? 'light' : 'dark'} />
      {failed ? (
        <View style={styles.center}>
          <Text style={styles.title}>화면을 열지 못했어요</Text>
          <Text style={styles.sub}>처음 한 번은 인터넷이 연결되어 있어야 해요.{'\n'}와이파이나 데이터를 켠 뒤 다시 눌러 주세요.</Text>
          <Pressable style={styles.btn} onPress={retry}><Text style={styles.btnText}>다시 열기</Text></Pressable>
        </View>
      ) : (
        <WebView
          key={key}
          ref={web}
          source={{ uri: HOME }}
          style={[styles.fill, { backgroundColor: color }]}
          textZoom={100}
          cacheEnabled
          cacheMode={offline ? 'LOAD_CACHE_ONLY' : 'LOAD_DEFAULT'}
          domStorageEnabled
          javaScriptEnabled
          allowFileAccess={false}
          setSupportMultipleWindows
          injectedJavaScript={WATCH_THEME}
          onMessage={onMessage}
          onNavigationStateChange={s => { back.current = s.canGoBack }}
          onShouldStartLoadWithRequest={r => { if (inApp(r.url)) return true; openOutside(r.url); return false }}
          onOpenWindow={e => openOutside(e.nativeEvent.targetUrl)}
          onError={() => { if (!offline) { setOffline(true); setKey(k => k + 1) } else setFailed(true) }}
          onRenderProcessGone={() => setKey(k => k + 1)}
        />
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 20, fontWeight: '700', color: '#1d2a33', marginBottom: 12 },
  sub: { fontSize: 16, lineHeight: 24, color: '#40505c', textAlign: 'center', marginBottom: 24 },
  btn: { minHeight: 48, paddingHorizontal: 28, borderRadius: 12, backgroundColor: '#1b7a58', justifyContent: 'center' },
  btnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
