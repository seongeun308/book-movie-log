import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Bars } from '@/components/charts/Bars';
import { MenuButton } from '@/components/MenuButton';
import { PageContainer } from '@/components/PageContainer';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { genreColor, genreName } from '@/domain/genre';
import { formatRating } from '@/domain/rating';
import { recapCountLine, type YearRecap } from '@/domain/recap';
import { formatPages } from '@/domain/statsCharts';
import { isWeb, type WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { RecapShare } from './RecapShare';
import { useRecapModel, type RecapModel } from './useRecapModel';

type Slide = { key: string; title: string; body: ReactNode };

/** 웹 본문 폭 */
const WEB_WIDTH = 720;

/**
 * 연말 리캡 — 그해 기록을 한 장씩 넘겨 봄 (설정 18 알림 '연말 리캡' · MY · W8 에서 진입).
 * 표지 → 월별 흐름 → 장르 → 별점 → 책 → 공유 이미지. 앱은 옆으로 밀어 넘기고, 웹은 ‹ › 버튼 · 방향키.
 */
export function RecapScreen() {
  const { year: yearParam } = useLocalSearchParams<{ year?: string }>();
  const m = useRecapModel(yearParam);
  const { colors } = useTheme();
  const yearMenu = (
    <MenuButton
      title="연도"
      label={`${m.year}년`}
      options={m.years.map((y) => ({ value: y, label: `${y}년` }))}
      value={m.year}
      onChange={m.setYear}
    />
  );

  const body = m.recap ? (
    m.recap.total === 0 ? (
      <Empty year={m.year} />
    ) : (
      <Pager key={m.year} slides={slidesOf(m.recap, m)} />
    )
  ) : m.error ? (
    <View style={styles.center}>
      <Text color="textSecondary">리캡을 만들지 못했어요.</Text>
      <Button label="다시 시도" variant="secondary" onPress={m.retry} />
    </View>
  ) : (
    <View style={styles.center}>
      <ActivityIndicator />
    </View>
  );

  if (isWeb) {
    return (
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.webScroll}>
        <Stack.Screen options={{ title: `${m.year} 리캡` }} />
        <PageContainer maxWidth={WEB_WIDTH} style={styles.webPage}>
          <Pressable
            accessibilityRole="link"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/my'))}
            style={({ hovered }: WebPressState) => [styles.back, { opacity: hovered ? 0.7 : 1 }]}>
            <SymbolView name="chevron.left" tintColor={colors.textSecondary} size={16} />
            <Text color="textSecondary">뒤로</Text>
          </Pressable>
          <View style={styles.webHead}>
            <Text variant="title" accessibilityRole="header" style={styles.webTitle}>
              올해의 기록 리캡
            </Text>
            {yearMenu}
          </View>
          {body}
        </PageContainer>
      </ScrollView>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: '기록 리캡', headerRight: () => yearMenu }} />
      {body}
    </View>
  );
}

function Empty({ year }: { year: number }) {
  return (
    <View style={styles.center}>
      <Text variant="heading">{year}년에 끝낸 기록이 아직 없어요</Text>
      <Text variant="caption" color="textSecondary" style={styles.centerText}>
        다 본 영화 · 다 읽은 책을 기록하면 여기에 한 해가 모여요.
      </Text>
      <Button label="기록 추가하기" onPress={() => router.push('/search')} />
    </View>
  );
}

// ───────────────────────── 넘겨 보기 ─────────────────────────

