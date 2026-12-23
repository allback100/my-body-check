# 얼굴을 찾고 또렷하게 하는 파일

사진에서 얼굴 점과 머리카락 자리를 찾는 [MediaPipe](https://github.com/google-ai-edge/mediapipe) 파일과, 작은 얼굴을 또렷하게 키우는 [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) 파일이에요. 얼굴 사진을 처음 등록할 때 한 번만 받아서 기기에 저장해 두고 써요. 사진은 기기 밖으로 나가지 않아요.

| 파일 | 내용 | 만든 방법 |
|---|---|---|
| `vision-0.10.14.wasm.gz` | 계산 프로그램 | npm `@mediapipe/tasks-vision` 0.10.14 의 `wasm/vision_wasm_internal.wasm` 을 gzip 으로 줄임 |
| `landmark-1.task.gz` | 얼굴 점 478개 찾기 | `face_landmarker.task`(float16, 1)에서 쓰지 않는 표정 모델(`face_blendshapes.tflite`)을 빼고 줄임 |
| `segment-1.tflite.gz` | 머리카락·살 자리 찾기 | `selfie_multiclass_256x256.tflite`(float32)의 가중치를 8비트로 바꾸고(ai-edge-quantizer, `weight_only_wi8_afp32`) 줄임 |
| `clear-1.bin.gz` | 작은 얼굴을 네 배로 또렷하게 키우기 | `realesr-general-x4v3.pth` 의 가중치를 내보내는 채널마다 8비트로 바꿔 한 파일로 묶고 줄임. 계산은 `src/clear.js` 가 직접 함([설명](../tools/clear/README.md)) |

- 원본 주소: `https://storage.googleapis.com/mediapipe-models/`, Real-ESRGAN 은 GitHub 의 배포 파일
- 이용 조건: MediaPipe 는 Apache License 2.0 ([전문](../licenses/mediapipe.txt)), Real-ESRGAN 은 BSD 3-Clause ([전문](../licenses/realesrgan.txt)). 위 표의 방법으로 원본을 고쳤어요.
- 파일을 바꾸면 이름의 번호를 올리고 `src/engine.js` 의 `FILES` 나 `CLEAR` 에 이름과 크기를 적어 주세요. 이름이 같으면 이미 받은 기기는 예전 파일을 계속 써요.
