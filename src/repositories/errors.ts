import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { classifyPushError } from '@/domain/sync';

/** 화면에서 분기할 수 있는 오류 코드 (Edge Function 의 HttpError.code 와 같음) */
export type ApiErrorCode =
  | 'source_failed' // 외부 API 실패 (27)
  | 'source_unavailable' // 외부 API 키 없음
  | 'not_found'
  | 'bad_request'
  | 'network' // 기기 오프라인 등
  | 'internal'
  // 글자 인식 (13 · W18, domain/ocrQuota OcrUnavailableCode)
  | 'ocr_disabled' // 기기 · 웹 키 없음
  | 'ocr_failed'
  | 'month_full' // 웹 월 상한
  | 'day_full' // 웹 사용자 하루 상한
  | 'apple_mismatch'; // 계정 삭제: 재인증한 Apple ID 가 이 계정과 다름

export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** supabase.functions.invoke 오류 → ApiError */
export async function toApiError(error: unknown): Promise<ApiError> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await error.context.json()) as { code?: ApiErrorCode; message?: string };
      return new ApiError(body.code ?? 'internal', body.message ?? '요청을 처리하지 못했어요.');
    } catch {
      return new ApiError('internal', '요청을 처리하지 못했어요.');
    }
  }
  if (error instanceof FunctionsFetchError) {
    return new ApiError('network', '인터넷 연결을 확인해 주세요.');
  }
  return new ApiError('internal', error instanceof Error ? error.message : '알 수 없는 오류');
}

/** PostgREST · fetch 오류가 "서버에 닿지 못함"인지 (domain/sync classifyPushError 와 같은 판단) */
export function isNetworkError(error: { code?: string | null; message?: string | null }): boolean {
  return classifyPushError(error) === 'offline';
}

/** 온라인 전용 화면(통계 · 백업 등)을 오프라인에서 열었을 때 */
export function offlineOnlyError(): ApiError {
  return new ApiError('network', '인터넷에 연결되면 볼 수 있어요.');
}