function Pager({ slides }: { slides: Slide[] }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);

  // 웹 — 방향키로 넘기기
  useEffect(() => {
    if (!isWeb) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(slides.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length]);

  const go = (i: number) => {
    const next = Math.max(0, Math.min(slides.length - 1, i));
    setIndex(next);
    if (!isWeb) scroller.current?.scrollTo({ x: next * width, animated: true });
  };

  if (isWeb) {
    const s = slides[index];
    return (
      <View style={styles.webPager}>
        <SlideFrame slide={s} />
        <View style={styles.webNav}>
          <NavButton
            label="이전"
            icon="chevron.left"
            disabled={index === 0}
            onPress={() => go(index - 1)}
          />
          <Dots count={slides.length} index={index} onPress={go} />
          <NavButton
            label="다음"
            icon="chevron.right"
            disabled={index === slides.length - 1}
            onPress={() => go(index + 1)}
          />
        </View>
      </View>
    );
  }

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));

  return (
    <View style={[styles.fill, { paddingBottom: insets.bottom + spacing.md }]}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onEnd}
        style={styles.fill}>
        {slides.map((s) => (
          <ScrollView
            key={s.key}
            style={{ width }}
            contentContainerStyle={styles.nativeSlide}
            accessibilityLabel={s.title}>
            <SlideFrame slide={s} />
          </ScrollView>
        ))}
      </ScrollView>
      <Dots count={slides.length} index={index} onPress={go} />
    </View>
  );
}

function SlideFrame({ slide }: { slide: Slide }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.slide, { backgroundColor: colors.card, borderColor: colors.border }]}
      accessibilityRole="summary">
      <Text variant="caption" color="textSecondary">
        {slide.title}
      </Text>
      {slide.body}
    </View>
  );
}

function Dots({
  count,
  index,
  onPress,
}: {
  count: number;
  index: number;
  onPress: (i: number) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.dots} accessibilityRole="tablist">
      {Array.from({ length: count }, (_, i) => (
        <Pressable
          key={i}
          accessibilityRole="tab"
          accessibilityLabel={`${i + 1} / ${count}`}
          accessibilityState={{ selected: i === index }}
          hitSlop={8}
          onPress={() => onPress(i)}
          style={[
            styles.dot,
            {
              width: i === index ? 18 : 6,
              backgroundColor: i === index ? colors.text : colors.borderStrong,
            },
          ]}
        />
      ))}
    </View>
  );
}

function NavButton({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: 'chevron.left' | 'chevron.right';
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ hovered }: WebPressState) => [
        styles.nav,
        { backgroundColor: hovered ? colors.border : colors.surface, opacity: disabled ? 0.4 : 1 },
      ]}>
      <SymbolView name={icon} tintColor={colors.text} size={16} />
    </Pressable>
  );
}

// ───────────────────────── 장마다 ─────────────────────────

function slidesOf(r: YearRecap, m: RecapModel): Slide[] {
  const slides: Slide[] = [
    { key: 'intro', title: `${r.year}년`, body: <Intro r={r} /> },
    { key: 'months', title: '월별 흐름', body: <Months r={r} /> },
  ];
  if (r.genres.length) slides.push({ key: 'genres', title: '취향', body: <Genres r={r} /> });
  if (r.topRated.length)
    slides.push({ key: 'rated', title: '별점 높은 작품', body: <Rated r={r} /> });
  if (r.books) slides.push({ key: 'books', title: '책', body: <Books r={r} /> });
  slides.push({
    key: 'share',
    title: '이미지로 남기기',
    body: <RecapShare recap={r} watermark={m.watermark} today={m.today} />,
  });
  return slides;
}

function Big({ children }: { children: ReactNode }) {
  return (
    <Text variant="title" style={styles.big}>
      {children}
    </Text>
  );
}

function Intro({ r }: { r: YearRecap }) {
  const { colors } = useTheme();
  return (
    <View style={styles.gap}>
      <Big>{recapCountLine(r)}</Big>
      <Text color="textSecondary">
        작품 {r.movieWorks + r.bookWorks}개를 끝까지 함께했어요
        {r.rewatches ? ` · 다시 보고 읽은 것 ${r.rewatches}번` : ''}.
      </Text>
      <View
        style={styles.mosaic}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {r.tiles.slice(0, 60).map((t) => (
          <View
            key={t.workId}
            style={[styles.chip, { backgroundColor: t.color, borderColor: colors.border }]}
          />
        ))}
      </View>
      {r.first ? (
        <Text variant="caption" color="textSecondary">
          첫 기록 『{r.first.title}』 · 마지막 기록 『{r.last!.title}』
        </Text>
      ) : null}
    </View>
  );
}

