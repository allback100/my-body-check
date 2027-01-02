// 공유하려고 만든 파일(백업 json, 사진 jpg)을 앱 임시 폴더에서 지운다. 폴더와 다른 파일은 건드리지 않는다
// 공유 창이 닫힌 뒤에도 받는 앱이 아직 읽고 있을 수 있어서 만든 지 keep(1시간)이 안 된 것은 남긴다
export function clearShared(dir, keep = 36e5) {
  let list; try { list = dir.list() } catch { return }
  for (const f of list) if (/\.(json|jpe?g)$/i.test(f.uri)) try { if (!keep || !(Date.now() - f.modificationTime < keep)) f.delete() } catch {}
}
