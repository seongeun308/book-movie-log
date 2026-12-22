/**
 * 09 · 09-1 · W6 · W16 통계 영역들 — 앱(세로로 쌓음)과 웹(넓게 나란히)이 같은 조각을 씀.
 * 숫자·규칙은 domain/statsCharts, 그림은 components/charts.
 */
import { useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Bars, RatioBar } from '@/components/charts/Bars';
import { Donut } from '@/components/charts/Donut';
import { LineChart } from '@/components/charts/LineChart';
import { CardGrid } from '@/components/CardGrid';
import { Cover, COVER_ASPECT } from '@/components/Cover';
import { Rail } from '@/components/Rail';
import { RollingNumber } from '@/components/motion/RollingNumber';
import { Text } from '@/components/Text';
import { periodShortLabel } from '@/domain/calendar';
import { genreColor } from '@/domain/genre';
import { countFor, unitFor } from '@/domain/stats';
import {
  formatMinutes,
  formatPages,
  genreDonut,
  genreMix,
  momentsOf,
  pointText,
  ratingHistogram,
  sharedGenres,
  summaryOf,
  tasteKeywords,
  topPeople,
  trendPoints,
  trendTitle,
  yearBars,
  type GenreSlice,
  type StatWork,
} from '@/domain/statsCharts';
import type { WorkType } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import type { useStatsModel } from './useStatsModel';

export type StatsModel = ReturnType<typeof useStatsModel>;

const typesOf = (scope: StatsModel['scope']): WorkType[] =>
  scope === 'all' ? ['movie', 'book'] : [scope];

// ───────────────────────── 틀 ─────────────────────────

