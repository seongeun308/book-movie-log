import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';

import {
  detectPageNumber,
  rangeText,
  selectableLines,
  type LineRange,
  type OcrLine,
} from '@/domain/ocr';
import { ApiError } from '@/queries/works';
import { useRecognizePhoto, type OcrPhoto } from '@/queries/ocr';

export type ScanStep = 'capture' | 'select' | 'edit';

/** 13 · W18 공용 — 사진 → 글자 인식 → 줄 범위 → 고른 문장 · 쪽 번호 */
export function useQuoteScan({
  onSelect,
}: {
  /** 범위를 고를 때마다 — 고른 문장과 (처음이면) 자동 인식한 쪽 번호 */
  onSelect: (text: string, page: number | null) => void;
}) {
  const recognize = useRecognizePhoto();
  const [photo, setPhoto] = useState<OcrPhoto | null>(null);
  const [range, setRange] = useState<LineRange | null>(null);

  const result = recognize.data;
  const lines: OcrLine[] = result ? selectableLines(result.lines) : [];
  const page = result ? (detectPageNumber(result.lines)?.page ?? null) : null;

  const start = (p: OcrPhoto) => {
    setPhoto(p);
    setRange(null);
    recognize.reset();
    recognize.mutate(p);
  };

  const reset = () => {
    setPhoto(null);
    setRange(null);
    recognize.reset();
  };

  const select = (r: LineRange) => {
    setRange(r);
    onSelect(rangeText(lines, r), page);
  };

  const pickFromLibrary = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const a = res.canceled ? null : res.assets[0];
    if (a) start({ uri: a.uri, width: a.width, height: a.height });
  };

  const error = recognize.error
    ? recognize.error instanceof ApiError
      ? recognize.error
      : new ApiError('ocr_failed', '사진에서 글자를 읽지 못했어요.')
    : null;

  const step: ScanStep = !photo ? 'capture' : range ? 'edit' : 'select';

  return {
    photo,
    /** 인식한 사진 크기 (방향 보정 후) — 없으면 고른 사진 크기 */
    size: result && result.width > 0 ? { width: result.width, height: result.height } : photo,
    lines,
    page,
    range,
    step,
    recognizing: recognize.isPending,
    recognized: !!result,
    error,
    /** 키 없음 · 한도 초과 · 기기 미지원 — "직접 입력"을 앞에 */
    unavailable:
      !!error && ['ocr_disabled', 'month_full', 'day_full'].includes(error.code as string),
    start,
    reset,
    select,
    pickFromLibrary,
  };
}

export type QuoteScan = ReturnType<typeof useQuoteScan>;

/** 우측 상단 "직접 입력" — 13 문장 카드 직접 입력으로 바꿔 엶 */
export function goManualQuote(workId: string, recordId: string | null) {
  router.replace({
    pathname: '/quote/new',
    params: { workId, ...(recordId ? { recordId } : {}) },
  });
}

export const SCAN_STEPS: { key: ScanStep; label: string }[] = [
  { key: 'capture', label: '촬영' },
  { key: 'select', label: '문장 선택' },
  { key: 'edit', label: '수정·저장' },
];
