// W18 웹 문장 남기기 — 사진의 글자를 Google Cloud Vision 으로 인식해 줄(OcrResult)로 돌려줌.
// 무료 한도(월 1,000건) 안에서만: DB reserve_ocr_call 로 월 900건 · 사용자 하루 20건까지 예약한 뒤에만 호출.
// 사진은 저장하지 않음 — 요청 본문으로 받아 Vision 에 넘기고 끝. iOS 는 기기 안 Vision 을 써서 여기를 부르지 않음.
// 키(시크릿 GOOGLE_VISION_API_KEY)가 없으면 ocr_disabled → 화면은 "직접 입력"으로 안내.
import { adminClient } from '../_shared/clients.ts';
import { linesFromVision } from '../_shared/domain/ocr.ts';
import {
  OCR_MAX_IMAGE_BYTES,
  OCR_UNAVAILABLE_MESSAGE,
  type OcrQuotaCode,
} from '../_shared/domain/ocrQuota.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';

type Body = { image?: unknown };

const VISION_URL = 'https://vision.googleapis.com/v1/images:annotate';
/** base64 는 원래 바이트의 4/3 */
const MAX_BASE64_LENGTH = Math.ceil(OCR_MAX_IMAGE_BYTES / 3) * 4;

Deno.serve(
  handle(async (req, user) => {
    const key = Deno.env.get('GOOGLE_VISION_API_KEY');
    if (!key) throw new HttpError(403, 'ocr_disabled', OCR_UNAVAILABLE_MESSAGE.ocr_disabled);

    const { image } = await readBody<Body>(req);
    if (
      typeof image !== 'string' ||
      !image ||
      image.length > MAX_BASE64_LENGTH ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(image)
    ) {
      throw new HttpError(400, 'bad_request', '사진이 너무 크거나 형식이 올바르지 않아요.');
    }

    // 한 건 예약 — 상한을 넘으면 Vision 을 부르지 않음
    const { data: decision, error } = await adminClient().rpc('reserve_ocr_call', {
      p_user: user.id,
    });
    if (error) throw new Error(`reserve_ocr_call: ${error.message}`);
    if (decision !== 'ok') {
      const code = decision as Exclude<OcrQuotaCode, 'ok'>;
      throw new HttpError(429, code, OCR_UNAVAILABLE_MESSAGE[code]);
    }

    // 키는 URL 이 아니라 헤더로 — 오류 로그에 남지 않게
    const res = await fetch(VISION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key },
      body: JSON.stringify({
        requests: [
          {
            image: { content: image },
            features: [{ type: 'DOCUMENT_TEXT_DETECTION' }],
            imageContext: { languageHints: ['ko', 'en'] },
          },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    }).catch((e) => {
      console.warn('vision fetch', e);
      return null;
    });
    if (!res?.ok) {
      if (res) console.warn('vision', res.status);
      throw new HttpError(502, 'ocr_failed', OCR_UNAVAILABLE_MESSAGE.ocr_failed);
    }
    const result = linesFromVision(await res.json());
    if (!result) throw new HttpError(502, 'ocr_failed', OCR_UNAVAILABLE_MESSAGE.ocr_failed);
    return json(result);
  }),
);
