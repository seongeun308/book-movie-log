import { Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { Text } from '@/components/Text';
import { Alert } from '@/lib/alert';
import { useIsWideWeb, type WebPressState } from '@/lib/responsive';
import {
  AuthCancelledError,
  isDevSampleSignInAvailable,
  useAppleSignInAvailable,
  useDevSampleSignIn,
  useSignIn,
  type AuthProvider,
} from '@/queries/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { palettes, radius, spacing } from '@/theme/tokens';

import { SocialButton } from './SocialButton';

/** 소개 그림은 테마와 상관없이 라이트 브랜드 색 (그라데이션 위라서) */
const brand = palettes.light;

const FEATURES = [
  { title: '한곳에 기록', body: '영화와 책을 같이 검색하고, 상태와 날짜·별점을 남겨요.' },
  { title: '서재처럼 모아 보기', body: '포스터 벽과 책장으로 지금까지의 기록을 한눈에.' },
  { title: '문장 카드', body: '마음에 남은 문장을 카드로 모아 두고 다시 꺼내 봐요.' },
];

const PROVIDERS: AuthProvider[] = ['kakao', 'google', 'apple'];

/**
 * W9 웹 랜딩 · 로그인 — 로그인 필수라 웹 첫 화면.
 * 넓은 화면: 왼쪽 절반 영화·책 그라데이션 + 소개, 오른쪽 절반 소셜 로그인. 좁으면 위아래로.
 * 네이버는 넣지 않음(SCREENS W9). 로그인은 Supabase OAuth 리다이렉트(repositories/authProviders.web).
 */
export function LoginScreen() {
  const { colors } = useTheme();
  const wide = useIsWideWeb();
  const signIn = useSignIn();
  // 웹 Apple 은 설정 전이라 꺼 둠 (repositories/authProviders.web)
  const appleAvailable = useAppleSignInAvailable();
  const pending = signIn.isPending ? signIn.variables : null;

  const start = (provider: AuthProvider) => {
    signIn.mutate(provider, {
      onError: (error) => {
        if (error instanceof AuthCancelledError) return;
        Alert.alert('로그인하지 못했어요', error.message || '잠시 후 다시 시도해 주세요.');
      },
    });
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.root, wide && styles.rootWide]}>
      <View style={[styles.hero, wide && styles.heroWide, heroBackground]}>
        <Text variant="heading" style={styles.onHero}>
          Book Movie Log
        </Text>
        <HeroArt />
        <View style={styles.heroTexts}>
          <Text role="heading" aria-level={1} style={[styles.headline, styles.onHero]}>
            {'보고 읽은 것을\n한곳에 기록해요'}
          </Text>
          <View style={styles.features}>
            {FEATURES.map((f) => (
              <View key={f.title} style={styles.feature}>
                <Text variant="bodyMedium" style={styles.onHero}>
                  {f.title}
                </Text>
                <Text style={styles.onHeroSoft}>{f.body}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <View style={[styles.panel, wide && styles.panelWide, { backgroundColor: colors.card }]}>
        <View style={styles.form}>
          <View style={styles.formHead}>
            <Text variant="title">시작하기</Text>
            <Text color="textSecondary">
              iPhone 앱과 같은 계정으로 로그인하면 기록을 함께 봐요.
            </Text>
          </View>
          <View style={styles.buttons}>
            {PROVIDERS.filter((p) => p !== 'apple' || appleAvailable).map((p) => (
              <SocialButton
                key={p}
                brand={p}
                onPress={() => start(p)}
                loading={pending === p}
                disabled={signIn.isPending}
              />
            ))}
          </View>
          {isDevSampleSignInAvailable && <DevSampleSignIn />}
          <Text variant="caption" color="textSecondary">
            계속하면 서비스 이용약관과 개인정보 처리방침에 동의하게 됩니다.
          </Text>

          <View style={[styles.install, { borderColor: colors.border }]}>
            {/* 앱 설치 QR 자리 — App Store 출시 뒤 실제 링크 QR 로 바꿈 */}
            <View
              accessibilityLabel="앱 설치 QR 자리"
              style={[styles.qr, { borderColor: colors.borderStrong }]}>
              <Text variant="small" color="textSecondary">
                QR
              </Text>
            </View>
            <View style={styles.installTexts}>
              <Text variant="bodyMedium">iPhone 앱도 있어요</Text>
              <Text variant="caption" color="textSecondary">
                출시 후 이 자리의 QR 코드로 설치할 수 있어요.
              </Text>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

/** 개발 모드 + 로컬 Supabase 에서만 — 소셜 로그인 없이 샘플 계정(npm run db:sample)으로 들어감 */
function DevSampleSignIn() {
  const { colors } = useTheme();
  const signIn = useDevSampleSignIn();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={signIn.isPending}
      onPress={() =>
        signIn.mutate(undefined, {
          onError: (error) => Alert.alert('샘플 계정으로 들어가지 못했어요', error.message),
        })
      }
      style={({ hovered }: WebPressState) => [
        styles.devSample,
        { borderColor: colors.borderStrong },
        hovered && { backgroundColor: colors.surface },
      ]}>
      <Text variant="bodyMedium">
        {signIn.isPending ? '들어가는 중…' : '샘플 계정으로 들어가기'}
      </Text>
      <Text variant="caption" color="textSecondary">
        개발용 · 로컬 Supabase 에서만 보여요
      </Text>
    </Pressable>
  );
}

/** 포스터 세 장 + 책등 — 실제 이미지 대신 토큰 색 도형 */
function HeroArt() {
  return (
    <View style={styles.art} aria-hidden>
      <View style={styles.posters}>
        <View style={[styles.poster, styles.posterLeft]} />
        <View style={[styles.poster, styles.posterMid]} />
        <View style={[styles.poster, styles.posterRight]} />
      </View>
      <View>
        <View style={styles.spines}>
          {SPINES.map((s, i) => (
            <View
              key={i}
              style={{ height: s.h, width: s.w, borderRadius: 3, backgroundColor: s.color }}
            />
          ))}
        </View>
        <View style={styles.shelf} />
      </View>
    </View>
  );
}

const SPINES = [
  { h: 112, w: 20, color: brand.card },
  { h: 96, w: 28, color: brand.bookText },
  { h: 124, w: 16, color: brand.surface },
  { h: 104, w: 24, color: brand.movie },
  { h: 118, w: 18, color: brand.card },
];

// 왼쪽 위(영화 슬레이트) → 오른쪽 아래(책 샌드) 135°, 글자가 놓이는 왼쪽을 살짝 어둡게 (흰 글자 대비)
const heroBackground = {
  backgroundImage: `linear-gradient(90deg, rgba(18,18,20,0.38) 0%, rgba(18,18,20,0.12) 70%, rgba(18,18,20,0) 100%), linear-gradient(135deg, ${brand.movie} 0%, ${brand.movie} 35%, ${brand.book} 100%)`,
} as ViewStyle;

const styles = StyleSheet.create({
  root: { flexGrow: 1 },
  rootWide: { flexDirection: 'row', minHeight: '100%' },
  hero: { padding: spacing.xxl, gap: spacing.xxl },
  heroWide: { flex: 1, padding: 64, justifyContent: 'space-between' },
  heroTexts: { gap: spacing.xl, maxWidth: 480 },
  headline: { fontFamily: 'NotoSansKR_700Bold', fontSize: 40, lineHeight: 54 },
  onHero: { color: '#FFFFFF' },
  onHeroSoft: { color: 'rgba(255,255,255,0.88)' },
  features: { gap: spacing.lg },
  feature: { gap: spacing.xxs },
  art: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xxl },
  posters: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  poster: {
    width: 84,
    height: 124,
    borderRadius: radius.cover,
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
  posterLeft: { backgroundColor: brand.movie, transform: [{ rotate: '-6deg' }] },
  posterMid: { backgroundColor: brand.book, marginBottom: spacing.xl },
  posterRight: { backgroundColor: brand.textSecondary, transform: [{ rotate: '6deg' }] },
  spines: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  shelf: { height: 4, borderRadius: 2, marginTop: 2, backgroundColor: 'rgba(255,255,255,0.7)' },
  panel: { padding: spacing.xxl, alignItems: 'center' },
  panelWide: { flex: 1, justifyContent: 'center' },
  form: { width: '100%', maxWidth: 380, gap: spacing.xl },
  formHead: { gap: spacing.sm },
  buttons: { gap: spacing.sm },
  devSample: {
    alignItems: 'center',
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.button,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  install: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingTop: spacing.xl,
    borderTopWidth: 1,
  },
  qr: {
    width: 72,
    height: 72,
    borderRadius: radius.button,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  installTexts: { flex: 1, gap: spacing.xxs },
});
