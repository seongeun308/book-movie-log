import { router, Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import type { PersonTab } from '@/domain/person';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

import { Biography, MineSummary, PersonPhoto, PersonWorkRow } from './PersonParts';
import { TAB_LABEL, usePersonModel, type PersonModel } from './usePersonModel';

/**
 * 28 영화 인물 상세 (앱) — 머리(사진 · 이름 · 대표 분야 · 생년월일) → MY → 작품 목록(연출 / 출연) → 소개.
 * 웹 넓은 화면은 PersonScreen.web → PersonDetailWeb (W21).
 */
export function PersonScreen() {
  const model = usePersonModel();
  return (
    <PersonFrame model={model}>
      <PersonApp model={model} />
    </PersonFrame>
  );
}

/** 불러오는 중 · 실패 — 앱·웹 공통 */
export function PersonFrame({ model, children }: { model: PersonModel; children: ReactNode }) {
  const { colors } = useTheme();
  const { query } = model;
  if (model.tmdbId === null || (!query.isPending && !query.data)) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: '' }} />
        <Text color="textSecondary">
          {model.tmdbId === null
            ? '인물을 찾을 수 없어요.'
            : (query.error?.message ?? '인물 정보를 불러오지 못했어요.')}
        </Text>
        {model.tmdbId !== null ? (
          <Button label="다시 시도" variant="secondary" onPress={() => query.refetch()} />
        ) : null}
      </View>
    );
  }
  if (query.isPending) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: '' }} />
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }
  return <>{children}</>;
}

export function PersonApp({ model }: { model: PersonModel }) {
  const { colors } = useTheme();
  const { data, add } = model;
  if (!data) return null;
  const { person } = data;

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerShown: true,
          headerLeft:
            model.from === 'search'
              ? () => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="닫기"
                    hitSlop={4}
                    onPress={() => router.back()}
                    style={styles.headerButton}>
                    <SymbolView name="xmark" tintColor={colors.text} size={20} />
                  </Pressable>
                )
              : undefined,
        }}
      />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <PersonPhoto uri={person.profileUrl} name={person.name} width={96} />
          <View style={styles.meta}>
            {model.department ? (
              <Text variant="small" style={{ color: colors.movie }}>
                {model.department}
              </Text>
            ) : null}
            <Text variant="title" accessibilityRole="header" selectable>
              {person.name}
            </Text>
            {person.originalName ? (
              <Text variant="caption" color="textSecondary" selectable>
                {person.originalName}
              </Text>
            ) : null}
            {model.life ? (
              <Text variant="caption" color="textSecondary">
                {model.life}
              </Text>
            ) : null}
          </View>
        </View>

        <Card title="MY">
          <MineSummary
            mine={model.mine}
            loading={model.mineLoading}
            layout="app"
            from={model.from}
          />
        </Card>

        {model.tab ? (
          <View style={[styles.card, styles.worksCard, { backgroundColor: colors.card }]}>
            <View style={styles.worksHead}>
              <Text variant="heading" accessibilityRole="header">
                작품
              </Text>
              {model.tabs.length > 1 ? (
                <Segmented<PersonTab>
                  options={model.tabs.map((t) => ({
                    value: t,
                    label: `${TAB_LABEL[t]} ${data[t].length}`,
                  }))}
                  value={model.tab}
                  onChange={model.setTab}
                />
              ) : (
                <Text variant="caption" color="textSecondary">
                  {TAB_LABEL[model.tab]} {model.works.length}
                </Text>
              )}
            </View>
            <View>
              {model.works.map((w) => (
                <PersonWorkRow
                  key={w.key}
                  item={w}
                  layout="app"
                  busy={add.importingId === w.sourceId}
                  disabled={add.pending}
                  onOpen={() => add.openDetail(w)}
                  onAdd={() => add.choose(w)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {person.biography ? (
          <Card title="소개">
            <Biography text={person.biography} layout="app" sources={person.sources} />
          </Card>
        ) : null}
      </ScrollView>
    </>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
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

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  top: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-end' },
  meta: { flex: 1, gap: spacing.xs },
  card: { padding: spacing.lg, borderRadius: radius.card, gap: spacing.md },
  // 줄은 카드 끝까지 눌리게 — 줄 안쪽 여백이 카드 여백을 대신
  worksCard: { paddingHorizontal: 0 },
  worksHead: { paddingHorizontal: spacing.lg, gap: spacing.md },
  headerButton: {
    width: hitSize,
    height: hitSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
