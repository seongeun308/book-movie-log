import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CardGrid } from '@/components/CardGrid';
import { Chip } from '@/components/Chip';
import { FullBleed, PageContainer } from '@/components/PageContainer';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { Biography, MineSummary, PersonPhoto, PersonWorkRow } from './PersonParts';
import { TAB_LABEL, type PersonModel } from './usePersonModel';

/**
 * W21 영화 인물 상세 (웹 ≥768px) — 기능은 28 과 같고 배치만 다름. W3 작품 상세의 히어로 · 카드 스타일을 따름.
 * 사진을 흐리게 깐 히어로(사진 · 이름 · 대표 분야 · 생년월일) → MY → 작품(연출 / 출연 칩, 2열 카드) → 소개.
 */
export function PersonDetailWeb({ model }: { model: PersonModel }) {
  const { colors, scheme } = useTheme();
  const { data, add } = model;
  if (!data) return null;
  const { person } = data;

  return (
    <>
      <Stack.Screen options={{ headerShown: false, title: person.name }} />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.scroll}>
        <FullBleed style={[styles.hero, { backgroundColor: colors.movie }]}>
          {person.profileUrl ? (
            <Image
              source={{ uri: person.profileUrl }}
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
                backgroundColor:
                  scheme === 'dark' ? 'rgba(18,18,20,0.78)' : 'rgba(250,250,250,0.8)',
              },
            ]}
          />
          <PageContainer style={styles.heroInner}>
            <View style={styles.photoWrap}>
              <PersonPhoto uri={person.profileUrl} name={person.name} width={180} />
            </View>
            <View style={styles.heroMeta}>
              <Text variant="caption" style={{ color: colors.movie }}>
                {model.department ? `영화 · ${model.department}` : '영화 인물'}
              </Text>
              <Text variant="title" style={styles.heroTitle} accessibilityRole="header" selectable>
                {person.name}
              </Text>
              {person.originalName ? (
                <Text color="textSecondary" selectable>
                  {person.originalName}
                </Text>
              ) : null}
              {model.life ? <Text color="textSecondary">{model.life}</Text> : null}
              <Text variant="caption" color="textSecondary">
                {[
                  data.directing.length ? `연출 ${data.directing.length}편` : null,
                  data.acting.length ? `출연 ${data.acting.length}편` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          </PageContainer>
        </FullBleed>

        <PageContainer style={styles.body}>
          <Section title="MY" sub="내 기록에서">
            <Panel>
              <MineSummary mine={model.mine} loading={model.mineLoading} layout="web" from={null} />
            </Panel>
          </Section>

          {model.tab ? (
            <Section
              title="작품"
              right={
                <View accessibilityRole="tablist" style={styles.chips}>
                  {model.tabs.map((t) => (
                    <Chip
                      key={t}
                      label={`${TAB_LABEL[t]} ${data[t].length}`}
                      selected={model.tab === t}
                      onPress={() => model.setTab(t)}
                    />
                  ))}
                </View>
              }>
              <CardGrid minItemWidth={360} maxColumns={2} gap={spacing.md}>
                {model.works.map((w) => (
                  <PersonWorkRow
                    key={w.key}
                    item={w}
                    layout="web"
                    busy={add.importingId === w.sourceId}
                    disabled={add.pending}
                    onOpen={() => add.openDetail(w)}
                    onAdd={() => add.choose(w)}
                  />
                ))}
              </CardGrid>
            </Section>
          ) : null}

          {person.biography ? (
            <Section title="소개">
              <Panel>
                <Biography text={person.biography} layout="web" sources={person.sources} />
              </Panel>
            </Section>
          ) : null}
        </PageContainer>
      </ScrollView>
    </>
  );
}

function Section({
  title,
  sub,
  right,
  children,
}: {
  title: string;
  sub?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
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
        <View style={styles.flex} />
        {right}
      </View>
      {children}
    </View>
  );
}

function Panel({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.xxxl * 2 },
  flex: { flex: 1 },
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
  chips: { flexDirection: 'row', gap: spacing.sm },
  panel: { padding: spacing.xl, borderRadius: radius.card, borderWidth: 1, gap: spacing.lg },
});
