/**
 * 앱 설정 (18 설정) — profiles.settings jsonb 에 저장해 기기끼리 같게.
 * 모르는 키·잘못된 값은 기본값으로. 테마는 기기마다 다를 수 있어 기기에만 저장 (ThemeProvider).
 */
import { DEFAULT_LIBRARY_DECOR, parseLibraryDecor, type LibraryDecor } from './decor';

export type DefaultDate = 'today' | 'none';

/** 앱을 새로 열 때 시작할 탭 (18 '앱 시작 화면') — 딥링크·알림으로 열면 그쪽이 먼저 */
export type StartTab = 'home' | 'records' | 'library' | 'stats';

export const START_TABS: readonly {
  value: StartTab;
  label: string;
  href: '/' | '/records' | '/library' | '/stats';
}[] = [
  { value: 'home', label: '홈', href: '/' },
  { value: 'records', label: '기록', href: '/records' },
  { value: 'library', label: '서재', href: '/library' },
  { value: 'stats', label: '통계', href: '/stats' },
];

const isStartTab = (v: unknown): v is StartTab => START_TABS.some((t) => t.value === v);

/**
 * 시작 탭으로 옮길 주소 — 앱이 홈('/')으로 열렸고 홈이 아닌 탭을 골랐을 때만.
 * 딥링크(다른 주소로 열림)나 알림을 눌러 연 경우는 null (그쪽이 먼저).
 */
export function startTabRedirect(
  tab: StartTab,
  openedPath: string,
  openedByNotification: boolean,
): StartTabHref | null {
  if (tab === 'home' || openedByNotification) return null;
  if (openedPath !== '/' && openedPath !== '') return null;
  return START_TABS.find((t) => t.value === tab)!.href;
}

export type StartTabHref = (typeof START_TABS)[number]['href'];

export type AppSettings = {
  /** 캘린더 '읽는 중' 기간 막대 (PLANNING §2.2 결정, 기본 끔) */
  progressBar: boolean;
  /** 상태를 바꿀 때 날짜 기본값 (기본 오늘, PLANNING §2.1) */
  defaultDate: DefaultDate;
  /** 21 서재 꾸미기 — 벽지 · 액자 · 책장 재질 */
  libraryDecor: LibraryDecor;
  /** 내보내기 이미지에 앱 이름 워터마크 (PLANNING §12 #9, 기본 켬) — 내보내기 화면에서 한 번씩 끌 수도 있음 */
  exportWatermark: boolean;
  /** 앱 시작 화면 (기본 홈) — iOS · Android 만. 웹은 주소가 곧 화면이라 쓰지 않음 */
  startTab: StartTab;
};

export const DEFAULT_SETTINGS: AppSettings = {
  progressBar: false,
  defaultDate: 'today',
  libraryDecor: DEFAULT_LIBRARY_DECOR,
  exportWatermark: true,
  startTab: 'home',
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
    startTab: isStartTab(o.startTab) ? o.startTab : DEFAULT_SETTINGS.startTab,
  };
}
