import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { closeDialog, subscribeDialog, type DialogButton, type DialogEntry } from '@/lib/webDialog';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

/**
 * Android 앱 안 대화상자 — 시스템 Alert 로 안 되는 두 가지만 여기서 그림 (일반 알림은 시스템 Alert).
 * - 입력(prompt): RN Alert.prompt 가 iOS 전용 → lib/alert.android
 * - 고르기 목록(list): 시스템 Alert 는 버튼 3개까지 → lib/actionSheet (iOS 액션 시트 자리)
 * 하드웨어 뒤로 가기 · 바깥 누르기 = 취소.
 */
export function WebDialogHost() {
  const [entry, setEntry] = useState<DialogEntry | null>(null);
  useEffect(() => subscribeDialog(setEntry), []);
  if (!entry) return null;
  return <PromptDialog key={entry.id} entry={entry} />;
}

function PromptDialog({ entry }: { entry: DialogEntry }) {
  const { colors } = useTheme();
  const [value, setValue] = useState(entry.input?.defaultValue ?? '');
  const cancel = entry.buttons.find((b) => b.style === 'cancel');
  const choices = entry.buttons.filter((b) => b.style !== 'cancel');
  // Material 대화상자처럼 오른쪽 정렬 글자 버튼, 확인이 맨 오른쪽
  const ordered = [
    ...entry.buttons.filter((b) => b.style === 'cancel'),
    ...entry.buttons.filter((b) => b.style !== 'cancel'),
  ];

  const press = (b: DialogButton) => {
    closeDialog(entry.id);
    b.onPress?.(entry.input ? value : undefined);
  };
  const dismiss = () => (cancel ? press(cancel) : closeDialog(entry.id));

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <View style={styles.root}>
        <Pressable
          accessibilityLabel="닫기"
          onPress={dismiss}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        />
        <View
          accessibilityRole="alert"
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.texts}>
            <Text variant="heading">{entry.title}</Text>
            {entry.message ? <Text color="textSecondary">{entry.message}</Text> : null}
          </View>
          {entry.input ? (
            <TextInput
              autoFocus
              value={value}
              onChangeText={setValue}
              onSubmitEditing={() => {
                const ok = ordered[ordered.length - 1];
                if (ok) press(ok);
              }}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: colors.borderStrong,
                  backgroundColor: colors.background,
                },
              ]}
            />
          ) : null}
          {entry.list ? (
            <View style={styles.list}>
              {choices.map((b, i) => (
                <Pressable
                  key={`${b.text}-${i}`}
                  accessibilityRole="button"
                  onPress={() => press(b)}
                  android_ripple={{ color: colors.surface }}
                  style={styles.listItem}>
                  <Text color={b.style === 'destructive' ? 'danger' : 'text'}>{b.text}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <View style={styles.buttons}>
            {(entry.list ? (cancel ? [cancel] : []) : ordered).map((b, i) => (
              <Pressable
                key={`${b.text}-${i}`}
                accessibilityRole="button"
                onPress={() => press(b)}
                android_ripple={{ color: colors.surface }}
                style={styles.button}>
                <Text variant="bodyMedium" color={b.style === 'destructive' ? 'danger' : 'text'}>
                  {b.text}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
    gap: spacing.lg,
    elevation: 8,
  },
  texts: { gap: spacing.sm },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.sans,
    fontSize: 16,
  },
  list: { marginHorizontal: -spacing.xl },
  listItem: { minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.xl },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  button: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
