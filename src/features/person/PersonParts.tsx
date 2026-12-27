import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Fragment, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { StatusBadge } from '@/components/StatusBadge';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { formatDotDate, isLongOverview } from '@/domain/detail';
import type { InfoSource, PersonMine } from '@/domain/person';
import { formatRating } from '@/domain/rating';
import { statusLabel } from '@/domain/status';
import type { WebPressState } from '@/lib/responsive';
import type { PersonWork } from '@/queries/people';
import { useTheme } from '@/theme/ThemeProvider';
import { outlineButton } from '@/theme/buttons';
import { radius, spacing } from '@/theme/tokens';

type Layout = 'app' | 'web';

/** 인물 사진 — 없거나 실패하면 이름 첫 글자 */
export function PersonPhoto({
  uri,
  name,
  width,
}: {
  uri: string | null;
  name: string;
  width: number;
}) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const height = Math.round(width * 1.5);
  const box = { width, height, borderRadius: radius.cover, backgroundColor: colors.surface };
  if (!uri || failed === uri) {
    return (
      <View style={[box, styles.photoFallback]} accessible={false}>
        <Text variant="title" color="textSecondary">
          {name.slice(0, 1)}
        </Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={box}
      contentFit="cover"
      transition={150}
      onError={() => setFailed(uri)}
      accessibilityLabel={`${name} 사진`}
    />
  );
}