export function Panel({
  title,
  note,
  children,
  style,
  plain,
}: {
  title: string;
  note?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** 카드 없이 위 선 하나로만 나눔 — 짧은 목록이 이어지는 자리에서 섹션 리듬을 바꿀 때 */
  plain?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        plain ? styles.plainPanel : styles.panel,
        plain
          ? { borderColor: colors.border }
          : { backgroundColor: colors.card, borderColor: colors.border },
        style,
      ]}>
      <View style={styles.panelHead}>
        <Text variant="heading" accessibilityRole="header" style={styles.flex}>
          {title}
        </Text>
        {note ? (
          <Text variant="caption" color="textSecondary">
            {note}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Empty({ text = '이 기간에 완료한 기록이 없어요.' }: { text?: string }) {
  return (
    <Text variant="caption" color="textSecondary" style={styles.empty}>
      {text}
    </Text>
  );
}

function Dot({ color }: { color: string }) {
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

// ───────────────────────── 요약 카드 ─────────────────────────

type Tile = {
  key: string;
  title: string;
  value: string;
  unit?: string;
  note?: string | null;
  dot?: WorkType;
  onPress?: () => void;
};

/** 요약 카드 4개 — 본 영화·관람 시간 / 읽은 책·쪽수 / 평균 평점 / 완독 평균 (전체 기간: 리뷰 · 문장) */
export function summaryTiles(m: StatsModel): Tile[] {
  const { period, scope, current, previous } = m;
  const s = m.overview.data ? summaryOf(m.overview.data, scope) : null;
  const all = period.view === 'all';
  const tiles: Tile[] = [];
  const cmp = (t: WorkType) =>
    m.comparison(current[t], previous?.[t] ?? 0, unitFor(t))?.text ?? null;
  if (scope !== 'book') {
    tiles.push({
      key: 'movie',
      title: '본 영화',
      value: current.movie.toLocaleString('ko-KR'),
      unit: '편',
      dot: 'movie',
      note: [s ? `${all ? '총 ' : ''}${formatMinutes(s.movie.minutes)}` : null, cmp('movie')]
        .filter(Boolean)
        .join(' · '),
      onPress: () => m.openList('movie'),
    });
  }
  if (scope !== 'movie') {
    tiles.push({
      key: 'book',
      title: '읽은 책',
      value: current.book.toLocaleString('ko-KR'),
      unit: '권',
      dot: 'book',
      note: [s ? `${all ? '총 ' : ''}${formatPages(s.book.pages)}` : null, cmp('book')]
        .filter(Boolean)
        .join(' · '),
      onPress: () => m.openList('book'),
    });
  }
  if (all) {
    const a = m.allTime.data;
    tiles.push(
      {
        key: 'reviews',
        title: '리뷰',
        value: a ? a.reviews.toLocaleString('ko-KR') : '–',
        unit: '개',
        note: '남긴 감상',
      },
      {
        key: 'quotes',
        title: '문장',
        value: a ? a.quotes.toLocaleString('ko-KR') : '–',
        unit: '개',
        note: '모은 문장 카드',
      },
    );
    return tiles;
  }
  tiles.push({
    key: 'rating',
    title: '평균 평점',
    value: s?.avgRating != null ? `★ ${s.avgRating.toFixed(1)}` : '–',
    note: s?.ratedWorks ? `작품 ${s.ratedWorks}개 · 작품당 대표 평점` : '평점 준 작품이 없어요',
  });
  if (scope !== 'movie') {
    tiles.push({
      key: 'read',
      title: '완독 평균',
      value: s?.book.readDays != null ? String(Math.round(s.book.readDays)) : '–',
      unit: s?.book.readDays != null ? '일' : undefined,
      note: '시작일부터 다 읽은 날까지',
    });
  }
  return tiles;
}

export function SummaryTile({ tile, big }: { tile: Tile; big?: boolean }) {
  const { colors } = useTheme();
  const body = (
    <>
      <View style={styles.tileHead}>
        {tile.dot ? <Dot color={colors[tile.dot]} /> : null}
        <Text variant="caption" color="textSecondary">
          {tile.title}
        </Text>
      </View>
      <RollingNumber
        value={tile.value}
        variant={big ? 'figure' : 'title'}
        accessibilityLabel={`${tile.value}${tile.unit ?? ''}`}
        suffix={
          tile.unit ? (
            <Text variant="body" color="textSecondary">
              {` ${tile.unit}`}
            </Text>
          ) : null
        }
      />
      <Text variant="small" color="textSecondary" numberOfLines={2}>
        {tile.note || ' '}
      </Text>
    </>
  );
  const style = [styles.tile, { backgroundColor: colors.card, borderColor: colors.border }];
  const label = `${tile.title} ${tile.value}${tile.unit ?? ''}${tile.note ? `, ${tile.note}` : ''}`;
  return tile.onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="이 조건의 기록 리스트로 가요"
      onPress={tile.onPress}
      style={({ hovered, pressed }: WebPressState) => [
        style,
        (hovered || pressed) && { borderColor: colors.borderStrong },
      ]}>
      {body}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={label} style={style}>
      {body}
    </View>
  );
}

// ───────────────────────── 기록 추이 ─────────────────────────

/** 월별(날짜별) 기록 꺾은선 + 고른 점 설명. 웹은 오른쪽에 고른 칸 요약 패널 */
export function TrendPanel({ m, wide }: { m: StatsModel; wide?: boolean }) {
  const { colors } = useTheme();
  const { period, scope } = m;
  const points =
    period.view === 'all' || !m.overview.data
      ? []
      : trendPoints(m.overview.data.timeline, period, m.today);
  const [picked, setPicked] = useState<{ key: string; index: number } | null>(null);
  const periodKey = period.view === 'all' ? 'all' : period.from;
  const selected = picked && picked.key === periodKey ? picked.index : points.length - 1;
  if (period.view === 'all') return null;
  const title = trendTitle(period.view);
  const series = typesOf(scope).map((t) => ({
    key: t,
    color: colors[t],
    values: points.map((p) => p[t]),
  }));
  const sel = points[selected];
  const chart = points.length ? (
    <LineChart
      labels={points.map((p) => p.label)}
      series={series}
      selected={selected}
      onSelect={(i) => setPicked({ key: periodKey, index: i })}
      describe={(i) => (points[i] ? pointText(points[i], scope, period.view) : '')}
      height={wide ? 240 : 180}
    />
  ) : (
    <Empty text="아직 지나지 않은 기간이에요." />
  );
  return (
    <Panel title={title} note={periodShortLabel(period)}>
      {scope === 'all' ? <Legend /> : null}
      {wide ? (
        <View style={styles.trendWide}>
          <View style={styles.flex}>{chart}</View>
          <View style={[styles.trendSide, { backgroundColor: colors.surface }]}>
            {sel ? <SelectedSummary text={pointText(sel, scope, period.view)} /> : null}
          </View>
        </View>
      ) : (
        <>
          {chart}
          {sel ? (
            <Text variant="bodyMedium" accessibilityLiveRegion="polite" style={styles.center}>
              {pointText(sel, scope, period.view)}
            </Text>
          ) : null}
        </>
      )}
    </Panel>
  );
}

function SelectedSummary({ text }: { text: string }) {
  const [head, ...rest] = text.split(' · ');
  return (
    <View style={styles.gapXs} accessibilityLiveRegion="polite">
      <Text variant="caption" color="textSecondary">
        선택한 {head?.includes('일') ? '날' : '달'}
      </Text>
      <Text variant="heading">{head}</Text>
      {rest.map((r) => (
        <Text key={r} variant="body">
          {r}
        </Text>
      ))}
    </View>
  );
}

function Legend() {
  const { colors } = useTheme();
  return (
    <View style={styles.legend}>
      <View style={styles.legendItem}>
        <Dot color={colors.movie} />
        <Text variant="caption" color="textSecondary">
          영화
        </Text>
      </View>
      <View style={styles.legendItem}>
        <Dot color={colors.book} />
        <Text variant="caption" color="textSecondary">
          책
        </Text>
      </View>
    </View>
  );
}

// ───────────────────────── 장르 ─────────────────────────

function DonutBlock({ m, type, compact }: { m: StatsModel; type: WorkType; compact?: boolean }) {
  const { scheme } = useTheme();
  const o = m.overview.data;
  const slices: GenreSlice[] = o ? genreDonut(o.genres, type) : [];
  const works = o?.totals.find((t) => t.type === type)?.works ?? 0;
  const unit = type === 'movie' ? '편' : '권';
  if (!slices.length) return <Empty />;
  return (
    <View style={[styles.donutRow, compact && styles.donutCol]}>
      <Donut
        slices={slices.map((s) => ({
          key: s.genre,
          value: s.n,
          color: genreColor(s.genre, scheme),
        }))}
        size={compact ? 128 : 140}
        accessibilityLabel={`${type === 'movie' ? '영화' : '책'} 장르 — ${slices
          .map((s) => `${s.name} ${Math.round(s.ratio * 100)}%`)
          .join(', ')}`}>
        <Text variant="heading">{works.toLocaleString('ko-KR')}</Text>
        <Text variant="small" color="textSecondary">
          {unit}
        </Text>
      </Donut>
      <View style={[styles.legendList, compact && styles.fullWidth]}>
        {slices.map((s) => (
          <Pressable
            key={s.genre}
            accessibilityRole="button"
            accessibilityLabel={`${s.name} ${Math.round(s.ratio * 100)}퍼센트, ${s.n}${unit}`}
            accessibilityHint="이 장르의 기록 리스트로 가요"
            onPress={() => m.openGenre(s.genre, type)}
            style={({ hovered, pressed }: WebPressState) => [
              styles.legendRow,
              (hovered || pressed) && { opacity: 0.7 },
            ]}>
            <Dot color={genreColor(s.genre, scheme)} />
            <Text variant="caption" style={styles.flex} numberOfLines={1}>
              {s.name}
            </Text>
            <Text variant="caption" color="textSecondary">
              {Math.round(s.ratio * 100)}% · {s.n}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function SharedBars({ m }: { m: StatsModel }) {
  const o = m.overview.data;
  const shared = o ? sharedGenres(o.genres) : [];
  if (!shared.length) return <Empty text="영화와 책에 같이 있는 장르가 아직 없어요." />;
  const max = Math.max(...shared.map((g) => g.total));
  return (
    <View style={styles.gapXs}>
      {shared.map((g) => (
        <RatioBar
          key={g.genre}
          label={g.name}
          movie={g.movie}
          book={g.book}
          scaleMax={max}
          onPress={() => m.openGenre(g.genre, 'all')}
        />
      ))}
    </View>
  );
}

/**
 * 장르 (SCREENS 09 장르 시각화 규칙)
 * - 앱: 범위 "전체"는 같이 있는 장르 가로 막대, 영화·책이면 도넛
 * - 웹(W6): 범위 "전체"에서도 영화 도넛 · 책 도넛 · 같이 있는 장르를 한 줄에
 */
export function GenrePanels({ m, wide }: { m: StatsModel; wide?: boolean }) {
  const { scope } = m;
  if (scope !== 'all') {
    return (
      <Panel title={scope === 'movie' ? '영화 장르' : '책 장르'} note="작품마다 한 번">
        <DonutBlock m={m} type={scope} />
      </Panel>
    );
  }
  if (!wide) {
    return (
      <Panel title="같이 있는 장르" note="영화 · 책">
        <Legend />
        <SharedBars m={m} />
      </Panel>
    );
  }
  return (
    <View style={styles.wideRow}>
      <Panel title="영화 장르" style={styles.flex}>
        <DonutBlock m={m} type="movie" compact />
      </Panel>
      <Panel title="책 장르" style={styles.flex}>
        <DonutBlock m={m} type="book" compact />
      </Panel>
      <Panel title="같이 있는 장르" style={styles.flex}>
        <Legend />
        <SharedBars m={m} />
      </Panel>
    </View>
  );
}

/** 09-1 나의 취향 · 전체 기간 — 장르별 영화/책 비율 */
export function GenreMixPanel({ m, style }: { m: StatsModel; style?: StyleProp<ViewStyle> }) {
  const o = m.overview.data;
  const mix = o ? genreMix(o.genres).slice(0, 8) : [];
  const max = Math.max(1, ...mix.map((g) => g.total));
  return (
    <Panel title="나의 취향 · 전체 기간" note="장르별 영화 · 책" style={style}>
      <Legend />
      {mix.length ? (
        <View style={styles.gapXs}>
          {mix.map((g) => (
            <RatioBar
              key={g.genre}
              label={g.name}
              movie={g.movie}
              book={g.book}
              scaleMax={max}
              onPress={() => m.openGenre(g.genre, 'all')}
            />
          ))}
        </View>
      ) : (
        <Empty text="아직 완료한 기록이 없어요." />
      )}
    </Panel>
  );
}

// ───────────────────────── 취향 · 감독 · 작가 ─────────────────────────

function PeopleList({
  m,
  role,
  limit,
  style,
  title,
  plain,
}: {
  m: StatsModel;
  role: 'director' | 'author';
  limit: number;
  title: string;
  style?: StyleProp<ViewStyle>;
  plain?: boolean;
}) {
  const { colors } = useTheme();
  const rows = m.overview.data ? topPeople(m.overview.data.people, role, limit) : [];
  const unit = role === 'director' ? '편' : '권';
  return (
    <Panel title={title} style={style} plain={plain}>
      {rows.length ? (
        rows.map((p, i) => (
          <Pressable
            key={p.name}
            accessibilityRole="button"
            accessibilityLabel={`${i + 1}위 ${p.name}, ${p.n}${unit}`}
            accessibilityHint="이 사람의 기록 리스트로 가요"
            onPress={() => m.openPerson(p.name, role)}
            style={({ hovered, pressed }: WebPressState) => [
              styles.personRow,
              (hovered || pressed) && { backgroundColor: colors.surface },
            ]}>
            <Text variant="caption" color="textSecondary" style={styles.rank}>
              {i + 1}
            </Text>
            <Text variant="body" numberOfLines={1} style={styles.flex}>
              {p.name}
            </Text>
            <Text variant="caption" color="textSecondary">
              {p.n}
              {unit}
            </Text>
          </Pressable>
        ))
      ) : (
        <Empty
          text={`두 ${unit} 이상 ${role === 'director' ? '본 감독이' : '읽은 작가가'} 아직 없어요.`}
        />
      )}
    </Panel>
  );
}

function KeywordPanel({
  m,
  style,
  plain,
}: {
  m: StatsModel;
  style?: StyleProp<ViewStyle>;
  plain?: boolean;
}) {
  const { colors, scheme } = useTheme();
  const o = m.overview.data;
  const words = o ? tasteKeywords(o.genres, m.scope) : [];
  const mix = o ? genreMix(o.genres) : [];
  return (
    <Panel title="취향 키워드" style={style} plain={plain}>
      {words.length ? (
        <View style={styles.chips}>
          {words.map((w) => {
            const g = mix.find((x) => x.name === w);
            return (
              <View key={w} style={[styles.chip, { backgroundColor: colors.surface }]}>
                {g ? <Dot color={genreColor(g.genre, scheme)} /> : null}
                <Text variant="bodyMedium"># {w}</Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Empty />
      )}
      <Text variant="small" color="textSecondary">
        많이 본 공통 장르에서 골랐어요.
      </Text>
    </Panel>
  );
}

/** 취향 키워드 · 자주 본 감독 · 자주 읽은 작가 (웹은 3단, 앱은 세로) */
export function TastePanels({ m, wide }: { m: StatsModel; wide?: boolean }) {
  const all = m.period.view === 'all';
  // 웹은 카드 대신 위 선 하나로 — 그래프 카드들 사이에서 촘촘한 목록 구간으로 읽히게
  const plain = Platform.OS === 'web';
  const limit = all ? 3 : 5;
  const panels = [
    all ? null : <KeywordPanel key="kw" m={m} style={wide && styles.flex} plain={plain} />,
    m.scope !== 'book' ? (
      <PeopleList
        key="d"
        m={m}
        role="director"
        limit={limit}
        title={all ? '가장 많이 본 감독' : '자주 본 감독'}
        style={wide && styles.flex}
        plain={plain}
      />
    ) : null,
    m.scope !== 'movie' ? (
      <PeopleList
        key="a"
        m={m}
        role="author"
        limit={limit}
        title={all ? '가장 많이 읽은 작가' : '자주 읽은 작가'}
        style={wide && styles.flex}
        plain={plain}
      />
    ) : null,
    all && wide ? <RevisitedPanel key="r" m={m} style={styles.flex} plain={plain} /> : null,
  ].filter(Boolean);
  return wide ? <View style={styles.wideRow}>{panels}</View> : <>{panels}</>;
}

// ───────────────────────── 평점 ─────────────────────────

export function RatingPanel({ m, style }: { m: StatsModel; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const h = m.overview.data ? ratingHistogram(m.overview.data.ratings, m.scope) : null;
  return (
    <Panel
      title="평점 분포"
      note={h?.average != null ? `평균 ★ ${h.average.toFixed(1)} · ${h.total}개` : undefined}
      style={style}>
      {h && h.total ? (
        <>
          <Bars
            height={110}
            data={h.bins.map((b) => ({
              key: String(b.rating),
              label: String(b.rating),
              segments: [{ key: 'n', value: b.n, color: colors.star }],
              topLabel: b.n && b.n === h.max ? String(b.n) : undefined,
              accessibilityLabel: `${b.rating}점 ${b.n}개`,
            }))}
          />
          <Text variant="small" color="textSecondary">
            여러 번 본 작품은 대표 평점 하나로 셌어요.
          </Text>
        </>
      ) : (
        <Empty text="이 기간에 평점 준 작품이 없어요." />
      )}
    </Panel>
  );
}

// ───────────────────────── 작품 줄 (★5.0 · 여러 번 찾은 작품) ─────────────────────────

const STRIP_COVER = 84;

function WorkStrip({
  label,
  works,
  onOpen,
  meta,
}: {
  label: string;
  works: readonly StatWork[];
  onOpen: (id: string) => void;
  meta?: (w: StatWork) => string | null;
}) {
  return (
    <Rail label={label} itemWidth={STRIP_COVER} coverHeight={STRIP_COVER * COVER_ASPECT}>
      {works.map((w) => (
        <Pressable
          key={w.workId}
          accessibilityRole="button"
          accessibilityLabel={`${w.title}${w.creator ? `, ${w.creator}` : ''}${meta?.(w) ? `, ${meta(w)}` : ''}`}
          onPress={() => onOpen(w.workId)}
          style={({ hovered, pressed }: WebPressState) => [
            styles.stripItem,
            (hovered || pressed) && { opacity: 0.8 },
          ]}>
          <Cover
            uri={w.coverUri}
            cacheKey={w.coverCacheKey}
            title={w.title}
            type={w.type}
            width={STRIP_COVER}
          />
          <Text variant="caption" numberOfLines={2}>
            {w.title}
          </Text>
          <Text variant="small" color="textSecondary" numberOfLines={1}>
            {meta?.(w) ?? w.creator ?? ' '}
          </Text>
        </Pressable>
      ))}
    </Rail>
  );
}

export function FiveStarPanel({ m, style }: { m: StatsModel; style?: StyleProp<ViewStyle> }) {
  const { period, scope, today } = m;
  if (period.view === 'all') return null;
  const works = (m.overview.data?.fiveStar ?? []).filter(
    (w) => scope === 'all' || w.type === scope,
  );
  const year = period.from.slice(0, 4);
  const title =
    period.view === 'year'
      ? `${year === today.slice(0, 4) ? '올해' : `${year}년`} ★5.0 준 작품`
      : '이 기간 ★5.0 준 작품';
  return (
    <Panel title={title} note={works.length ? `${works.length}개` : undefined} style={style}>
      {works.length ? (
        <WorkStrip label={title} works={works} onOpen={m.openWork} />
      ) : (
        <Empty text="★5.0 준 작품이 없어요." />
      )}
    </Panel>
  );
}

export function RevisitedPanel({
  m,
  style,
  plain,
}: {
  m: StatsModel;
  style?: StyleProp<ViewStyle>;
  plain?: boolean;
}) {
  const works = (m.allTime.data?.revisited ?? []).filter(
    (w) => m.scope === 'all' || w.type === m.scope,
  );
  return (
    <Panel title="여러 번 찾은 작품" style={style} plain={plain}>
      {works.length ? (
        <WorkStrip
          label="여러 번 찾은 작품"
          works={works}
          onOpen={m.openWork}
          meta={(w) => (w.rounds ? `${w.rounds}회차` : null)}
        />
      ) : (
        <Empty text="두 번 이상 기록한 작품이 아직 없어요." />
      )}
    </Panel>
  );
}

// ───────────────────────── 09-1 전체 기간 ─────────────────────────

/** 연도별 기록 — 영화(아래)·책(위) 쌓은 막대, 막대 위 합계, 올해 강조, 누르면 그해 연간 */
export function YearBarsPanel({ m, wide }: { m: StatsModel; wide?: boolean }) {
  const { colors } = useTheme();
  const bars = m.overview.data ? yearBars(m.overview.data.timeline, m.today) : [];
  const shown = bars.filter((b) => m.scope === 'all' || b[m.scope] > 0 || b.current);
  return (
    <Panel title="연도별 기록" note="막대를 누르면 그해 통계">
      {m.scope === 'all' ? <Legend /> : null}
      {shown.length ? (
        <Bars
          height={wide ? 200 : 140}
          onPress={(key) => m.openYear(Number(key))}
          accessibilityHint="그해 연간 통계로 가요"
          data={shown.map((b) => {
            const movie = m.scope === 'book' ? 0 : b.movie;
            const book = m.scope === 'movie' ? 0 : b.book;
            return {
              key: String(b.year),
              label: wide || shown.length <= 6 ? String(b.year) : `'${String(b.year).slice(2)}`,
              highlight: b.current,
              topLabel: String(movie + book),
              segments: [
                { key: 'book', value: book, color: colors.book },
                { key: 'movie', value: movie, color: colors.movie },
              ],
              accessibilityLabel: `${b.year}년 · 영화 ${movie}편 · 책 ${book}권`,
            };
          })}
        />
      ) : (
        <Empty text="날짜를 넣은 완료 기록이 아직 없어요." />
      )}
    </Panel>
  );
}

const MOMENT_WIDTH = 168;
/** 카드 높이 어림 — 넘김 버튼을 가운데쯤에 */
const MOMENT_HEIGHT = 100;

/** 기록의 순간들 — 카드 줄 */
export function MomentsPanel({ m, wide }: { m: StatsModel; wide?: boolean }) {
  const { colors } = useTheme();
  const moments = m.allTime.data ? momentsOf(m.allTime.data, m.scope) : [];
  if (!moments.length) return null;
  const cards = moments.map((mo) => (
    <Pressable
      key={mo.key}
      disabled={!mo.workId}
      accessibilityRole={mo.workId ? 'button' : undefined}
      accessibilityLabel={`${mo.label}, ${mo.title}, ${mo.sub}`}
      onPress={() => mo.workId && m.openWork(mo.workId)}
      style={({ hovered }: WebPressState) => [
        styles.moment,
        wide && styles.momentWide,
        {
          backgroundColor: colors.surface,
          borderColor: hovered && mo.workId ? colors.borderStrong : 'transparent',
        },
      ]}>
      <Text variant="small" color="textSecondary">
        {mo.label}
      </Text>
      <Text variant="bodyMedium" numberOfLines={2}>
        {mo.title}
      </Text>
      <Text variant="small" color="textSecondary" numberOfLines={2}>
        {mo.sub}
      </Text>
    </Pressable>
  ));
  return (
    <Panel title="기록의 순간들">
      {wide ? (
        <CardGrid minItemWidth={180} maxColumns={5} gap={spacing.md}>
          {cards}
        </CardGrid>
      ) : (
        <Rail label="기록의 순간들" itemWidth={MOMENT_WIDTH} coverHeight={MOMENT_HEIGHT}>
          {cards}
        </Rail>
      )}
    </Panel>
  );
}

/** 이전 기간 대비 한 줄 (범위 합계) — 요약 카드 아래 */
export function totalLine(m: StatsModel): string | null {
  if (m.period.view === 'all' || !m.previous) return null;
  const unit = unitFor(m.scope);
  return m.comparison(m.total, countFor(m.previous, m.scope), unit)?.text ?? null;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fullWidth: { alignSelf: 'stretch' },
  center: { textAlign: 'center' },
  gapXs: { gap: spacing.xs },
  panel: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.md,
  },
  plainPanel: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.lg, gap: spacing.md },
  panelHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  empty: { paddingVertical: spacing.md },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  tile: {
    flex: 1,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  trendWide: { flexDirection: 'row', gap: spacing.lg, alignItems: 'stretch' },
  trendSide: {
    width: 200,
    borderRadius: radius.card,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  legend: { flexDirection: 'row', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  donutCol: { flexDirection: 'column', alignItems: 'center' },
  legendList: { flex: 1, gap: 2 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 28 },
  wideRow: { flexDirection: 'row', gap: spacing.lg, alignItems: 'stretch', flexWrap: 'wrap' },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
    borderRadius: 6,
    paddingHorizontal: spacing.xs,
  },
  rank: { width: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  stripItem: { width: STRIP_COVER, gap: 2 },
  moment: {
    width: MOMENT_WIDTH,
    borderRadius: radius.card,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.xxs,
  },
  momentWide: { width: '100%', flexGrow: 1 },
});
