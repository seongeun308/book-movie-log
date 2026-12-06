import { Link, router } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Placeholder } from '@/components/Placeholder';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { useSession, useSignOut } from '@/queries/auth';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

/** 17 MY — 테마 전환은 18 설정 항목을 미리 노출 (M0 다크 토큰 확인용) */
export function MyScreen() {
  const { preference, setPreference, colors } = useTheme();
  const { session } = useSession();
  const signOut = useSignOut();
  const user = session?.user;
  const provider = PROVIDER_LABEL[user?.app_metadata.provider ?? ''] ?? user?.app_metadata.provider;

  const confirmSignOut = () => {
    Alert.alert('로그아웃할까요?', undefined, [
      { text: '취소', style: 'cancel' },
      {
        text: '로그아웃',
        style: 'destructive',
        onPress: () =>
          signOut.mutate(undefined, {
            onError: (e) => Alert.alert('로그아웃하지 못했어요', e.message),
          }),
      },
    ]);
  };
  return (
    <Screen scroll>
      <Text variant="title">MY</Text>
      <Placeholder title="프로필 · 누적 기록 수" milestone="M8" />
      <View style={[styles.menu, { backgroundColor: colors.card }]}>
        <MenuRow label="리뷰 모아보기" icon="text.quote" onPress={() => router.push('/reviews')} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <MenuRow
          label="문장 카드 모아보기"
          icon="rectangle.on.rectangle"
          onPress={() => router.push('/quotes')}
        />
      </View>
      <View style={{ gap: spacing.sm }}>
        <Text variant="heading">테마</Text>
        <Segmented<ThemePreference>
          options={[
            { value: 'system', label: '시스템' },
            { value: 'light', label: '라이트' },
            { value: 'dark', label: '다크' },
          ]}
          value={preference}
          onChange={setPreference}
        />
      </View>
      <View style={{ gap: spacing.sm }}>
        <Text variant="heading">로그인 계정</Text>
        <Text color="textSecondary">
          {[provider, user?.email].filter(Boolean).join(' · ') || '알 수 없음'}
        </Text>
        <Button
          label="로그아웃"
          variant="secondary"
          loading={signOut.isPending}
          onPress={confirmSignOut}
        />
      </View>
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

function MenuRow({ label, icon, onPress }: { label: string; icon: SFSymbol; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
      <SymbolView name={icon} tintColor={colors.text} size={18} />
      <Text style={styles.flex}>{label}</Text>
      <SymbolView name="chevron.right" tintColor={colors.textSecondary} size={12} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  menu: { borderRadius: radius.card, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: hitSize + 8 },
  flex: { flex: 1 },
  divider: { height: StyleSheet.hairlineWidth },
});

const PROVIDER_LABEL: Record<string, string> = {
  apple: 'Apple',
  google: 'Google',
  kakao: '카카오',
};