/** MY — 이 사람 작품 중 본 편수 · 평균 별점 · 가장 최근 기록 (내 기록에서 계산) */
export function MineSummary({
  mine,
  loading,
  layout,
  from,
  type = 'movie',
}: {
  mine: PersonMine | null;
  loading: boolean;
  layout: Layout;
  from: string | null;
  /** 책 저자면 "읽은 책 N권" */
  type?: 'movie' | 'book';
}) {
  const { colors } = useTheme();
  if (!mine) {
    return loading ? <ActivityIndicator color={colors.textSecondary} /> : null;
  }
  if (!mine.recorded) {
    return (
      <Text variant={layout === 'web' ? 'body' : 'caption'} color="textSecondary">
        {type === 'book'
          ? '아직 기록한 책이 없어요. 아래 저서에서 바로 기록해 보세요.'
          : '아직 기록한 작품이 없어요. 아래 작품에서 바로 기록해 보세요.'}
      </Text>
    );
  }
  const latest = mine.latest;
  const openLatest = () =>
    latest &&
    router.push({
      pathname: '/work/[id]',
      params: from ? { id: latest.workId, from } : { id: latest.workId },
    });
  return (
    <View style={[styles.mine, layout === 'web' && styles.mineWeb]}>
      <Stat
        label={type === 'book' ? '읽은 책' : '본 작품'}
        value={type === 'book' ? `${mine.watched}권` : `${mine.watched}편`}
        layout={layout}
      />
      <Stat
        label="평균 별점"
        value={mine.averageRating === null ? '—' : `★ ${formatRating(mine.averageRating)}`}
        layout={layout}
      />
      {latest ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`가장 최근 기록 ${latest.title}, 작품 상세 보기`}
          onPress={openLatest}
          style={({ hovered, pressed }: WebPressState) => [
            styles.stat,
            styles.latest,
            (hovered || pressed) && { opacity: 0.7 },
          ]}>
          <Text variant="small" color="textSecondary">
            가장 최근 기록
          </Text>
          <Text variant={layout === 'web' ? 'bodyMedium' : 'caption'} numberOfLines={1}>
            {latest.title}
          </Text>
          <Text variant="small" color="textSecondary" numberOfLines={1}>
            {[statusLabel(type, latest.status), latest.date ? formatDotDate(latest.date) : null]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Stat({ label, value, layout }: { label: string; value: string; layout: Layout }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} ${value}`}>
      <Text variant="small" color="textSecondary">
        {label}
      </Text>
      <Text variant={layout === 'web' ? 'title' : 'heading'}>{value}</Text>
    </View>
  );
}

/**
 * 작품 목록 한 줄 — 포스터 · 제목 · 연도 · 배역 · 내 상태 배지 · 바로 기록 +.
 * 누르면 작품 상세(저장 안 된 작품은 저장한 뒤), + 는 상태 고르기 (검색과 같은 흐름)
 */
export function PersonWorkRow({
  item,
  onOpen,
  onAdd,
  busy,
  disabled,
  layout,
  editions = 1,
}: {
  item: PersonWork;
  /** 책: 같은 책으로 묶인 판본 수 */
  editions?: number;
  onOpen: () => void;
  onAdd: () => void;
  busy: boolean;
  disabled: boolean;
  layout: Layout;
}) {
  const { colors } = useTheme();
  const book = item.type === 'book';
  const year = item.date?.slice(0, 4) ?? (book ? '출간일 미정' : '개봉일 미정');
  const meta = [
    year,
    book ? item.publisher : null,
    editions > 1 ? `판본 ${editions}` : null,
    item.character ? `${item.character} 역` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${item.title}, ${meta}, 상세 보기`}
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onOpen}
      style={({ hovered, pressed }: WebPressState) => [
        styles.row,
        layout === 'web' && [styles.rowWeb, { borderColor: colors.border }],
        {
          backgroundColor:
            hovered || pressed ? colors.surface : layout === 'web' ? colors.card : 'transparent',
        },
      ]}>
      <Cover
        uri={item.coverUrl}
        title={item.title}
        type={item.type}
        width={layout === 'web' ? 64 : 48}
      />
      <View style={styles.rowBody}>
        <Text variant="bodyMedium" numberOfLines={2}>
          {item.title}
        </Text>
        <Text variant="caption" color="textSecondary" numberOfLines={1}>
          {meta}
        </Text>
        {item.originalTitle ? (
          <Text variant="small" color="textSecondary" numberOfLines={1}>
            {item.originalTitle}
          </Text>
        ) : null}
        {item.recorded ? (
          <View style={styles.badge}>
            <StatusBadge
              type={item.type}
              status={item.recorded.status}
              round={item.recorded.round}
            />
          </View>
        ) : item.otherEdition ? (
          <Text variant="small" color="textSecondary">
            다른 판본 기록 있음
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title} 기록하기`}
        disabled={disabled}
        onPress={onAdd}
        hitSlop={4}
        style={({ hovered, pressed }: WebPressState) => [
          styles.add,
          outlineButton(colors, hovered || pressed),
        ]}>
        {busy ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <SymbolView
            name={{ ios: 'plus', android: 'add', web: 'add' }}
            tintColor={colors.text}
            size={18}
          />
        )}
      </Pressable>
    </Pressable>
  );
}

/** 접었을 때 보여 줄 줄 수 */
const FOLDED_LINES = 5;

/** 출처를 모르는(예전 응답) 인물 약력은 TMDB */
const TMDB_ONLY: InfoSource[] = [{ label: 'TMDB', url: null }];

/**
 * 출처 표시 "정보 제공 · TMDB · 위키백과" — 주소가 있는 출처(위키백과: CC BY-SA)는 눌러서 원문으로.
 * TMDB 는 표시 의무 (README)
 */
export function SourceLine({ sources, align }: { sources: InfoSource[]; align?: 'right' }) {
  const { colors } = useTheme();
  if (!sources.length) return null;
  return (
    <Text variant="small" color="textSecondary" style={align === 'right' && styles.sourceRight}>
      정보 제공 ·{' '}
      {sources.map((s, i) => (
        <Fragment key={s.label}>
          {i ? ' · ' : ''}
          {s.url ? (
            <Text
              variant="small"
              accessibilityRole="link"
              accessibilityHint="원문 페이지를 열어요"
              style={[styles.sourceLink, { color: colors.textSecondary }]}
              onPress={() => void WebBrowser.openBrowserAsync(s.url!)}>
              {s.label}
            </Text>
          ) : (
            s.label
          )}
        </Fragment>
      ))}
    </Text>
  );
}

/** 소개(약력) — 길면 접고 "더 보기". 아래에 실제로 쓴 출처 */
export function Biography({
  text,
  layout,
  sources,
}: {
  text: string;
  layout: Layout;
  sources?: InfoSource[] | null;
}) {
  const long = isLongOverview(text);
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.bio}>
      <Text
        variant={layout === 'web' ? 'body' : 'caption'}
        numberOfLines={long && !open ? FOLDED_LINES : undefined}
        style={styles.bioText}
        selectable>
        {text}
      </Text>
      <View style={styles.bioFoot}>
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
        <SourceLine sources={sources?.length ? sources : TMDB_ONLY} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sourceRight: { textAlign: 'right' },
  sourceLink: { textDecorationLine: 'underline' },
  photoFallback: { alignItems: 'center', justifyContent: 'center' },
  mine: { flexDirection: 'row', gap: spacing.lg },
  mineWeb: { gap: spacing.xxl },
  stat: { gap: 2, minWidth: 64 },
  latest: { flex: 1, minWidth: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  rowWeb: {
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  rowBody: { flex: 1, gap: 2, minWidth: 0 },
  badge: { marginTop: 2 },
  add: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bio: { gap: spacing.sm },
  bioText: { maxWidth: 720 },
  bioFoot: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  link: { textDecorationLine: 'underline' },
});
