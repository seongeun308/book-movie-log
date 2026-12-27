import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type ViewStyle } from 'react-native';

import { closeDialog, subscribeDialog, type DialogButton, type DialogEntry } from '@/lib/webDialog';
import { type WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { field, radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

/** 웹 알림·확인 대화상자 — 루트 레이아웃에 하나만 둠 (lib/alert.web.ts 가 띄움) */
export function WebDialogHost() {
  const [entry, setEntry] = useState<DialogEntry | null>(null);
  useEffect(() => subscribeDialog(setEntry), []);
  if (!entry) return null;
  return <Dialog key={entry.id} entry={entry} />;
}

function Dialog({ entry }: { entry: DialogEntry }) {
  const { colors, scheme } = useTheme();
  const [value, setValue] = useState(entry.input?.defaultValue ?? '');
  const cancel = entry.buttons.find((b) => b.style === 'cancel');
  // 취소는 왼쪽, 나머지는 받은 순서대로 오른쪽 (확인 버튼이 맨 오른쪽)
  const ordered = [
    ...entry.buttons.filter((b) => b.style === 'cancel'),
    ...entry.buttons.filter((b) => b.style !== 'cancel'),
  ];
  const stacked = ordered.length > 2;

  const press = (b: DialogButton) => {
    closeDialog(entry.id);
    b.onPress?.(entry.input ? value : undefined);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Enter: 입력 칸이 없으면 맨 오른쪽(확인) 버튼
      if (e.key === 'Enter' && !entry.input) {
        const ok = ordered[ordered.length - 1];
        if (ok) {
          e.preventDefault();
          press(ok);
        }
      }
      if (e.key === 'Escape') {
        // 아래 모달(ModalFrame·FilterModal)은 defaultPrevented 를 보고 닫지 않음
        e.preventDefault();
        e.stopPropagation();
        if (cancel) press(cancel);
        else closeDialog(entry.id);
      }
    };
    // 모달(시트) 위에 뜬 경우 모달의 Esc 닫기보다 먼저 받음
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  });

  return (
    <View style={styles.root}>
      <Pressable
        accessibilityLabel="닫기"
        onPress={() => (cancel ? press(cancel) : closeDialog(entry.id))}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
      />
      <View
        role="alertdialog"
        aria-modal
        aria-label={entry.title}
        style={[
          styles.card,
          { backgroundColor: colors.card },
          scheme === 'dark' ? { borderWidth: 1, borderColor: colors.border } : styles.shadow,
        ]}>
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
        <View style={[styles.buttons, stacked && styles.stacked]}>
          {ordered.map((b, i) => {
            const primary = !stacked && i === ordered.length - 1 && b.style !== 'cancel';
            const destructive = b.style === 'destructive';
            return (
              <Pressable
                key={`${b.text}-${i}`}
                accessibilityRole="button"
                onPress={() => press(b)}
                style={({ hovered, pressed }: WebPressState) => [
                  styles.button,
                  stacked && styles.buttonStacked,
                  primary
                    ? { backgroundColor: destructive ? colors.danger : colors.primary }
                    : { backgroundColor: hovered && stacked ? colors.surface : 'transparent' },
                  { opacity: pressed || (hovered && !stacked) ? 0.75 : 1 },
                ]}>
                <Text
                  variant="bodyMedium"
                  color={
                    primary
                      ? destructive
                        ? 'onDanger'
                        : 'onPrimary'
                      : destructive
                        ? 'danger'
                        : 'text'
                  }>
                  {b.text}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'fixed' as 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.sheet,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  shadow: { boxShadow: '0 12px 40px rgba(0,0,0,0.18)' } as ViewStyle,
  texts: { gap: spacing.sm },
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    ...field.text,
  },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  button: {
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonStacked: { minHeight: 44 },
});
