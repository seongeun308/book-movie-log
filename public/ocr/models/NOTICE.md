# 글자 인식 모델 (웹 W18)

브라우저 안 글자 인식(`src/repositories/ocr.web.ts`)에 쓰는 PaddleOCR PP-OCRv5 모델. 내용은 고치지 않고 그대로 둠.

| 파일 | 출처 | sha256 |
| --- | --- | --- |
| `det.onnx` | https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_det_onnx (`inference.onnx`) | `a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d` |
| `rec.onnx` | https://huggingface.co/PaddlePaddle/korean_PP-OCRv5_mobile_rec_onnx (`inference.onnx`) | `92f0b7785e64fc9090106a241cf4c1eb97472824558272751b88a2a4476d3a08` |
| `rec-dict.json` | 위 인식 모델 `inference.yml` 의 `PostProcess.character_dict` 를 JSON 배열로 옮김 (11,945자) | — |

- 라이선스: Apache License 2.0 (PaddlePaddle / PaddleOCR, https://github.com/PaddlePaddle/PaddleOCR)
- 앞뒤 처리 값(입력 크기 · 정규화 · DB 후처리 · CTC)은 각 `inference.yml` 을 `src/domain/paddleOcr.ts` 로 옮겨 둠.
  모델을 바꾸면 그 값도 함께 확인.

실행기(onnxruntime-web, MIT)는 저장소에 두지 않음 — `npm install` 때 `scripts/copy-ort.mjs` 가
`node_modules/onnxruntime-web/dist` 에서 `public/ocr/ort/` 로 복사.
