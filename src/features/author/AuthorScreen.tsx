import { router, Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  Biography,
  MineSummary,
  PersonPhoto,
  PersonWorkRow,
} from '@/features/person/PersonParts';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

import { AuthorSource, authorLine, biographySources, SameNameNotice } from './AuthorParts';
import { useAuthorModel, type AuthorModel } from './useAuthorModel';

/**
 * 28 책 저자 상세 (앱) — 머리(사진 · 이름 · 직업 · 생년) → MY(읽은 책) → 저서.
 * 전거가 없어 이름으로 찾은 페이지는 동명이인 안내. 웹 넓은 화면은 AuthorScreen.web → AuthorDetailWeb (W21).
 */
export function AuthorScreen() {
  const model = useAuthorModel();
  return (
    <AuthorFrame model={model}>
      <AuthorApp model={model} />
    </AuthorFrame>
  );
}

/** 불러오는 중 · 실패 — 앱·웹 공통 */
export function AuthorFrame({ model, children }: { model: AuthorModel; children: ReactNode }) {
  const { colors } = useTheme();
  const { query } = model;
  if (!model.ref || (!query.isPending && !query.data)) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: '' }} />
        <Text color="textSecondary">
          {!model.ref
            ? '저자를 찾을 수 없어요.'
            : (query.error?.message ?? '저자 정보를 불러오지 못했어요.')}
        </Text>
        {model.ref ? (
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

export function AuthorApp({ model }: { model: AuthorModel }) {
  const { colors } = useTheme();
  const { data, add } = model;
  if (!data) return null;
  const { author } = data;
  const line = authorLine(author);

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
          <PersonPhoto uri={author.photoUrl} name={author.name} width={96} />
          <View style={styles.meta}>
            <Text variant="small" style={{ color: colors.book }}>
              저자
            </Text>
            <Text variant="title" accessibilityRole="header" selectable>
              {author.name}
            </Text>
            {author.originalName ? (
              <Text variant="caption" color="textSecondary" selectable>
                {author.originalName}
              </Text>
            ) : null}
            {line ? (
              <Text variant="caption" color="textSecondary">
                {line}
              </Text>
            ) : null}
          </View>
        </View>

        {data.byName ? <SameNameNotice layout="app" /> : null}

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text variant="heading" accessibilityRole="header">
            MY
          </Text>
          <MineSummary
            mine={model.mine}
            loading={model.mineLoading}
            layout="app"
            from={model.from}
            type="book"
          />
        </View>

        <View style={[styles.card, styles.worksCard, { backgroundColor: colors.card }]}>
          <View style={styles.worksHead}>
            <Text variant="heading" accessibilityRole="header">
              저서
            </Text>
            <Text variant="caption" color="textSecondary">
              {model.books.length}권
            </Text>
          </View>
          {model.books.length ? (
            <View>
              {model.books.map(({ item, editions }) => (
                <PersonWorkRow
                  key={item.key}
                  item={item}
                  editions={editions}
                  layout="app"
                  busy={add.importingId === item.sourceId}
                  disabled={add.pending}
                  onOpen={() => add.openDetail(item)}
                  onAdd={() => add.choose(item)}
                />
              ))}
            </View>
          ) : (
            <Text variant="caption" color="textSecondary" style={styles.worksHead}>
              찾은 저서가 없어요.
            </Text>
          )}
        </View>

        {author.biography ? (
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <Text variant="heading" accessibilityRole="header">
              소개
            </Text>
            <Biography text={author.biography} layout="app" sources={biographySources(author)} />
          </View>
        ) : null}

        <AuthorSource author={author} byName={data.byName} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  top: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-end' },
  meta: { flex: 1, gap: spacing.xs },
  card: { padding: spacing.lg, borderRadius: radius.card, gap: spacing.md },
  worksCard: { paddingHorizontal: 0 },
  worksHead: {
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  headerButton: {
    width: hitSize,
    height: hitSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
