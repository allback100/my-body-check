# 얼굴을 또렷하게 키우는 계산 코드

`clear.ts` 는 3×3 합성곱 하나를 SIMD 로 빠르게 계산하는 [AssemblyScript](https://www.assemblyscript.org) 코드예요. 고치면 아래처럼 다시 만들어 `src/data/clear-wasm.js` 에 글자(base64)로 넣어요.

```
npx -y -p assemblyscript@0.28 asc tools/clear/clear.ts -O3 --runtime stub --noAssert --enable simd --initialMemory 1 -o clear.wasm
npx -y -p assemblyscript@0.28 asc tools/clear/clear.ts -O3 --runtime stub --noAssert --enable simd --enable relaxed-simd --initialMemory 1 -o clear-fast.wasm
```

`face/clear-1.bin.gz` 는 Real-ESRGAN `realesr-general-x4v3.pth` 의 가중치를 출력 채널마다 8비트로 줄여 한 파일로 묶은 것이에요. 파일 모양은 `src/clear.js` 의 `parse` 에 적혀 있어요.
