# 내몸체크

내 몸을 다른 사람이 보듯 3D로 돌려 보고, 부위별 근육·지방과 체력, 아이 성장이 100명 중 몇 등쯤인지 알려주는 웹앱이에요.

**열기: https://allback100.github.io/my-body-check/**

화면마다 자세한 설명은 [앱설명.md](앱설명.md)에 있어요.

## 할 수 있는 것

- **내 몸**: 나이, 성별, 인바디 값을 넣으면 3D 몸이 만들어져요. 같은 키의 평균 몸과 나란히 볼 수 있어요. 왼팔, 오른팔, 몸통, 왼다리, 오른다리의 근육과 지방이 평균보다 많은지 적은지 보여줘요. 안쪽 메뉴는 요약, 부위별, 변화, 목표예요. 얼굴 사진을 등록하면 3D 몸에 내 얼굴을 입히고, 목표 체중과 체지방률을 정하면 지금 몸과 목표 몸을 나란히 보여줘요. 막대를 움직이면 지난 기록부터 목표까지 몸이 변하는 모습을 볼 수 있어요.
- **체력**: 기구 무게·횟수·세트, 러닝머신, 야외 달리기, 걷기, 자전거, 팔굽혀펴기 기록으로 같은 성별과 나이대에서 100명 중 몇 등인지 계산해요. 비교 집단을 일반과 운동선수 중에서 고를 수 있어요. 같은 운동을 다시 넣으면 지난번과 비교해 줘요.
- **아이 성장**: 0개월부터 만 18세 11개월까지, 개월별 키와 몸무게가 또래 100명 중 몇 등인지 보여줘요. 자 앞에 또래와 나란히 선 그림, 등수 변화와 성장 곡선, 또래와 견준 자란 양, 나이를 움직여 보는 예상 키가 있어요. 아이를 6명까지 넣고 형제자매의 곡선을 겹쳐 볼 수 있어요.
- **설정**: 화면색(기기 설정, 밝게, 어둡게), 글자 크기 4단계, 처음 보는 화면, 기록 백업과 불러오기. 글자와 버튼은 화면 크기에 맞춰 저절로 조절돼요.

입력한 값은 쓰는 기기의 브라우저에만 저장되고 어디로도 보내지 않아요.

## 고치고 올리기

