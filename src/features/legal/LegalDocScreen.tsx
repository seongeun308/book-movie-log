import { Link, Stack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { BodyText } from '@/components/BodyText';
import { PageContainer } from '@/components/PageContainer';
import { Text } from '@/components/Text';
import { WebPageHead } from '@/components/WebPageHead';
import { fillLegal, hasUnfilled, LEGAL } from '@/lib/legal';
import { isWeb, useIsWideWeb, type WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import type { LegalBlock, LegalDocument } from './documents/types';

/** 웹 본문 폭 — 긴 글이라 한 줄 길이를 줄임 (SCREENS §5 "긴 글은 한 줄 길이를 제한") */
const READING_WIDTH = 760;
/** 이 칸 수까지만 넓은 웹에서 표로, 넘으면(국외 이전 표 7칸) 항상 행별 카드 */
const TABLE_MAX_COLUMNS = 3;

export type LegalKind = 'terms' | 'privacy';

const OTHER: Record<LegalKind, { href: '/terms' | '/privacy'; label: string }> = {
  terms: { href: '/privacy', label: '개인정보 처리방침 보기' },
  privacy: { href: '/terms', label: '이용약관 보기' },
};

/**
 * 이용약관 · 개인정보 처리방침 (설정 18 · W8 맨 아래, 로그인 01 · W9 안내에서 들어옴).
 * 로그인 없이 열리는 공개 라우트 — 스토어 등록용 웹 URL `/terms` · `/privacy`.
 */
export function LegalDocScreen({ doc, kind }: { doc: LegalDocument; kind: LegalKind }) {
  const { colors } = useTheme();
  const wide = useIsWideWeb();
  const draft = hasUnfilled(`${LEGAL.operator}${LEGAL.contactEmail}${LEGAL.effectiveDate}`);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={isWeb ? styles.scrollWeb : styles.scroll}>
      <Stack.Screen options={{ title: doc.title, ...(isWeb && { headerShown: false }) }} />
      <PageContainer maxWidth={READING_WIDTH} flush={!isWeb} style={styles.page}>
        {isWeb ? <WebPageHead backLabel="돌아가기" fallback="/" title={doc.title} /> : null}

        {draft ? (
          <View style={[styles.note, { backgroundColor: colors.surface }]}>
            <Text variant="caption" color="textSecondary">
              초안 — 운영자 정보와 시행일이 아직 채워지지 않았어요.
            </Text>
          </View>
        ) : null}

        <Text variant="caption" color="textSecondary">
          시행일 {fillLegal(LEGAL.effectiveDate)}
        </Text>

        {doc.intro.map((b, i) => (
          <Block key={i} block={b} wide={wide} />
        ))}

        {isWeb ? <Toc doc={doc} /> : null}

        {doc.sections.map((s) => (
          <View key={s.id} nativeID={`legal-${s.id}`} style={styles.section}>
            <Text variant="heading" accessibilityRole="header" aria-level={2}>
              {s.heading}
            </Text>
            {s.blocks.map((b, i) => (
              <Block key={i} block={b} wide={wide} />
            ))}
          </View>
        ))}

        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Text>
            <Link href={OTHER[kind].href} replace style={styles.underline}>
              {OTHER[kind].label}
            </Link>
          </Text>
        </View>
      </PageContainer>
    </ScrollView>
  );
}

/** 웹 목차 — 누르면 그 조항으로 스크롤 (RN Web 은 nativeID 를 DOM id 로 씀) */
function Toc({ doc }: { doc: LegalDocument }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="list"
      style={[styles.toc, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text variant="bodyMedium">목차</Text>
      {doc.sections.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="link"
          onPress={() =>
            document
              .getElementById(`legal-${s.id}`)
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
          style={({ hovered }: WebPressState) => ({ opacity: hovered ? 0.7 : 1 })}>
          <Text variant="caption" color="textSecondary">
            {s.heading}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Block({ block, wide }: { block: LegalBlock; wide: boolean }) {
  const { colors } = useTheme();
  switch (block.type) {
    case 'p':
      return <BodyText style={styles.para}>{fillLegal(block.text)}</BodyText>;
    case 'note':
      return (
        <View style={[styles.note, { backgroundColor: colors.surface }]}>
          <BodyText style={styles.para}>{fillLegal(block.text)}</BodyText>
        </View>
      );
    case 'list':
    case 'ol':
      return (
        <View style={styles.list} accessibilityRole="list">
          {block.items.map((item, i) => (
            <View key={i} style={styles.listItem}>
              <Text color="textSecondary" style={styles.bullet}>
                {block.type === 'ol' ? `${i + 1}.` : '•'}
              </Text>
              <BodyText style={[styles.para, styles.flex]}>{fillLegal(item)}</BodyText>
            </View>
          ))}
        </View>
      );
    case 'table':
      return wide && block.head.length <= TABLE_MAX_COLUMNS ? (
        <Table head={block.head} rows={block.rows} />
      ) : (
        <View style={styles.cards}>
          {block.rows.map((row, r) => (
            <View
              key={r}
              style={[
                styles.rowCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}>
              {row.map((cell, c) => (
                <View key={c} style={styles.cardField}>
                  <Text variant="caption" color="textSecondary">
                    {block.head[c]}
                  </Text>
                  <BodyText style={c === 0 ? styles.cardTitle : styles.para}>
                    {fillLegal(cell)}
                  </BodyText>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
  }
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  const { colors } = useTheme();
  const cell = (text: string, c: number, header?: boolean) => (
    <View
      key={c}
      style={[styles.cell, c === 0 && styles.firstCell, { borderColor: colors.border }]}>
      {header ? (
        <Text variant="caption" color="textSecondary">
          {text}
        </Text>
      ) : (
        <BodyText variant="caption" style={c === 0 ? styles.cellTitle : undefined}>
          {fillLegal(text)}
        </BodyText>
      )}
    </View>
  );
  return (
    <View style={[styles.table, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <View style={[styles.tr, { backgroundColor: colors.surface }]}>
        {head.map((h, c) => cell(h, c, true))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={[styles.tr, styles.trBorder, { borderTopColor: colors.border }]}>
          {row.map((t, c) => cell(t, c))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  scrollWeb: { paddingTop: spacing.xl, paddingBottom: 80 },
  page: { gap: spacing.lg },
  section: { gap: spacing.md, paddingTop: spacing.lg, scrollMarginTop: spacing.xl } as ViewStyle,
  para: { lineHeight: 24 },
  flex: { flex: 1 },
  note: { borderRadius: radius.card, padding: spacing.lg },
  list: { gap: spacing.sm },
  listItem: { flexDirection: 'row', gap: spacing.sm },
  bullet: { minWidth: 16, lineHeight: 24 },
  cards: { gap: spacing.sm },
  rowCard: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardField: { gap: spacing.xxs },
  cardTitle: { lineHeight: 24, fontFamily: fonts.sansMedium },
  table: { borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  tr: { flexDirection: 'row' },
  trBorder: { borderTopWidth: StyleSheet.hairlineWidth },
  cell: { flex: 2, padding: spacing.md, borderLeftWidth: StyleSheet.hairlineWidth },
  firstCell: { flex: 1, borderLeftWidth: 0 },
  cellTitle: { fontFamily: fonts.sansMedium },
  toc: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.lg,
    marginTop: spacing.lg,
  },
  underline: { textDecorationLine: 'underline' },
});
