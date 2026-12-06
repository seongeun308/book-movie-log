import { Link, router } from 'expo-router';
import { useMemo } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { toIsoDate } from '@/domain/date';
import { normalizeNickname, sinceLabel, summarizeMy } from '@/domain/my';
import { SettingsRow, SettingsSection } from '@/features/settings/SettingsRows';
import { showSaveError } from '@/lib/saveError';
import { useProfile, useUpdateNickname } from '@/queries/profile';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';
import { Alert } from '@/lib/alert';

const toLocalDate = (iso: string) => toIsoDate(new Date(iso));

/** 17 MY — 프로필 · 누적 수 · 메뉴. 아직 없는 기능(Phase 2)은 "준비 중" */
export function MyScreen() {
  const { colors } = useTheme();
  const profile = useProfile();
  const list = useWorkList();
  const summary = useMemo(() => summarizeMy(list.data ?? [], toLocalDate), [list.data]);
  const nickname = profile.data?.nickname ?? null;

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

      <SettingsSection title="올해 목표">
        <SettingsRow label="책 · 영화 목표" icon="target" comingSoon />
      </SettingsSection>

      <SettingsSection>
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
        <SettingsRow label="서재 꾸미기" icon="paintbrush" comingSoon />
        <SettingsRow label="홈 화면 위젯" icon="square.grid.2x2" comingSoon />
        <SettingsRow label="데이터 백업 · 내보내기" icon="square.and.arrow.up" comingSoon />
        <SettingsRow label="다른 앱에서 가져오기" icon="square.and.arrow.down" comingSoon />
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

/** 프로필 수정 = 닉네임 (iOS 입력 알림). Android·웹은 Phase 2 */
function EditNicknameButton({ current }: { current: string | null }) {
  const update = useUpdateNickname();
  const save = (value: string | null) =>
    update.mutate(value, { onError: (e) => showSaveError(e, { retry: () => save(value) }) });

  const edit = () => {
    // Alert.prompt 는 iOS 와 웹(lib/alert.web)만 지원
    if (Platform.OS === 'android') {
      Alert.alert('프로필 수정', '준비 중이에요.');
      return;
    }
    Alert.prompt(
      '닉네임',
      '비워 두면 닉네임 없이 보여요.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '저장',
          onPress: (text?: string) => {
            const result = normalizeNickname(text ?? '');
            if (!result.ok) Alert.alert('저장할 수 없어요', result.error);
            else if (result.value !== current) save(result.value);
          },
        },
      ],
      'plain-text',
      current ?? '',
    );
  };

  return (
    <Button
      label="프로필 수정"
      variant="secondary"
      loading={update.isPending}
      onPress={edit}
      style={styles.edit}
    />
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
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  edit: { paddingHorizontal: spacing.md },
  counts: { flexDirection: 'row' },
  count: { flex: 1, alignItems: 'center', gap: spacing.xxs, minHeight: hitSize },
});
