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

/**
 * 04 · W3 아래쪽 작품 정보 — 기본 정보 → 감독/저자 · 주요 출연 → 카테고리 → 작품 소개.
 * 값이 없는 묶음은 통째로 숨김(빈 "준비 중" 칸은 두지 않음). app: 카드 여러 장 / web: 섹션 하나 안에 묶음.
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
  const blocks: { key: string; title: string; body: ReactNode }[] = [];

  if (rows.length) {
    blocks.push({ key: 'basic', title: '기본 정보', body: <Rows rows={rows} layout={layout} /> });
  }
  if (people.length || work.cast.length) {
    blocks.push({
      key: 'people',
      title: work.type === 'movie' ? (work.cast.length ? '감독 · 출연' : '감독') : '저자',
      body: (
        <>
          {people.length ? <Rows rows={people} layout={layout} /> : null}
          {work.cast.length ? <Cast work={work} layout={layout} /> : null}
        </>
      ),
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

/** 주요 출연 — 이름 · 배역, 2열 */
function Cast({ work, layout }: { work: WorkInfo; layout: Layout }) {
  return (
    <View style={styles.castGrid} accessibilityLabel="주요 출연">
      {work.cast.map((c) => (
        <View key={c.name} style={styles.castItem}>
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

/** 웹 — "작품 정보" 섹션 하나. 기본 정보·인물·카테고리는 왼쪽, 소개는 오른쪽(좁으면 아래로) */
function WebSection({ blocks }: { blocks: { key: string; title: string; body: ReactNode }[] }) {
  const { colors } = useTheme();
  const side = blocks.filter((b) => b.key !== 'overview');
  const overview = blocks.find((b) => b.key === 'overview');
  const block = (b: (typeof blocks)[number]) => (
    <View key={b.key} style={styles.webBlock}>
      <Text variant="heading" accessibilityRole="header">
        {b.title}
      </Text>
      {b.body}
    </View>
  );
  return (
    <View style={styles.webSection}>
      <Text variant="title" accessibilityRole="header">
        작품 정보
      </Text>
      <View style={[styles.webPanel, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {side.length ? <View style={styles.webSide}>{side.map(block)}</View> : null}
        {overview ? <View style={styles.webMain}>{block(overview)}</View> : null}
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
  webSection: { gap: spacing.lg },
  webPanel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xxl,
    padding: spacing.xl,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  webSide: { flexGrow: 1, flexBasis: 320, maxWidth: 440, gap: spacing.xl },
  webMain: { flexGrow: 2, flexBasis: 360, minWidth: 0 },
  webBlock: { gap: spacing.md },
});
