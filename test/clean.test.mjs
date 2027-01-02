import test from 'node:test';
import assert from 'node:assert/strict';
import { clearShared } from '../android-app/clean.js';

test('공유하고 남은 백업과 사진만 지우고, 방금 공유한 것은 모두 지우기 때만 지운다', () => {
  const old = Date.now() - 2 * 36e5; let gone = [];
  const f = (uri, modificationTime = old, bad) => ({ uri, modificationTime, delete() { if (bad) throw new Error('막힘'); gone.push(uri) } });
  const dir = { list: () => [f('file:///c/%EB%82%B4-1.json', old, true), f('file:///c/%EB%82%B4-2.json'), f('file:///c/photo.JPG'), f('file:///c/new.jpg', Date.now()), f('file:///c/WebView/'), f('file:///c/a.json/'), f('file:///c/other.db')] };
  clearShared(dir); assert.deepEqual(gone, ['file:///c/%EB%82%B4-2.json', 'file:///c/photo.JPG']);
  gone = []; clearShared(dir, 0); assert.deepEqual(gone, ['file:///c/%EB%82%B4-2.json', 'file:///c/photo.JPG', 'file:///c/new.jpg']);
  clearShared({ list() { throw new Error('폴더 없음') } });
});
