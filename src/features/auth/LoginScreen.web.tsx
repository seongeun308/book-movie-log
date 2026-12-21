import { ScrollView, StyleSheet, View, type TextStyle, type ViewStyle } from 'react-native';

import { Reveal } from '@/components/motion/Reveal';
import { Text } from '@/components/Text';
import { Alert } from '@/lib/alert';
import { useIsWideWeb } from '@/lib/responsive';
import {
  AuthCancelledError,
  isDevSampleSignInAvailable,
  useAppleSignInAvailable,
  useSignIn,
  type AuthProvider,
} from '@/queries/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { stagger } from '@/theme/motion';
import { fonts, palettes, radius, spacing } from '@/theme/tokens';

import { DevSampleSignIn } from './DevSampleSignIn';
import { LandingScene, StageIn } from './LandingScene';
import { LegalConsentNote } from './LegalConsentNote';
import { SocialButton } from './SocialButton';

/** 장면은 테마와 상관없이 라이트 브랜드 색 (어두운 그라데이션 위라서) */
const brand = palettes.light;

const FEATURES = [
  { title: '한곳에 기록', body: '영화와 책을 같이 검색하고, 상태와 날짜·별점을 남겨요.' },
  { title: '서재처럼 모아 보기', body: '포스터 벽과 책장으로 지금까지의 기록을 한눈에.' },
  { title: '문장 카드', body: '마음에 남은 문장을 카드로 모아 두고 다시 꺼내 봐요.' },
];

const PROVIDERS: AuthProvider[] = ['kakao', 'google', 'apple'];

/**
 * W9 웹 랜딩 · 로그인 — 로그인 필수라 웹 첫 화면.
 * 넓은 화면: 왼쪽 절반은 장면(흐르는 추상 표지 줄 + 큰 명조 문구), 오른쪽 절반 소셜 로그인. 좁으면 위아래로.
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
        <Text variant="heading" style={[styles.onHero, styles.heroPad]}>
          Book Movie Log
        </Text>
        <LandingScene compact={!wide} />
        <StageIn index={stagger.max / 2}>
          <View style={[styles.heroTexts, styles.heroPad]}>
            <Text
              role="heading"
              aria-level={1}
              style={[styles.headline, wide && styles.headlineWide, styles.onHero]}>
              {'보고 읽은 것을\n한곳에 기록해요'}
            </Text>
            {wide ? (
              <View style={styles.features}>
                {FEATURES.map((f) => (
                  <View key={f.title} style={styles.feature}>
                    <Text variant="bodyMedium" style={styles.onHero}>
                      {f.title}
                    </Text>
                    <Text variant="caption" style={styles.onHeroSoft}>
                      {f.body}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              // 좁은 화면은 로그인 버튼이 빨리 보이게 제목만 한 줄로
              <Text variant="caption" style={styles.onHeroSoft}>
                {FEATURES.map((f) => f.title).join(' · ')}
              </Text>
            )}
          </View>
        </StageIn>
      </View>

      <View style={[styles.panel, wide && styles.panelWide, { backgroundColor: colors.card }]}>
        <Reveal index={stagger.max} style={styles.form}>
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
          <LegalConsentNote />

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
        </Reveal>
      </View>
    </ScrollView>
  );
}

// 영화(슬레이트) → 책(샌드) 흐름은 남기되 장면이 서는 위쪽과 글자가 놓이는 아래쪽을 어둡게 눌러 표지 색이 앞에 나오게
const heroBackground = {
  backgroundImage: `linear-gradient(180deg, rgba(18,18,20,0.62) 0%, rgba(18,18,20,0.38) 55%, rgba(18,18,20,0.66) 100%), linear-gradient(150deg, ${brand.movie} 0%, ${brand.movie} 45%, ${brand.book} 100%)`,
} as ViewStyle;

const styles = StyleSheet.create({
  root: { flexGrow: 1 },
  rootWide: { flexDirection: 'row', minHeight: '100%' },
  hero: { paddingVertical: spacing.xxl, gap: spacing.lg, overflow: 'hidden' },
  heroWide: { flex: 1, paddingVertical: spacing.xxxl, justifyContent: 'space-between' },
  heroPad: { paddingHorizontal: spacing.xxl },
  heroTexts: { gap: spacing.xl },
  // 큰 명조 — 화면에서 가장 먼저 읽히는 한 줄
  headline: {
    fontFamily: fonts.serifBold,
    fontSize: 34,
    lineHeight: 46,
    letterSpacing: -0.6,
    wordBreak: 'keep-all',
  } as TextStyle,
  headlineWide: { fontSize: 52, lineHeight: 66, letterSpacing: -1 },
  onHero: { color: brand.onMovie },
  onHeroSoft: { color: 'rgba(255,255,255,0.78)' },
  features: { flexDirection: 'row', gap: spacing.xl, maxWidth: 640 },
  feature: { flex: 1, gap: spacing.xxs },
  panel: { padding: spacing.xxl, alignItems: 'center' },
  panelWide: { flex: 1, justifyContent: 'center' },
  form: { width: '100%', maxWidth: 380, gap: spacing.xl },
  formHead: { gap: spacing.sm },
  buttons: { gap: spacing.sm },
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
