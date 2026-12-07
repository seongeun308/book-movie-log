import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/Text';
import {
  AuthCancelledError,
  isDevSampleSignInAvailable,
  useAppleSignInAvailable,
  useSignIn,
  type AuthProvider,
} from '@/queries/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type Palette } from '@/theme/tokens';

import { AppleSignInButton } from './AppleSignInButton';
import { DevSampleSignIn } from './DevSampleSignIn';
import { SocialButton } from './SocialButton';
import { Alert } from '@/lib/alert';

type Slide = {
  key: string;
  title: string;
  body: string;
  Art: (p: { colors: Palette }) => React.ReactNode;
};

const SLIDES: Slide[] = [
  {
    key: 'log',
    title: '보고 읽은 것을\n한곳에 기록해요',
    body: '영화와 책을 같이 검색하고, 상태와 날짜·별점을 남겨요.',
    Art: LogArt,
  },
  {
    key: 'shelf',
    title: '내 서재처럼\n모아 보세요',
    body: '포스터 벽과 책장으로 지금까지의 기록을 한눈에.',
    Art: ShelfArt,
  },
  {
    key: 'quote',
    title: '마음에 남은 문장은\n카드로 간직해요',
    body: '인상 깊은 문장을 모아 두고 언제든 다시 꺼내 봐요.',
    Art: QuoteArt,
  },
];

/** 01 온보딩·로그인 — 로그인 필수라 버튼은 첫 장부터 항상 보임. iOS는 Apple이 맨 위 */
export function LoginScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const signIn = useSignIn();
  const appleAvailable = useAppleSignInAvailable();

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const start = (provider: AuthProvider) => {
    signIn.mutate(provider, {
      onError: (error) => {
        if (error instanceof AuthCancelledError) return;
        Alert.alert('로그인하지 못했어요', error.message || '잠시 후 다시 시도해 주세요.');
      },
    });
  };
  const pending = signIn.isPending ? signIn.variables : null;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        style={styles.slides}>
        {SLIDES.map(({ key, title, body, Art }) => (
          <View key={key} style={[styles.slide, { width }]}>
            <View style={styles.art}>
              <Art colors={colors} />
            </View>
            <Text variant="title" style={styles.center}>
              {title}
            </Text>
            <Text color="textSecondary" style={styles.center}>
              {body}
            </Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.dots} accessibilityLabel={`${SLIDES.length}장 중 ${page + 1}번째 소개`}>
        {SLIDES.map((s, i) => (
          <View
            key={s.key}
            style={[
              styles.dot,
              { backgroundColor: i === page ? colors.text : colors.borderStrong },
              i === page && styles.dotActive,
            ]}
          />
        ))}
      </View>

      <View style={styles.actions}>
        {appleAvailable ? <AppleSignInButton onPress={() => start('apple')} /> : null}
        <SocialButton
          brand="kakao"
          onPress={() => start('kakao')}
          loading={pending === 'kakao'}
          disabled={signIn.isPending}
        />
        <SocialButton
          brand="google"
          onPress={() => start('google')}
          loading={pending === 'google'}
          disabled={signIn.isPending}
        />
        {isDevSampleSignInAvailable && <DevSampleSignIn />}
        <Text variant="caption" color="textSecondary" style={styles.center}>
          계속하면 서비스 이용약관과 개인정보 처리방침에 동의하게 됩니다.
        </Text>
      </View>
    </SafeAreaView>
  );
}

/* ── 소개 그림: 실제 화면 미리보기 대신 토큰 색으로 만든 간단한 도형 ── */

function LogArt({ colors }: { colors: Palette }) {
  return (
    <View style={styles.row}>
      <View
        style={[styles.poster, { backgroundColor: colors.movie, transform: [{ rotate: '-6deg' }] }]}
      />
      <View style={[styles.poster, styles.raised, { backgroundColor: colors.book }]} />
      <View
        style={[
          styles.poster,
          { backgroundColor: colors.borderStrong, transform: [{ rotate: '6deg' }] },
        ]}
      />
    </View>
  );
}

const SPINES: { h: number; w: number; tone: keyof Palette }[] = [
  { h: 128, w: 22, tone: 'book' },
  { h: 112, w: 30, tone: 'movie' },
  { h: 140, w: 18, tone: 'bookText' },
  { h: 120, w: 26, tone: 'textDisabled' },
  { h: 134, w: 20, tone: 'book' },
  { h: 104, w: 28, tone: 'movie' },
];

function ShelfArt({ colors }: { colors: Palette }) {
  return (
    <View>
      <View style={[styles.row, styles.shelfRow]}>
        {SPINES.map((s, i) => (
          <View
            key={i}
            style={{ height: s.h, width: s.w, borderRadius: 3, backgroundColor: colors[s.tone] }}
          />
        ))}
      </View>
      <View style={[styles.shelf, { backgroundColor: colors.borderStrong }]} />
    </View>
  );
}

function QuoteArt({ colors }: { colors: Palette }) {
  return (
    <View style={[styles.quoteCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text variant="quote" style={styles.center}>
        “기록하지 않으면{'\n'}기억도 흐려진다”
      </Text>
      <Text variant="caption" color="textSecondary">
        나의 문장 카드
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  slides: { flexGrow: 1 },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  art: { height: 200, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  poster: { width: 84, height: 124, borderRadius: radius.cover },
  raised: { marginBottom: spacing.xl },
  shelfRow: { gap: 3, alignItems: 'flex-end' },
  shelf: { height: 4, borderRadius: 2, marginTop: 2 },
  quoteCard: {
    width: 240,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: spacing.md,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotActive: { width: 18 },
  actions: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
});
