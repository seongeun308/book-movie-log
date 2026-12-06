/**
 * 앱 설정 (18 설정, M8에서 화면) — profiles.settings jsonb 에 저장해 기기끼리 같게.
 * 모르는 키·잘못된 값은 기본값으로.
 */
export type AppSettings = {
  /** 캘린더 '읽는 중' 기간 막대 (PLANNING §2.2 결정, 기본 끔) */
  progressBar: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = { progressBar: false };

export function parseSettings(raw: unknown): AppSettings {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    progressBar: typeof o.progressBar === 'boolean' ? o.progressBar : DEFAULT_SETTINGS.progressBar,
  };
}
