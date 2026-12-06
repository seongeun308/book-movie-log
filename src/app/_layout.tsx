import {
  NotoSansKR_400Regular,
  NotoSansKR_500Medium,
  NotoSansKR_700Bold,
} from '@expo-google-fonts/noto-sans-kr';
import { NotoSerifKR_400Regular, NotoSerifKR_700Bold } from '@expo-google-fonts/noto-serif-kr';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SaveErrorToast } from '@/components/SaveErrorToast';
import { SessionProvider, useSession } from '@/queries/auth';
import { queryClient } from '@/queries/client';
import { prefetchSettings } from '@/queries/settings';
import { AppThemeProvider, useTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    NotoSansKR_400Regular,
    NotoSansKR_500Medium,
    NotoSansKR_700Bold,
    NotoSerifKR_400Regular,
    NotoSerifKR_700Bold,
  });

  if (!fontsLoaded && !fontError) return null;

  return (
    // 08 리스트 행 밀기(ReanimatedSwipeable)에 필요
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <AppThemeProvider>
            <Navigation />
            <SaveErrorToast />
          </AppThemeProvider>
        </SessionProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function Navigation() {
  const { scheme, colors } = useTheme();
  const { session, loading } = useSession();

  // 저장된 세션을 읽을 때까지 스플래시 유지 → 로그인 화면이 잠깐 비치지 않게
  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  // 상태 시트의 기본 날짜 등 설정을 먼저 받아 둠
  const userId = session?.user.id;
  useEffect(() => {
    if (userId) void prefetchSettings();
  }, [userId]);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.background,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      primary: colors.text,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {loading ? null : (
        <Stack screenOptions={{ headerShown: false }}>
          {/* 로그인 필수 (PLANNING) — 세션이 없으면 login 으로, 생기면 (tabs) 로 자동 이동 */}
          <Stack.Protected guard={!!session}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="dev/components"
              options={{ headerShown: true, title: '컴포넌트' }}
            />
            <Stack.Screen
              name="dev/list-sample"
              options={{ headerShown: true, headerBackButtonDisplayMode: 'minimal' }}
            />
            <Stack.Screen
              name="search"
              options={{
                presentation: 'modal',
                headerShown: true,
                headerTransparent: false,
                title: '기록 추가',
              }}
            />
            <Stack.Screen
              name="manual-add"
              options={{
                presentation: 'modal',
                headerShown: true,
                headerTransparent: false,
                title: '직접 등록',
              }}
            />
            <Stack.Screen
              name="work/[id]/index"
              options={{ headerShown: true, title: '', headerBackButtonDisplayMode: 'minimal' }}
            />
            {/* 04-1 · 04-2 · 19 · 20 · 18 설정 · 계정 삭제 · 정보 */}
            {[
              'work/[id]/reviews',
              'work/[id]/quotes',
              'reviews',
              'quotes',
              'settings/index',
              'settings/delete-account',
              'settings/about',
            ].map((name) => (
              <Stack.Screen
                key={name}
                name={name}
                options={{ headerShown: true, headerBackButtonDisplayMode: 'minimal' }}
              />
            ))}
            {/* 06 리뷰 작성 · 13 문장 카드 — 취소/저장 헤더가 있는 모달 */}
            {['review/[recordId]', 'quote/new'].map((name) => (
              <Stack.Screen
                key={name}
                name={name}
                options={{ presentation: 'modal', headerShown: true, headerTransparent: false }}
              />
            ))}
            <Stack.Screen
              name="sheets/new-round"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: 'fitToContents',
                sheetGrabberVisible: true,
                sheetCornerRadius: 16,
              }}
            />
            <Stack.Screen
              name="sheets/poster"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: [0.75, 1],
                sheetGrabberVisible: true,
                sheetCornerRadius: 16,
              }}
            />
            <Stack.Screen
              name="sheets/status"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: 'fitToContents',
                sheetGrabberVisible: true,
                sheetCornerRadius: 16,
              }}
            />
          </Stack.Protected>
          <Stack.Protected guard={!session}>
            <Stack.Screen name="login" />
          </Stack.Protected>
          <Stack.Screen name="auth/callback" />
        </Stack>
      )}
    </ThemeProvider>
  );
}
