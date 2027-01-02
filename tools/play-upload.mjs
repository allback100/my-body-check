// 구글 플레이 비공개 테스트(Alpha)에 AAB를 올린다. 운영 출시 트랙은 다루지 않는다.
// 쓰는 법: PLAY_SERVICE_ACCOUNT='<서비스 계정 키 JSON>' node tools/play-upload.mjs <앱.aab> <버전번호> <출시명> <출시노트 파일>
//   확인만: node tools/play-upload.mjs --check   (접속과 권한만 보고 아무것도 올리지 않음)
// 원본과 시험(tests/play.test.js)은 home-navi 저장소에 있다. 고치면 함께 고친다
import fs from 'node:fs';
import crypto from 'node:crypto';

const PKG = 'io.github.allback100.mybodycheck', TRACK = 'alpha';
const API = process.env.PLAY_API || 'https://androidpublisher.googleapis.com';
const EDITS = `/androidpublisher/v3/applications/${PKG}/edits`;
const die = m => { console.error('::error::' + m); process.exit(1); };

let key; try { key = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT || ''); } catch { die('Secret PLAY_SERVICE_ACCOUNT 에 서비스 계정 키(JSON 파일 내용 전체)를 넣어 주세요'); }
if (!key.client_email || !key.private_key) die('Secret PLAY_SERVICE_ACCOUNT 가 서비스 계정 키가 아니에요');

async function token() {
  const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  const aud = process.env.PLAY_TOKEN || 'https://oauth2.googleapis.com/token';
  const head = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud, iat: now, exp: now + 3600 });
  const jwt = head + '.' + crypto.sign('RSA-SHA256', Buffer.from(head), key.private_key).toString('base64url');
  const r = await fetch(aud, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) die('구글 로그인 실패: ' + (j.error_description || j.error || r.status));
  return j.access_token;
}

const auth = 'Bearer ' + await token();
async function call(method, path, body, type) {
  const r = await fetch(API + path, { method, headers: { authorization: auth, ...(body ? { 'content-type': type || 'application/json' } : {}) }, body: body && !type ? JSON.stringify(body) : body });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch {}
  return { ok: r.ok, status: r.status, j, why: j.error?.message || t.slice(0, 300) || String(r.status) };
}
const need = (r, what) => { if (!r.ok) die(`${what} 실패 (${r.status}): ${r.why}`); return r.j; };

const [file, code, name, noteFile] = process.argv.slice(2), check = file === '--check';
if (!check) {
  if (!file || !fs.existsSync(file)) die('올릴 파일이 없어요');
  if (!/^\d+$/.test(code || '')) die('버전 번호가 숫자가 아니에요');
}
const notes = !check && noteFile ? fs.readFileSync(noteFile, 'utf8').trim() : '';
if (!check && (!notes || [...notes].length > 500)) die('출시 노트는 1~500자여야 해요');

const id = need(await call('POST', EDITS, {}), '편집 시작(앱 권한 확인)').id;
const now = await call('GET', `${EDITS}/${id}/tracks/${TRACK}`);
need(now, '비공개 테스트 트랙 읽기');
console.log('지금 비공개 테스트:', (now.j.releases || []).map(r => `${r.name || '?'} [${(r.versionCodes || []).join(',')}] ${r.status}`).join(' / ') || '없음');
// 올리면 앞 초안은 사라진다. 실행 기록은 여럿이 볼 수 있어 글 내용은 적지 않는다
for (const r of now.j.releases || []) if (r.status === 'draft') console.log(`초안(${r.name || '?'}): 적힌 글 ${(r.releaseNotes || []).some(n => n.text) ? '있음. 올리면 이 초안은 사라져요' : '없음'}`);
if (check) { await call('DELETE', `${EDITS}/${id}`); console.log('✓ 접속과 권한 확인. 아무것도 올리지 않았어요'); process.exit(0); }

const top = Math.max(0, ...(now.j.releases || []).flatMap(r => (r.versionCodes || []).map(Number)));
if (+code < top) die(`지금 비공개 테스트(${top})보다 낮은 버전(${code})은 올리지 않아요`);
const have = need(await call('GET', `${EDITS}/${id}/bundles`), '올라가 있는 파일 목록').bundles || [];
const same = have.find(b => b.versionCode === +code);
if (same) {
  if (same.sha256 !== crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')) die(`버전 ${code}로 다른 파일이 이미 올라가 있어요. versionCode를 올려 새로 만들어 주세요`);
  console.log(`버전 ${code} 파일은 이미 올라가 있어서 다시 올리지 않아요`);
} else {
  const up = need(await call('POST', `/upload${EDITS}/${id}/bundles?uploadType=media`, fs.readFileSync(file), 'application/octet-stream'), '파일 올리기');
  if (up.versionCode !== +code) die(`파일의 버전 번호(${up.versionCode})가 예상(${code})과 달라요`);
}
need(await call('PUT', `${EDITS}/${id}/tracks/${TRACK}`, { track: TRACK, releases: [{ name, versionCodes: [code], status: 'completed', releaseNotes: [{ language: 'ko-KR', text: notes }] }] }), '비공개 테스트에 넣기');
let done = await call('POST', `${EDITS}/${id}:commit`);
if (!done.ok && /changesNotSentForReview/.test(done.why)) {
  done = await call('POST', `${EDITS}/${id}:commit?changesNotSentForReview=true`);
  need(done, '저장');
  console.log('::warning::저장은 했지만 검토 전송은 Play Console의 "게시 개요"에서 직접 눌러야 해요');
} else { need(done, '저장'); }
console.log(`✓ 비공개 테스트에 ${name} (버전 ${code}) 를 올렸어요`);
