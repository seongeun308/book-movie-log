import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { basicInfoRows, isLongOverview, type InfoRow } from '@/domain/detail';
import { genreName } from '@/domain/genre';
import type { EditionDetail, WorkInfo } from '@/queries/records';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Layout = 'app' | 'web';

/** 소개 출처 표시 (TMDB 는 표시 의무 — README) */
const SOURCE_LABEL: Record<string, string> = { tmdb: 'TMDB', kakao: '카카오 책', kobis: 'KOBIS' };

/** 접었을 때 보여 줄 줄 수 */
const FOLDED_LINES = 5;

type Block = { key: string; title: string; body: ReactNode; wide?: boolean };

/**
 * 04 · W3 아래쪽 작품 정보 — 기본 정보 → 감독/저자 → 출연 → 카테고리 → 작품 소개.
 * 정보마다 카드 한 장. 값이 없는 카드는 통째로 숨김(빈 "준비 중" 칸은 두지 않음).
 * app: 카드를 세로로 / web: 작은 카드는 한 줄에 나란히, 출연·소개는 폭 전체.
 */
export function WorkInfoSections({
  work,
  edition,
  layout,
}: {
  work: WorkInfo;
  edition: EditionDetail | null;
  layout: Layout;
}) {
  const rows = basicInfoRows(work, edition);
  const people = peopleRows(work, edition);
  const blocks: Block[] = [];

  if (rows.length) {
    blocks.push({ key: 'basic', title: '기본 정보', body: <Rows rows={rows} layout={layout} /> });
  }
  if (people.length) {
    blocks.push({
      key: 'people',
      title: work.type === 'movie' ? '감독' : people.length > 1 ? '저자 · 옮긴이' : '저자',
      // 한 줄뿐이면 카드 제목이 곧 라벨이라 이름만
      body:
        people.length === 1 ? (
          <Text variant={layout === 'web' ? 'body' : 'caption'} selectable>
            {people[0].value}
          </Text>
        ) : (
          <Rows rows={people} layout={layout} />
        ),
    });
  }
  if (work.cast.length) {
    blocks.push({
      key: 'cast',
      title: '출연',
      body: <Cast work={work} layout={layout} />,
      wide: true,
    });
  }
  if (work.commonGenres.length) {
    blocks.push({
      key: 'genres',
      title: '카테고리',
      body: <Tags labels={work.commonGenres.map(genreName)} />,
    });
  }
  if (work.overview) {
    blocks.push({
      key: 'overview',
      title: '작품 소개',
      body: <Overview text={work.overview} source={SOURCE_LABEL[work.source] ?? null} />,
      wide: true,
    });
  }
  if (!blocks.length) return null;

  return layout === 'app' ? (
    <>
      {blocks.map((b) => (
        <AppCard key={b.key} title={b.title}>
          {b.body}
        </AppCard>
      ))}
    </>
  ) : (
    <WebSection blocks={blocks} />
  );
}

/** 감독 / 저자 · 옮긴이 */
function peopleRows(work: WorkInfo, edition: EditionDetail | null): InfoRow[] {
  const names = (role: string) =>
    work.creators
      .filter((c) => c.role === role)
      .map((c) => c.name)
      .join(', ');
  const rows: [string, string | null][] =
    work.type === 'movie'
      ? [['감독', names('director')]]
      : [
          ['저자', names('author')],
          ['옮긴이', edition?.translator || names('translator')],
        ];
  return rows
    .filter((r): r is [string, string] => !!r[1])
    .map(([label, value]) => ({ label, value }));
}

function Rows({ rows, layout }: { rows: InfoRow[]; layout: Layout }) {
  return (
    <View style={styles.rows}>
      {rows.map((r) => (
        <View key={r.label} style={styles.row}>
          <Text
            variant={layout === 'web' ? 'body' : 'caption'}
            color="textSecondary"
            style={layout === 'web' ? styles.labelWeb : styles.label}>
            {r.label}
          </Text>
          <Text variant={layout === 'web' ? 'body' : 'caption'} style={styles.value} selectable>
            {r.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** 주요 출연 — 이름 · 배역, 앱 2열 · 웹 4열 */
function Cast({ work, layout }: { work: WorkInfo; layout: Layout }) {
  return (
    <View style={styles.castGrid} accessibilityLabel="주요 출연">
      {work.cast.map((c) => (
        <View key={c.name} style={[styles.castItem, layout === 'web' && styles.castItemWeb]}>
          <Text variant={layout === 'web' ? 'bodyMedium' : 'caption'} numberOfLines={1}>
            {c.name}
          </Text>
          {c.character ? (
            <Text variant="small" color="textSecondary" numberOfLines={1}>
              {c.character} 역
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** 장르 — 누르는 칩이 아니라 표시만 */
function Tags({ labels }: { labels: string[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tags}>
      {labels.map((l) => (
        <View
          key={l}
          style={[styles.tag, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text variant="caption">{l}</Text>
        </View>
      ))}
    </View>
  );
}

/** 작품 소개 — 길면 5줄로 접고 "더 보기" */
function Overview({ text, source }: { text: string; source: string | null }) {
  const long = isLongOverview(text);
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.overview}>
      <Text numberOfLines={long && !open ? FOLDED_LINES : undefined} style={styles.overviewText}>
        {text}
      </Text>
      <View style={styles.overviewFoot}>
        {long ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            hitSlop={10}
            onPress={() => setOpen((v) => !v)}>
            <Text variant="caption" style={styles.link}>
              {open ? '접기' : '더 보기'}
            </Text>
          </Pressable>
        ) : null}
        <View style={styles.flex} />
        {source ? (
          <Text variant="small" color="textSecondary">
            정보 제공 · {source}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function AppCard({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** 웹 — "작품 정보" 제목 아래 정보별 카드. 작은 카드는 나란히(좁으면 줄바꿈), 넓은 카드는 폭 전체 */
function WebSection({ blocks }: { blocks: Block[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.webSection}>
      <Text variant="title" accessibilityRole="header">
        작품 정보
      </Text>
      <View style={styles.webGrid}>
        {blocks.map((b) => (
          <View
            key={b.key}
            style={[
              styles.webCard,
              b.wide ? styles.webCardWide : styles.webCardSmall,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}>
            <Text variant="heading" accessibilityRole="header">
              {b.title}
            </Text>
            {b.body}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { padding: spacing.lg, borderRadius: radius.card, gap: spacing.md },
  rows: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  label: { width: 64 },
  labelWeb: { width: 88 },
  value: { flex: 1 },
  castGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  castItem: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    gap: 2,
    width: '50%',
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tag: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  overview: { gap: spacing.sm },
  overviewText: { maxWidth: 720 },
  overviewFoot: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  link: { textDecorationLine: 'underline' },
  castItemWeb: { width: '25%', minWidth: 140 },
  webSection: { gap: spacing.lg },
  webGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  webCard: { padding: spacing.xl, borderRadius: radius.card, borderWidth: 1, gap: spacing.md },
  webCardSmall: { flexGrow: 1, flexBasis: 280, minWidth: 0 },
  webCardWide: { width: '100%' },
});
