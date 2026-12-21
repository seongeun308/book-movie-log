import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { linkedProviders, needsAppleReauth, unlinkNotes } from '@/domain/accountDeletion';
import { toIsoDate } from '@/domain/date';
import { summarizeMy } from '@/domain/my';
import { showSaveError } from '@/lib/saveError';
import { AuthCancelledError, useCanReauthApple, useSession } from '@/queries/auth';
import { useDeleteAccount } from '@/queries/profile';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

import { accountLabel } from './accountLabel';
import { Alert } from '@/lib/alert';

const toLocalDate = (iso: string) => toIsoDate(new Date(iso));

/**
 * 18 → 계정 삭제 확인 단계. 지워지는 것을 보여 주고, 확인 체크 → 마지막 알림에서 한 번 더.
 * Apple 계정(iOS)은 마지막 알림 뒤 Apple 재인증 → 서버가 Apple 토큰 해지 (domain/accountDeletion).
 * 성공하면 세션이 사라져 라우트 가드가 로그인 화면으로 보냄.
 */
export function DeleteAccountScreen() {
  const { colors } = useTheme();
  const { session } = useSession();
  const list = useWorkList();
  const remove = useDeleteAccount();
  const [checked, setChecked] = useState(false);
  const canReauthApple = useCanReauthApple();
  const providers = linkedProviders(session?.user.identities, session?.user.app_metadata.provider);
  const appleReauth = needsAppleReauth(providers, canReauthApple);
  const notes = unlinkNotes(providers, canReauthApple);

  const summary = useMemo(() => summarizeMy(list.data ?? [], toLocalDate), [list.data]);
  const counts = list.data
    ? `영화 ${summary.movies}편 · 책 ${summary.books}권 · 리뷰 ${summary.reviews}개 · 문장 카드 ${summary.quotes}장`
    : '모든 기록';

  const run = () =>
    remove.mutate(
      { appleReauth },
      {
        onError: (e) => {
          // Apple 재인증 창을 닫음 — 삭제하지 않고 조용히 그대로
          if (e instanceof AuthCancelledError) return;
          showSaveError(e, { retry: run, what: '계정 삭제' });
        },
      },
    );

  const confirm = () => {
    Alert.alert('정말 삭제할까요?', '삭제한 계정과 기록은 되돌릴 수 없어요.', [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: run },
    ]);
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '계정 삭제' }} />
      <View style={styles.head}>
        <SymbolView name="exclamationmark.triangle.fill" tintColor={colors.danger} size={32} />
        <Text variant="heading">계정을 삭제하면 모든 기록이 사라져요</Text>
        <Text color="textSecondary">{accountLabel(session)}</Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card }]}>
        <Item text={counts} />
        <Item text="회차별 상태·날짜·평점, 직접 등록한 작품" />
        <Item text="직접 찍거나 고른 표지 사진, 설정" />
        <Item text="삭제는 바로 진행되고 되돌릴 수 없어요. 같은 계정으로 다시 로그인하면 빈 계정으로 새로 시작해요." />
        {notes.map((n) => (
          <Item key={n} text={n} />
        ))}
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        onPress={() => setChecked((c) => !c)}
        style={styles.check}>
        <SymbolView
          name={checked ? 'checkmark.square.fill' : 'square'}
          tintColor={checked ? colors.danger : colors.borderStrong}
          size={22}
        />
        <Text style={styles.flex}>위 내용을 확인했고, 계정과 기록을 모두 삭제할게요.</Text>
      </Pressable>

      <Button
        label="계정 삭제"
        variant="danger"
        fullWidth
        disabled={!checked}
        loading={remove.isPending}
        onPress={confirm}
      />
    </ScrollView>
  );
}

function Item({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.item}>
      <View style={[styles.dot, { backgroundColor: colors.textSecondary }]} />
      <Text style={styles.flex}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxxl },
  head: { gap: spacing.sm, alignItems: 'flex-start' },
  card: { borderRadius: radius.card, padding: spacing.lg, gap: spacing.md },
  item: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  dot: { width: 4, height: 4, borderRadius: radius.pill, marginTop: 10 },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: hitSize },
  flex: { flex: 1 },
});
