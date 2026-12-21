import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CardGrid } from '@/components/CardGrid';
import { FullBleed, PageContainer } from '@/components/PageContainer';
import { Text } from '@/components/Text';
import { Biography, MineSummary, PersonPhoto, PersonWorkRow } from '@/features/person/PersonParts';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { AuthorSource, authorLine, biographySources, SameNameNotice } from './AuthorParts';
import type { AuthorModel } from './useAuthorModel';

/**
 * W21 책 저자 상세 (웹 ≥768px) — 기능은 28 과 같고 배치는 영화 인물 W21 과 같음.
 * 히어로(사진 · 이름 · 직업 · 생년) → MY(읽은 책) → 저서(2열 카드).
 */
export function AuthorDetailWeb({ model }: { model: AuthorModel }) {
  const { colors } = useTheme();
  const { data, add } = model;
  if (!data) return null;
  const { author } = data;
  const line = authorLine(author);

  return (
    <>
      <Stack.Screen options={{ headerShown: false, title: author.name }} />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.scroll}>
        <FullBleed style={[styles.hero, { backgroundColor: colors.book }]}>
          {author.photoUrl ? (
            <Image
              source={{ uri: author.photoUrl }}
              blurRadius={40}
              contentFit="cover"
              style={[StyleSheet.absoluteFill, styles.heroImage]}
              accessible={false}
            />
          ) : null}
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: colors.scrim,
              },
            ]}
          />
          <PageContainer style={styles.heroInner}>
            <View style={styles.photoWrap}>
              <PersonPhoto uri={author.photoUrl} name={author.name} width={180} />
            </View>
            <View style={styles.heroMeta}>
              <Text variant="caption" style={{ color: colors.book }}>
                책 · 저자
              </Text>
              <Text variant="title" style={styles.heroTitle} accessibilityRole="header" selectable>
                {author.name}
              </Text>
              {author.originalName ? (
                <Text color="textSecondary" selectable>
                  {author.originalName}
                </Text>
              ) : null}
              {line ? <Text color="textSecondary">{line}</Text> : null}
              <Text variant="caption" color="textSecondary">
                저서 {model.books.length}권
              </Text>
            </View>
          </PageContainer>
        </FullBleed>

        <PageContainer style={styles.body}>
          {data.byName ? <SameNameNotice layout="web" /> : null}

          <Section title="MY" sub="내 기록에서">
            <View
              style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MineSummary
                mine={model.mine}
                loading={model.mineLoading}
                layout="web"
                from={null}
                type="book"
              />
            </View>
          </Section>

          <Section title="저서" sub={`${model.books.length}권`}>
            {model.books.length ? (
              <CardGrid minItemWidth={360} maxColumns={2} gap={spacing.md}>
                {model.books.map(({ item, editions }) => (
                  <PersonWorkRow
                    key={item.key}
                    item={item}
                    editions={editions}
                    layout="web"
                    busy={add.importingId === item.sourceId}
                    disabled={add.pending}
                    onOpen={() => add.openDetail(item)}
                    onAdd={() => add.choose(item)}
                  />
                ))}
              </CardGrid>
            ) : (
              <Text color="textSecondary">찾은 저서가 없어요.</Text>
            )}
            {author.biography ? null : <AuthorSource author={author} byName={data.byName} />}
          </Section>

          {author.biography ? (
            <Section title="소개">
              <View
                style={[
                  styles.panel,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}>
                <Biography
                  text={author.biography}
                  layout="web"
                  sources={biographySources(author)}
                />
              </View>
              <AuthorSource author={author} byName={data.byName} />
            </Section>
          ) : null}
        </PageContainer>
      </ScrollView>
    </>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {sub ? (
          <Text variant="caption" color="textSecondary">
            {sub}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.xxxl * 2 },
  hero: { overflow: 'hidden' },
  heroImage: { transform: [{ scale: 1.2 }], opacity: 0.9 },
  heroInner: {
    flexDirection: 'row',
    gap: spacing.xxl,
    paddingVertical: spacing.xxxl,
    alignItems: 'flex-end',
  },
  photoWrap: { borderRadius: radius.cover, boxShadow: '0 8px 28px rgba(0,0,0,0.25)' } as object,
  heroMeta: { flex: 1, gap: spacing.xs, minWidth: 0 },
  heroTitle: { fontSize: 30, lineHeight: 40 },
  body: { paddingTop: spacing.xxxl, gap: 56 },
  section: { gap: spacing.lg },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md, flexWrap: 'wrap' },
  panel: { padding: spacing.xl, borderRadius: radius.card, borderWidth: 1, gap: spacing.lg },
});
