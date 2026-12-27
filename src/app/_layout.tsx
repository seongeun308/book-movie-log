import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useEffect, type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SaveErrorToast } from '@/components/SaveErrorToast';
import { Snowfall } from '@/components/Snowfall';
import { SyncToast } from '@/components/SyncStatus';
import { WebDialogHost } from '@/components/WebDialogHost';
import { WebTopBar } from '@/components/WebTopBar';
import {
  useNotificationRouting,
  useReminderScheduler,
} from '@/features/reminders/useReminderScheduler';
import { useStartTab } from '@/features/settings/useStartTab';
import '@/lib/webGlobalStyles';
import { isWeb, CONTENT_MAX_WIDTH } from '@/lib/responsive';
import { SessionProvider, useSession } from '@/queries/auth';
import { queryClient } from '@/queries/client';
import { prefetchSettings } from '@/queries/settings';
import { useSyncLifecycle } from '@/queries/sync';
import { AppThemeProvider, useTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync();

/**
 * 웹 배치 (SCREENS §5) — iOS·Android 는 아래 값을 쓰지 않음.
 * 스택 화면 본문은 1120px 가운데, 시트는 가운데 모달(components/ModalFrame)로 띄움.
 */
const WEB_PAGE = {
  contentStyle: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
} as const;
const WEB_FULL = { contentStyle: { width: '100%', maxWidth: '100%' } } as const;
type ScreenOptions = NonNullable<ComponentProps<typeof Stack.Screen>['options']>;

const WEB_MODAL: ScreenOptions = {
  presentation: 'transparentModal',
  animation: 'none',
  headerShown: false,
  contentStyle: { backgroundColor: 'transparent', maxWidth: '100%' },
};

/** 시트 라우트 옵션 — 웹이면 가운데 모달, 아니면 받은 formSheet 옵션 그대로 */
function sheet(native: ScreenOptions): ScreenOptions {
  return isWeb ? WEB_MODAL : native;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    // 기본 고딕 — 원티드 산스 1.0.3 (SIL OFL)
    WantedSans_400Regular: require('../../assets/fonts/WantedSans-Regular.otf'),
    WantedSans_500Medium: require('../../assets/fonts/WantedSans-Medium.otf'),
    WantedSans_700Bold: require('../../assets/fonts/WantedSans-Bold.otf'),
    // 명조 — 부크크 명조 (상업적 사용 가능 · 수정 금지, 원본 그대로)
    BookkMyungjo_Light: require('../../assets/fonts/BookkMyungjo_Light.ttf'),
    BookkMyungjo_Bold: require('../../assets/fonts/BookkMyungjo_Bold.ttf'),
    // 홈 달 포인트 문구 — 국민대 성곡 세리프 (CC BY-ND, 원본 그대로 · 저작권 표시는 정보 화면)
    KMU80SungkokSerif: require('../../assets/fonts/KMU80TTFSungkokSerif.ttf'),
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
            <SyncToast />
            <WebDialogHost />
          </AppThemeProvider>
        </SessionProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function Navigation() {
  const { scheme, colors } = useTheme();
  const { session, loading } = useSession();

  const userId = session?.user.id;
  // 18 앱 시작 화면 — 고른 탭으로 옮길 때까지 (최대 1.5초)
  const startReady = useStartTab(userId, loading);

  // 저장된 세션을 읽을 때까지 스플래시 유지 → 로그인 화면이 잠깐 비치지 않게
  useEffect(() => {
    if (!loading && startReady) SplashScreen.hideAsync();
  }, [loading, startReady]);

  // 18 알림 — 읽는 중인 책 리마인드 · 연말 리캡 예약, 알림을 누르면 그 화면으로 (기기만)
  useReminderScheduler(userId);
  useNotificationRouting(userId);

  // 상태 시트의 기본 날짜 등 설정을 먼저 받아 둠
  useEffect(() => {
    if (userId) void prefetchSettings();
  }, [userId]);
  // 26 오프라인 · 동기화 (기기만 — 웹은 온라인 직결)
  useSyncLifecycle(userId);

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.page,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      primary: colors.text,
    },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {/* 웹: 로그인 뒤 모든 페이지 위에 상단 가로 메뉴 — 메뉴 아래 남은 높이를 스택이 씀 */}
      <WebShell>
        {isWeb && session ? <WebTopBar /> : null}
        {loading ? null : (
          <Stack screenOptions={{ headerShown: false, ...(isWeb && WEB_PAGE) }}>
            {/* 로그인 필수 (PLANNING) — 세션이 없으면 login 으로, 생기면 (tabs) 로 자동 이동 */}
            <Stack.Protected guard={!!session}>
              {/* 웹 메뉴 화면은 AppTabs.web 이 본문 틀을 맡음 */}
              <Stack.Screen name="(tabs)" options={isWeb ? WEB_FULL : undefined} />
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
              {/* 03 검색 → 바코드로 찾기 (카메라) */}
              <Stack.Screen
                name="scan-barcode"
                options={{
                  presentation: 'fullScreenModal',
                  headerShown: true,
                  headerTransparent: false,
                }}
              />
              <Stack.Screen
                name="manual-add"
                options={{
                  presentation: 'modal',
                  headerShown: true,
                  headerTransparent: false,
                  title: '직접 등록',
                  // 웹 W20: 하단 고정 바가 화면 폭 전체, 본문 960px 은 화면이 직접
                  ...(isWeb && WEB_FULL),
                }}
              />
              <Stack.Screen
                name="work/[id]/index"
                options={{
                  headerShown: true,
                  title: '',
                  headerBackButtonDisplayMode: 'minimal',
                  // 웹 W3: 히어로 띠가 화면 폭 전체라 본문 틀은 화면이 직접 (PageContainer)
                  ...(isWeb && WEB_FULL),
                }}
              />
              {/* 28 · W21 영화 인물 상세 — 웹은 히어로 띠가 화면 폭 전체 (작품 상세와 같음) */}
              <Stack.Screen
                name="person/[id]"
                options={{
                  headerShown: true,
                  title: '',
                  headerBackButtonDisplayMode: 'minimal',
                  ...(isWeb && WEB_FULL),
                }}
              />
              {/* 28 · W21 2차 책 저자 상세 — id 는 전거번호(KAC…) 또는 이름 */}
              <Stack.Screen
                name="author/[id]"
                options={{
                  headerShown: true,
                  title: '',
                  headerBackButtonDisplayMode: 'minimal',
                  ...(isWeb && WEB_FULL),
                }}
              />
              {/* 04-1 · 04-2 · 19 · 20 · 찜한 작품 · 18 설정 · 계정 삭제 · 정보 */}
              {[
                'work/[id]/reviews',
                'work/[id]/quotes',
                'reviews',
                'quotes',
                'favorites',
                'settings/index',
                'settings/delete-account',
                'settings/about',
              ].map((name) => (
                <Stack.Screen
                  key={name}
                  name={name}
                  options={{
                    headerShown: true,
                    headerBackButtonDisplayMode: 'minimal',
                    // 웹 W14 · W15 · W8: 화면이 PageContainer 로 폭을 정하고 스크롤 막대는 창 가장자리에
                    ...(isWeb &&
                      ['reviews', 'quotes', 'favorites', 'settings/index'].includes(name) &&
                      WEB_FULL),
                  }}
                />
              ))}
              {/* 연말 리캡 — 넘겨 보는 요약 + 공유 이미지. 웹은 화면이 PageContainer 로 폭을 정함 */}
              <Stack.Screen
                name="recap"
                options={
                  isWeb
                    ? { headerShown: false, ...WEB_FULL }
                    : {
                        headerShown: true,
                        // 넘겨 보는 카드 안쪽 스크롤은 헤더 높이를 스스로 비키지 못함 — 헤더를 불투명하게
                        headerTransparent: false,
                        headerBackButtonDisplayMode: 'minimal',
                        title: '',
                      }
                }
              />
              {/* 06 리뷰 작성 — 취소/저장 헤더가 있는 모달. 웹 W13 은 화면 폭 전체 페이지(상단·하단 바를 화면이 그림) */}
              <Stack.Screen
                name="review/[recordId]"
                options={{
                  presentation: 'modal',
                  headerShown: true,
                  headerTransparent: false,
                  ...(isWeb && WEB_FULL),
                }}
              />
              {/* 21 서재 꾸미기 — 취소/적용 헤더가 있는 모달. 웹은 가운데 모달 */}
              <Stack.Screen
                name="decor"
                options={
                  isWeb
                    ? WEB_MODAL
                    : { presentation: 'modal', headerShown: true, headerTransparent: false }
                }
              />
              {/* 14 내보내기 — 닫기 헤더가 있는 모달. 웹 W19 는 가운데 880px 모달 */}
              <Stack.Screen
                name="export"
                options={
                  isWeb
                    ? WEB_MODAL
                    : { presentation: 'modal', headerShown: true, headerTransparent: false }
                }
              />
              {/* 13 문장 카드 — 취소/저장 헤더가 있는 모달. 웹은 가운데 모달 */}
              <Stack.Screen
                name="quote/new"
                options={
                  isWeb
                    ? WEB_MODAL
                    : { presentation: 'modal', headerShown: true, headerTransparent: false }
                }
              />
              {/* 13 문장 발췌(사진) — 줄을 끌어 고르므로 아래로 쓸어 닫지 않게 전체 화면. 웹 W18 은 화면 폭 전체 페이지 */}
              <Stack.Screen
                name="quote/scan"
                options={
                  isWeb
                    ? { headerShown: false, ...WEB_FULL }
                    : {
                        presentation: 'fullScreenModal',
                        headerShown: true,
                        headerTransparent: false,
                      }
                }
              />
              <Stack.Screen
                name="sheets/new-round"
                options={sheet({
                  presentation: 'formSheet',
                  sheetAllowedDetents: 'fitToContents',
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 16,
                })}
              />
              {/* 11 책장 길게 누르기 · W5 요약 카드 → 책등 색 */}
              <Stack.Screen
                name="sheets/spine"
                options={sheet({
                  presentation: 'formSheet',
                  sheetAllowedDetents: 'fitToContents',
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 16,
                })}
              />
              {/* 11 책등 사진 — 사진 위 틀을 끌어 맞추므로 전체 화면 */}
              <Stack.Screen
                name="spine-photo"
                options={
                  isWeb
                    ? { headerShown: false, ...WEB_FULL }
                    : { presentation: 'fullScreenModal', headerShown: false }
                }
              />
              {/* 12 쌓아보기 · W5 더미 누르기 → 그 더미의 책 목록 */}
              <Stack.Screen
                name="sheets/stack"
                options={sheet({
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.6, 1],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 16,
                })}
              />
              <Stack.Screen
                name="sheets/poster"
                options={sheet({
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.75, 1],
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 16,
                })}
              />
              {/* 17 · W7 · 23 → 올해 목표 */}
              <Stack.Screen
                name="sheets/goals"
                options={sheet({
                  presentation: 'formSheet',
                  sheetAllowedDetents: 'fitToContents',
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 16,
                })}
              />
              {/* 02 · 04 · W1 · W3 → 책 진행률 (현재 페이지) */}
              <Stack.Screen
                name="sheets/progress"
                options={sheet({
                  presentation: 'formSheet',
                  sheetAllowedDetents: 'fitToContents',
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 16,
                })}
              />
              <Stack.Screen
                name="sheets/status"
                options={sheet({
                  presentation: 'formSheet',
                  sheetAllowedDetents: 'fitToContents',
                  sheetGrabberVisible: true,
                  sheetCornerRadius: 16,
                })}
              />
            </Stack.Protected>
            <Stack.Protected guard={!session}>
              <Stack.Screen name="login" options={isWeb ? WEB_FULL : undefined} />
            </Stack.Protected>
            <Stack.Screen name="auth/callback" />
            {/* 이용약관 · 개인정보 처리방침 — 가드 밖: 로그인 전(01 · W9)에도, 스토어 등록 웹 URL 로도 열림 */}
            {['terms', 'privacy'].map((name) => (
              <Stack.Screen
                key={name}
                name={name}
                options={
                  isWeb ? WEB_FULL : { headerShown: true, headerBackButtonDisplayMode: 'minimal' }
                }
              />
            ))}
          </Stack>
        )}
      </WebShell>
    </ThemeProvider>
  );
}

/** 웹만 메뉴+스택을 세로로 묶는 틀. 네이티브는 트리를 그대로 둠 */
function WebShell({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  if (!isWeb) return <Fragment>{children}</Fragment>;
  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      {/* 맨 먼저 그려 모든 화면 뒤에 깔림 */}
      <Snowfall />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