앱은 `index.html` 파일 하나예요(`version.json`은 새 버전 알림에, `face/`는 사진에서 얼굴을 찾을 때만 써요). 바꾼 `index.html`을 [업로드 페이지](https://github.com/allback100/my-body-check/upload/main)에 올리면 1~2분 뒤 웹 주소에 반영돼요.

소스를 고칠 때:

```
npm install
node tools/serve.mjs      # http://localhost:5178 에서 미리보기
npm test                  # 계산 검사
node tools/build.mjs      # src → index.html
```

화면 검사(폭 × 글자 크기 × 화면색 조합, 설정, 무작위 누르기)는 `test/ui-check.js` 맨 위 설명대로 돌려요.

| 폴더 | 내용 |
|---|---|
| `src/calc.js` | 순위와 평균 계산 |
| `src/mesh.js`, `src/stage.js` | 3D 몸 모양과 화면 |
| `src/view-*.js` | 내 몸, 체력, 성장, 설정 화면 |
| `src/figure.js`, `src/grow-chart.js` | 아이 성장의 사람 그림과 그래프 |
| `src/face.js`, `src/engine.js` | 얼굴 사진 등록 화면, 사진에서 얼굴 점과 머리카락 찾기 |
| `src/photo.js`, `src/photo.worker.js` | 사진을 피부와 머리카락으로 나누고 색과 머릿결 읽기 |
| `src/clear.js`, `src/sharp.js`, `src/clear.worker.js` | 작은 사진 속 얼굴을 기기 안에서 또렷하게 키우기 |
| `src/head.js`, `src/hairfit.js` | 3D 머리를 내 얼굴과 머리 모양으로 바꾸기 |
| `src/fiber.js`, `src/strand.js` | 머릿결을 따라 머리카락 가닥을 심고 그리기 |
| `src/round.js` | 얼굴, 귀, 목의 각진 윤곽을 둥글게 |
| `src/wear.js`, `src/look.js` | 옷, 그늘, 기본 머리카락 |
| `src/ui.js` | 아래에서 올라오는 창 |
| `src/img.js`, `src/img/` | 화면에 쓰는 그림 |
| `tools/art/` | 원본 그림판과, 그림을 오려 화면 그림·앱 아이콘으로 만드는 도구 |
| `src/settings.js` | 화면색, 글자 크기, 시작 화면의 저장과 적용 |
| `src/data/` | 기준 자료 |
| `face/` | 얼굴을 찾고 또렷하게 하는 프로그램 네 개(약 10MB). 얼굴 사진을 처음 등록할 때 한 번만 받아요 ([설명](face/README.md)) |

## 알아 둘 점

- 등수는 기준 자료의 분포로 계산한 추정값이에요. 건강 상태를 진단하지 않아요.
- 부위별 평균은 한국인 전체 중간값을 인바디의 부위별 비율로 나눠 추정했어요.
- 벤치프레스를 뺀 기구는 환산한 추정값이에요. 심폐 기준은 미국 성인 자료예요.
- 팔굽혀펴기와 레그프레스 기준값은 원문 표를 직접 대조하지 못한 추정값이에요.

## 자료와 이용 조건

| 자료 | 쓰임 | 조건 |
|---|---|---|
| [질병관리청 2017 소아청소년 성장도표](https://knhanes.kdca.go.kr/knhanes/grtcht/main.do) | 성장 순위 | 공공누리 제2유형: 출처표시, **상업적 이용금지** |
| [질병관리청 국가건강정보포털, 성장 장애](https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6767) | 자라는 속도와 등수 알림 기준 | 참고 |
| [MSD 매뉴얼, 부모 키로 예상하는 키](https://www.msdmanuals.com/medical-calculators/heightpotential.htm) | 예상 키 범위(앞뒤 8.5cm) | 참고 |
| [한국인 제지방지수·체지방지수 기준값, Nutrients 2026](https://www.mdpi.com/2072-6643/18/8/1170) | 근육·지방 평균 | 논문 |
| [인바디 770 부위별 연구, Eur J Clin Nutr 2025](https://doi.org/10.1038/s41430-025-01664-4) | 부위별 비율 | 논문 |
| [부위별 근육·지방 분포, PLoS ONE 2017](https://doi.org/10.1371/journal.pone.0174180) | 부위별 흩어진 정도 | CC BY |
| [FRIEND 심폐체력 기준, Mayo Clin Proc 2022](https://doi.org/10.1016/j.mayocp.2021.08.020) | 일반 심폐 | 논문 |
| [지구력 선수 심폐 검사, PLoS ONE 2023](https://doi.org/10.1371/journal.pone.0280897) | 운동선수 심폐 | CC BY |
| 쿠퍼연구소 벤치프레스 기준표(ACE 배포) | 일반 근력 | 참고 |
| [OpenPowerlifting](https://www.openpowerlifting.org) | 운동선수 근력 | 공개 자료 |
| [MakeHuman](https://github.com/makehumancommunity/makehuman) 기본 몸 | 3D 모델 | CC0 |
| [MediaPipe](https://github.com/google-ai-edge/mediapipe) | 사진에서 얼굴 점과 머리카락 찾기(기기 안에서만) | Apache 2.0 ([전문](licenses/mediapipe.txt)) |
| [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | 작은 사진 속 얼굴을 또렷하게 키우기(기기 안에서만) | BSD 3-Clause ([전문](licenses/realesrgan.txt)) |
| [three.js](https://threejs.org) | 3D 그리기 | MIT ([전문](licenses/three.txt)) |

성장도표 조건 때문에 이 앱을 상업적으로 쓸 수 없어요. 광고나 유료 판매를 하려면 먼저 질병관리청에 허락을 받거나 성장 자료를 바꿔야 해요.

## 구글 플레이 비공개 테스트에 올리기

1. Actions의 **Android AAB (Play)**를 돌립니다.
2. 끝나면 실행 주소의 맨 끝 숫자를 **스토어 비공개 테스트에 올리기**의 `run`에 넣고, 출시 노트를 적고, `check`를 끄고 돌립니다. Secrets의 `PLAY_SERVICE_ACCOUNT`가 필요합니다.

운영 출시는 하지 않습니다. 도구의 시험은 `home-navi` 저장소의 `tests/play.test.js`에 있습니다.
