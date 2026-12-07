/**
 * 앱 설정 (18 설정) — profiles.settings jsonb 에 저장해 기기끼리 같게.
 * 모르는 키·잘못된 값은 기본값으로. 테마는 기기마다 다를 수 있어 기기에만 저장 (ThemeProvider).
 */
import { DEFAULT_LIBRARY_DECOR, parseLibraryDecor, type LibraryDecor } from './decor';

export type DefaultDate = 'today' | 'none';

export type AppSettings = {
  /** 캘린더 '읽는 중' 기간 막대 (PLANNING §2.2 결정, 기본 끔) */
  progressBar: boolean;
  /** 상태를 바꿀 때 날짜 기본값 (기본 오늘, PLANNING §2.1) */
  defaultDate: DefaultDate;
  /** 21 서재 꾸미기 — 벽지 · 액자 · 책장 재질 */
  libraryDecor: LibraryDecor;
  /** 내보내기 이미지에 앱 이름 워터마크 (PLANNING §12 #9, 기본 켬) — 내보내기 화면에서 한 번씩 끌 수도 있음 */
  exportWatermark: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
  progressBar: false,
  defaultDate: 'today',
  libraryDecor: DEFAULT_LIBRARY_DECOR,
  exportWatermark: true,
};

export function parseSettings(raw: unknown): AppSettings {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    progressBar: typeof o.progressBar === 'boolean' ? o.progressBar : DEFAULT_SETTINGS.progressBar,
    defaultDate:
      o.defaultDate === 'today' || o.defaultDate === 'none'
        ? o.defaultDate
        : DEFAULT_SETTINGS.defaultDate,
    libraryDecor: parseLibraryDecor(o.libraryDecor),
    exportWatermark:
      typeof o.exportWatermark === 'boolean' ? o.exportWatermark : DEFAULT_SETTINGS.exportWatermark,
  };
}
