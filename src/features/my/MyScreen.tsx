import { Link, router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { toIsoDate } from '@/domain/date';
import { sinceLabel, summarizeMy } from '@/domain/my';
import { useBackupExport } from '@/features/backup/useBackupExport';
import { openDecor } from '@/features/decor/openDecor';
import { GoalsCard } from '@/features/goals/GoalsCard';
import { SettingsRow, SettingsSection } from '@/features/settings/SettingsRows';
import { useProfile } from '@/queries/profile';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

import { EditNicknameButton } from './EditNicknameButton';

const toLocalDate = (iso: string) => toIsoDate(new Date(iso));

/** 17 MY — 프로필 · 누적 수 · 올해 목표 · 메뉴. 아직 없는 기능(위젯)은 "준비 중" */
export function MyScreen() {
  const { colors } = useTheme();
  const profile = useProfile();
  const list = useWorkList();
  const summary = useMemo(() => summarizeMy(list.data ?? [], toLocalDate), [list.data]);
  const nickname = profile.data?.nickname ?? null;
  const backup = useBackupExport();

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Text variant="title">MY</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="설정"
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [styles.gear, { opacity: pressed ? 0.6 : 1 }]}>
          <SymbolView name="gearshape" tintColor={colors.text} size={22} />
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card }]}>
        <View style={styles.profile}>
          <View style={[styles.avatar, { backgroundColor: colors.surface }]}>
            <SymbolView name="person.fill" tintColor={colors.textSecondary} size={24} />
          </View>
          <View style={styles.flex}>
            <Text variant="heading" color={nickname ? 'text' : 'textSecondary'}>
              {nickname ?? '닉네임 없음'}
            </Text>
            <Text variant="caption" color="textSecondary">
              {list.data ? sinceLabel(summary.since) : ' '}
            </Text>
          </View>
          <EditNicknameButton current={nickname} />
        </View>
        <View style={styles.counts}>
          <Count label="영화" value={summary.movies} loading={!list.data} />
          <Count label="책" value={summary.books} loading={!list.data} />
          <Count
            label="리뷰"
            value={summary.reviews}
            loading={!list.data}
            onPress={() => router.push('/reviews')}
          />
          <Count
            label="문장"
            value={summary.quotes}
            loading={!list.data}
            onPress={() => router.push('/quotes')}
          />
        </View>
      </View>

      <GoalsCard />

      <SettingsSection>
        <SettingsRow label="찜한 작품" icon="heart" onPress={() => router.push('/favorites')} />
        <SettingsRow
          label="리뷰 모아보기"
          icon="text.quote"
          onPress={() => router.push('/reviews')}
        />
        <SettingsRow
          label="문장 카드 모아보기"
          icon="rectangle.on.rectangle"
          onPress={() => router.push('/quotes')}
        />
        <SettingsRow label="서재 꾸미기" icon="paintbrush" onPress={() => openDecor('wall')} />
        <SettingsRow
          label="올해의 기록 리캡"
          icon="sparkles"
          onPress={() => router.push('/recap')}
        />
        <SettingsRow label="홈 화면 위젯" icon="square.grid.2x2" comingSoon />
        <SettingsRow
          label="데이터 백업 · 내보내기"
          description={backup.pending ? '파일을 만드는 중…' : 'JSON · CSV'}
          icon="square.and.arrow.up"
          onPress={backup.pending ? undefined : backup.choose}
          trailing={backup.pending ? <ActivityIndicator /> : undefined}
        />
      </SettingsSection>

      {__DEV__ ? (
        <>
          <Link href="/dev/components" asChild>
            <Button label="컴포넌트 · 토큰 보기 (개발용)" variant="secondary" />
          </Link>
          <Link href="/dev/list-sample" asChild>
            <Button label="리스트 1,000건 샘플 (개발용)" variant="secondary" />
          </Link>
        </>
      ) : null}
    </Screen>
  );
}

function Count({
  label,
  value,
  loading,
  onPress,
}: {
  label: string;
  value: number;
  loading: boolean;
  onPress?: () => void;
}) {
  const body = (
    <>
      <Text variant="heading">{loading ? '–' : value.toLocaleString()}</Text>
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>
    </>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={`${label} ${value}`} style={styles.count}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${value}, 모아보기`}
      onPress={onPress}
      style={({ pressed }) => [styles.count, { opacity: pressed ? 0.6 : 1 }]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gear: { width: hitSize, height: hitSize, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.card, padding: spacing.lg, gap: spacing.lg },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  counts: { flexDirection: 'row' },
  count: { flex: 1, alignItems: 'center', gap: spacing.xxs, minHeight: hitSize },
});
