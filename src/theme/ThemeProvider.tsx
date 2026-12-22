import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

import { today } from '@/lib/date';
import { useSnowing } from '@/lib/useSnowing';

import { monthColor } from './monthColors';
import { palettes, type ColorScheme, type Palette } from './tokens';

/** 설정(18) "테마: 시스템/라이트/다크" */
export type ThemePreference = 'system' | ColorScheme;

const STORAGE_KEY = 'settings.theme';

type ThemeContextValue = {
  scheme: ColorScheme;
  colors: Palette;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((v) => {
      if (v === 'light' || v === 'dark' || v === 'system') setPreferenceState(v);
    });
  }, []);

  const setPreference = (p: ThemePreference) => {
    setPreferenceState(p);
    void AsyncStorage.setItem(STORAGE_KEY, p);
  };

  // 네이티브 UI(탭 바·시트·키보드)도 같은 테마를 따르게 앱 단위로 덮어씀
  useEffect(() => {
    if (Platform.OS !== 'web')
      Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  const scheme: ColorScheme =
    preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  // 웹 포커스 링(전역 CSS)도 앱에서 고른 테마 색을 따르게
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined')
      document.documentElement.style.setProperty('--focus-ring', palettes[scheme].accent);
  }, [scheme]);

  // 눈은 화면들 뒤에 깔림 → 내리는 동안 페이지 바탕을 비워 비치게 (바탕색은 _layout 의 WebShell 이 칠함)
  const snowing = useSnowing();
  const month = Number(today().slice(5, 7));
  const colors = useMemo<Palette>(
    () => ({
      ...palettes[scheme],
      pick: monthColor(month, scheme),
      ...(snowing && { page: 'transparent' }),
    }),
    [scheme, month, snowing],
  );

  return (
    <ThemeContext value={{ scheme, colors, preference, setPreference }}>{children}</ThemeContext>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = use(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside AppThemeProvider');
  return ctx;
}