function Months({ r }: { r: YearRecap }) {
  const { colors } = useTheme();
  return (
    <View style={styles.gap}>
      {r.busiestMonth ? (
        <Big>
          {r.busiestMonth.month}월에 가장 많이{'\n'}끝냈어요 ({r.busiestMonth.n}개)
        </Big>
      ) : null}
      <Bars
        height={160}
        data={r.months.map((mo) => ({
          key: String(mo.month),
          label: String(mo.month),
          highlight: r.busiestMonth?.month === mo.month,
          segments: [
            { key: 'movie', value: mo.movie, color: colors.movie },
            { key: 'book', value: mo.book, color: colors.book },
          ],
          accessibilityLabel: `${mo.month}월 영화 ${mo.movie}편 책 ${mo.book}권`,
        }))}
      />
      <View style={styles.legend}>
        <Legend color={colors.movie} label="영화" />
        <Legend color={colors.book} label="책" />
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>
    </View>
  );
}

function Genres({ r }: { r: YearRecap }) {
  const { scheme } = useTheme();
  const top = r.genres[0]!;
  return (
    <View style={styles.gap}>
      <Big>
        가장 많이 찾은 장르는{'\n'}
        {genreName(top.genre)}
      </Big>
      {r.genres.map((g, i) => (
        <View key={g.genre} style={styles.rankRow}>
          <Text variant="heading" color="textSecondary" style={styles.rank}>
            {i + 1}
          </Text>
          <View style={[styles.genreDot, { backgroundColor: genreColor(g.genre, scheme) }]} />
          <Text variant="bodyMedium" style={styles.flex}>
            {genreName(g.genre)}
          </Text>
          <Text color="textSecondary">{g.n}개</Text>
        </View>
      ))}
    </View>
  );
}

function Rated({ r }: { r: YearRecap }) {
  const { colors } = useTheme();
  return (
    <View style={styles.gap}>
      <Big>올해 가장 좋았던 작품</Big>
      {r.topRated.map((w, i) => (
        <Pressable
          key={w.workId}
          accessibilityRole="link"
          onPress={() => router.push(`/work/${w.workId}`)}
          style={({ pressed }) => [styles.rankRow, { opacity: pressed ? 0.6 : 1 }]}>
          <Text variant="heading" color="textSecondary" style={styles.rank}>
            {i + 1}
          </Text>
          <View style={styles.flex}>
            <Text variant="bodyMedium" numberOfLines={1}>
              {w.title}
            </Text>
            <Text variant="caption" color="textSecondary">
              {w.type === 'movie' ? '영화' : '책'}
            </Text>
          </View>
          <Text variant="bodyMedium" style={{ color: colors.star }}>
            ★ {formatRating(w.rating)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Books({ r }: { r: YearRecap }) {
  return (
    <View style={styles.gap}>
      <Big>
        책 {r.books}권{r.pages ? `,\n${formatPages(r.pages)}` : ''}
      </Big>
      {r.longestBook ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push(`/work/${r.longestBook!.workId}`)}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          <Text color="textSecondary">가장 오래 함께한 책</Text>
          <Text variant="heading">
            『{r.longestBook.title}』 {r.longestBook.days}일
          </Text>
        </Pressable>
      ) : null}
      {r.pages ? (
        <Text variant="caption" color="textSecondary">
          쪽수는 판본 정보를 아는 책만 더했어요.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    minHeight: 320,
  },
  centerText: { textAlign: 'center' },
  webScroll: { paddingTop: spacing.xl, paddingBottom: 80 },
  webPage: { gap: spacing.lg },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
    minHeight: 32,
  },
  webHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  webTitle: { fontSize: 28, lineHeight: 38 },
  webPager: { gap: spacing.lg },
  webNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeSlide: { padding: spacing.lg, flexGrow: 1 },
  slide: {
    flexGrow: 1,
    minHeight: 440,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  big: { fontSize: 28, lineHeight: 38 },
  gap: { gap: spacing.lg },
  mosaic: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  chip: { width: 22, height: 22, borderRadius: 4, borderWidth: StyleSheet.hairlineWidth },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    minHeight: 24,
  },
  dot: { height: 6, borderRadius: radius.pill },
  legend: { flexDirection: 'row', gap: spacing.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  rank: { width: 20 },
  genreDot: { width: 12, height: 12, borderRadius: radius.pill },
});
