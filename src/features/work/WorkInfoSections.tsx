import { useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { basicInfoRows, isLongOverview, type InfoRow } from '@/domain/detail';
import { genreName } from '@/domain/genre';
import { TOC_FOLDED_LINES, tocLines, type TocLine } from '@/domain/workExtras';
import { openAuthor } from '@/features/author/openAuthor';
import { openPerson } from '@/features/person/openPerson';
import type { WebPressState } from '@/lib/responsive';
import type { Creator, EditionDetail, WorkInfo } from '@/queries/records';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

import { RelatedBookList, useRelatedBooks } from './RelatedBooks';

type Layout = 'app' | 'web';

/** 소개 출처 표시 (TMDB 는 표시 의무 — README) */
const SOURCE_LABEL: Record<string, string> = { tmdb: 'TMDB', kakao: '카카오 책', kobis: 'KOBIS' };

/** 접었을 때 보여 줄 줄 수 */
const FOLDED_LINES = 5;

type Block = { key: string; title: string; body: ReactNode; wide?: boolean };

/**
 * 04 · W3 아래쪽 작품 정보 — 기본 정보 → 감독/저자 → 출연 → 카테고리 → 작품 소개 → 목차(책) →
 * 이 저자의 다른 책(책) / 원작 책(영화).
 * 정보마다 카드 한 장. 값이 없는 카드는 통째로 숨김(빈 "준비 중" 칸은 두지 않음).
 * app: 카드를 세로로 / web: 작은 카드는 한 줄에 나란히, 출연·소개·목차·관련 책은 폭 전체.
 */
export function WorkInfoSections({
  work,
  edition,
  editions,
  layout,
}: {
  work: WorkInfo;
  edition: EditionDetail | null;
  /** 이 작품의 판본 전부 — 이 저자의 다른 책에서 같은 책을 빼는 데 씀 */
  editions: EditionDetail[];
  layout: Layout;
}) {
  const related = useRelatedBooks(work, editions);
  const rows = basicInfoRows(work, edition);
  const people = peopleRows(work, edition);
  const blocks: Block[] = [];

  if (rows.length) {
    blocks.push({ key: 'basic', title: '기본 정보', body: <Rows rows={rows} layout={layout} /> });
  }
  const directors = work.type === 'movie' ? work.creators.filter((c) => c.role === 'director') : [];
  const authors = work.type === 'book' ? work.creators.filter((c) => c.role === 'author') : [];
  const translator = people.find((r) => r.label === '옮긴이');
  if (authors.length) {
    // 책 저자 — 이름을 눌러 저자 상세로 (전거번호가 있으면 전거, 없으면 이름). 옮긴이는 링크 없음
    const names = <PersonNames people={authors} layout={layout} />;
    blocks.push({
      key: 'people',
      title: translator ? '저자 · 옮긴이' : '저자',
      body: translator ? (
        <View style={styles.rows}>
          <LabeledRow label="저자" layout={layout}>
            {names}
          </LabeledRow>
          <LabeledRow label="옮긴이" layout={layout}>
            <Text variant={layout === 'web' ? 'body' : 'caption'} selectable>
              {translator.value}
            </Text>
          </LabeledRow>
        </View>
      ) : (
        names
      ),
    });
  } else if (directors.some((d) => d.tmdbId)) {
    // 영화 감독 — TMDB 인물 id 가 있으면 이름을 눌러 인물 상세로 (28 · W21)
    blocks.push({
      key: 'people',
      title: '감독',
      body: <PersonNames people={directors} layout={layout} />,
    });
  } else if (people.length) {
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
  const toc = work.type === 'book' ? tocLines(work.toc) : [];
  if (toc.length) {
    blocks.push({
      key: 'toc',
      title: '목차',
      body: <Toc lines={toc} layout={layout} />,
      wide: true,
    });
  }
  if (related) {
    blocks.push({
      key: related.key,
      title: related.title,
      body: <RelatedBookList related={related} layout={layout} />,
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

function LabeledRow({
  label,
  layout,
  children,
}: {
  label: string;
  layout: Layout;
  children: ReactNode;
}) {
  return (
    <View style={styles.row}>
      <Text
        variant={layout === 'web' ? 'body' : 'caption'}
        color="textSecondary"
        style={layout === 'web' ? styles.labelWeb : styles.label}>
        {label}
      </Text>
      <View style={styles.value}>{children}</View>
    </View>
  );
}

/** 검색 시트 위에서 연 상세면 인물 상세도 같은 방식(닫기 버튼)으로 */
function usePersonOpener() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return (tmdbId: number) => openPerson(tmdbId, from === 'search' ? 'search' : null);
}

function useAuthorOpener() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return (c: Creator) => openAuthor(c, from === 'search' ? 'search' : null);
}

/**
 * 감독 · 저자 이름 — 영화 감독은 인물 id 가 있는 사람만 링크(없으면 KOBIS 등, 글자만),
 * 책 저자는 모두 링크 (전거 없으면 이름 기반 페이지)
 */
function PersonNames({ people, layout }: { people: Creator[]; layout: Layout }) {
  const { colors } = useTheme();
  const openMovie = usePersonOpener();
  const openBook = useAuthorOpener();
  return (
    <View style={styles.names}>
      {people.map((p, i) => {
        const tmdbId = p.tmdbId;
        const open =
          p.role === 'author' ? () => openBook(p) : tmdbId ? () => openMovie(tmdbId) : null;
        const sep = i < people.length - 1 ? ',' : '';
        return open ? (
          <Pressable
            key={`${p.name}-${i}`}
            accessibilityRole="link"
            accessibilityLabel={`${p.name}, ${p.role === 'author' ? '저자' : '인물'} 정보 보기`}
            hitSlop={6}
            onPress={open}
            style={({ hovered, pressed }: WebPressState) => [
              styles.nameLink,
              (hovered || pressed) && { backgroundColor: colors.surface },
            ]}>
            <Text variant={layout === 'web' ? 'body' : 'caption'} style={styles.linkText}>
              {p.name}
            </Text>
            <Text variant={layout === 'web' ? 'body' : 'caption'} color="textSecondary">
              ›{sep}
            </Text>
          </Pressable>
        ) : (
          <Text key={`${p.name}-${i}`} variant={layout === 'web' ? 'body' : 'caption'} selectable>
            {p.name}
            {sep}
          </Text>
        );
      })}
    </View>
  );
}

/** 주요 출연 — 이름 · 배역, 앱 2열 · 웹 4열. 인물 id 가 있으면 눌러 인물 상세로 */
function Cast({ work, layout }: { work: WorkInfo; layout: Layout }) {
  const { colors } = useTheme();
  const open = usePersonOpener();
  return (
    <View style={styles.castGrid} accessibilityLabel="주요 출연">
      {work.cast.map((c) => {
        const id = c.tmdbId;
        const body = (
          <>
            <Text
              variant={layout === 'web' ? 'bodyMedium' : 'caption'}
              numberOfLines={1}
              style={id ? styles.linkText : undefined}>
              {c.name}
            </Text>
            {c.character ? (
              <Text variant="small" color="textSecondary" numberOfLines={1}>
                {c.character} 역
              </Text>
            ) : null}
          </>
        );
        return id ? (
          <Pressable
            key={c.name}
            accessibilityRole="link"
            accessibilityLabel={`${c.name}${c.character ? `, ${c.character} 역` : ''}, 인물 정보 보기`}
            onPress={() => open(id)}
            style={({ hovered, pressed }: WebPressState) => [
              styles.castItem,
              layout === 'web' && styles.castItemWeb,
              styles.castLink,
              (hovered || pressed) && { backgroundColor: colors.surface },
            ]}>
            {body}
          </Pressable>
        ) : (
          <View key={c.name} style={[styles.castItem, layout === 'web' && styles.castItemWeb]}>
            {body}
          </View>
        );
      })}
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
            style={styles.fold}
            onPress={() => setOpen((v) => !v)}>
            <Text variant="caption" style={Platform.OS !== 'web' && styles.link}>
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

/** 목차 — 하위 항목은 들여 쓰고 작게, 길면 TOC_FOLDED_LINES 줄로 접음. 출처 표시 */
function Toc({ lines, layout }: { lines: TocLine[]; layout: Layout }) {
  const [open, setOpen] = useState(false);
  const long = lines.length > TOC_FOLDED_LINES + 2;
  const shown = long && !open ? lines.slice(0, TOC_FOLDED_LINES) : lines;
  return (
    <View style={styles.overview}>
      <View style={styles.toc} accessibilityLabel="목차">
        {shown.map((l, i) => (
          <Text
            key={i}
            variant={l.depth ? 'caption' : layout === 'web' ? 'body' : 'caption'}
            color={l.depth ? 'textSecondary' : 'text'}
            style={l.depth ? styles.tocSub : undefined}
            selectable>
            {l.text}
          </Text>
        ))}
      </View>
      <View style={styles.overviewFoot}>
        {long ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            style={styles.fold}
            onPress={() => setOpen((v) => !v)}>
            <Text variant="caption" style={Platform.OS !== 'web' && styles.link}>
              {open ? '접기' : `더 보기 (${lines.length - TOC_FOLDED_LINES}줄)`}
            </Text>
          </Pressable>
        ) : null}
        <View style={styles.flex} />
        <Text variant="small" color="textSecondary">
          정보 제공 · 국립중앙도서관
        </Text>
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
  toc: { gap: spacing.xs, maxWidth: 720 },
  tocSub: { paddingLeft: spacing.lg },
  overviewText: { maxWidth: 720 },
  overviewFoot: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  link: { textDecorationLine: 'underline' },
  // 누르는 영역 44 — 웹은 hitSlop 이 안 먹어 실제 크기로 키우고, 늘어난 만큼 바깥 여백을 당김
  fold: { minHeight: hitSize, marginVertical: -spacing.md, justifyContent: 'center' },
  castItemWeb: { width: '25%', minWidth: 140 },
  castLink: { borderRadius: radius.button },
  names: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  nameLink: {
    flexDirection: 'row',
    gap: 2,
    borderRadius: radius.button,
    paddingHorizontal: spacing.xxs,
    marginHorizontal: -spacing.xxs,
  },
  linkText: { textDecorationLine: 'underline' },
  webSection: { gap: spacing.lg },
  webGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  webCard: { padding: spacing.xl, borderRadius: radius.card, borderWidth: 1, gap: spacing.md },
  webCardSmall: { flexGrow: 1, flexBasis: 280, minWidth: 0 },
  webCardWide: { width: '100%' },
});
