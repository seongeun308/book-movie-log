import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { findOverride, POSTER_LANGUAGE_LABEL, tmdbPosterUrl } from '@/domain/cover';
import { showSaveError } from '@/lib/saveError';
import { useResetCover, useSetTmdbPoster, useTmdbPosters } from '@/queries/covers';
import { useWorkDetail } from '@/queries/records';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { SheetBody } from '../record/StatusSheet';

export type PosterSheetParams = { workId: string };

const COLUMNS = 3;

/** 04 표지 바꾸기(영화) — TMDB 포스터 목록에서 고르기. 한국어 → 영어 → 글자 없는 판 순 */
export function PosterSheet() {
  const { workId } = useLocalSearchParams<PosterSheetParams>();
  const { colors } = useTheme();
  const detail = useWorkDetail(workId);
  const posters = useTmdbPosters(workId);
  const setPoster = useSetTmdbPoster(workId);
  const reset = useResetCover(workId);

  const work = detail.data?.work;
  const override = detail.data ? findOverride(detail.data.covers, { workId }) : undefined;
  const current = override?.tmdbPosterPath ?? null;

  const choose = (path: string) => {
    setPoster.mutate(path, {
      onSuccess: () => router.back(),
      onError: (e) => showSaveError(e, { retry: () => choose(path), what: '포스터를 바꾸지' }),
    });
  };
  const restore = () => {
    reset.mutate(
      { workId },
      {
        onSuccess: () => router.back(),
        onError: (e) => showSaveError(e, { retry: restore, what: '되돌리지' }),
      },
    );
  };

  return (
    <SheetBody caption="포스터 바꾸기" title={work?.title ?? ''}>
      {posters.isPending ? (
        <ActivityIndicator color={colors.textSecondary} style={styles.loading} />
      ) : posters.error ? (
        <View style={styles.message}>
          <Text color="textSecondary">{posters.error.message}</Text>
          <Button label="다시 시도" variant="secondary" onPress={() => posters.refetch()} />
        </View>
      ) : !posters.data?.length ? (
        <Text color="textSecondary" style={styles.message}>
          고를 수 있는 포스터가 없어요.
        </Text>
      ) : (
        <View style={styles.grid}>
          {posters.data.map((p) => {
            const selected = p.path === current;
            const uri = tmdbPosterUrl(p.path, 'w342');
            const label = POSTER_LANGUAGE_LABEL[p.language ?? 'none'];
            return (
              <Pressable
                key={p.path}
                accessibilityRole="button"
                accessibilityLabel={`${label} 포스터`}
                accessibilityState={{ selected, disabled: setPoster.isPending }}
                disabled={setPoster.isPending}
                onPress={() => choose(p.path)}
                style={styles.cell}>
                <View
                  style={[
                    styles.poster,
                    {
                      backgroundColor: colors.surface,
                      borderColor: selected ? colors.text : 'transparent',
                    },
                  ]}>
                  {uri ? (
                    <Image
                      source={{ uri }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      transition={150}
                      cachePolicy="disk"
                    />
                  ) : null}
                  {selected ? (
                    <View style={[styles.check, { backgroundColor: colors.text }]}>
                      <SymbolView name="checkmark" tintColor={colors.background} size={12} />
                    </View>
                  ) : null}
                  {setPoster.isPending && setPoster.variables === p.path ? (
                    <View style={styles.busy}>
                      <ActivityIndicator color={colors.onOverlay} />
                    </View>
                  ) : null}
                </View>
                <Text variant="small" color="textSecondary">
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {override ? (
        <Button
          label="원래 포스터로 되돌리기"
          variant="secondary"
          onPress={restore}
          loading={reset.isPending}
          fullWidth
        />
      ) : null}
      <Text variant="small" color="textSecondary">
        포스터 제공: TMDB
      </Text>
    </SheetBody>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: spacing.xxl },
  message: { gap: spacing.md, paddingVertical: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  cell: { width: `${100 / COLUMNS}%`, padding: spacing.xs, gap: spacing.xxs },
  poster: {
    aspectRatio: 2 / 3,
    borderRadius: radius.cover,
    borderWidth: 2,
    overflow: 'hidden',
  },
  check: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  busy: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
