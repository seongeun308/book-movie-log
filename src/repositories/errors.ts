import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

/** 화면에서 분기할 수 있는 오류 코드 (Edge Function 의 HttpError.code 와 같음) */
export type ApiErrorCode =
  | 'source_failed' // 외부 API 실패 (27)
  | 'source_unavailable' // 외부 API 키 없음
  | 'not_found'
  | 'bad_request'
  | 'network' // 기기 오프라인 등
  | 'internal';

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
