// Actions가 빌드할 때마다 versionCode를 올려서, 새 APK가 예전 앱 위에 업데이트로 설치되게 한다
module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, versionCode: Number(process.env.VERSION_CODE) || config.android.versionCode },
});
