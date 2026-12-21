import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { closeModal } from '@/components/ModalFrame';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

/**
 * 웹 가운데 모달(W11 · W12) 안쪽 틀 — 머리(작품·회차 + 닫기) · 스크롤 본문 · 아래 고정 버튼 줄.
 * 바깥 카드·배경·Esc 는 ModalFrame.web 이 그림
 */
export function ModalLayout({
  caption,
  title,
  children,
  footer,
}: {
  caption: string;
  title: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.card }]}>
      <View style={[styles.head, { borderBottomColor: colors.border }]}>
        <View style={styles.flex}>
          <Text variant="caption" color="textSecondary">
            {caption}
          </Text>
          <Text variant="heading" numberOfLines={2}>
            {title}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={closeModal}
          style={({ hovered }: WebPressState) => [
            styles.close,
            { backgroundColor: hovered ? colors.surface : 'transparent' },
          ]}>
          <SymbolView name="xmark" tintColor={colors.textSecondary} size={18} />
        </Pressable>
      </View>
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View>
    </View>
  );
}

/** 본문 안 한 묶음 — 제목 + 내용 */
export function ModalSection({
  title,
  right,
  children,
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="bodyMedium" style={styles.flex}>
          {title}
        </Text>
        {right}
      </View>
      {children}
    </View>
  );
}

/** 밑줄 글자 버튼 (다시 읽기 링크 · 지우기 등) */
export function TextLink({
  label,
  onPress,
  variant = 'caption',
  color = 'textSecondary',
}: {
  label: string;
  onPress: () => void;
  variant?: 'caption' | 'bodyMedium';
  color?: 'textSecondary' | 'text';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      style={({ hovered }: WebPressState) => ({ opacity: hovered ? 0.7 : 1 })}>
      <Text variant={variant} color={color} style={styles.link}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 모달 카드(maxHeight 100%) 안에서 본문만 스크롤
  root: { maxHeight: '100%', flexShrink: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1 },
  close: {
    width: hitSize - 8,
    height: hitSize - 8,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -spacing.xs,
  },
  body: { flexShrink: 1 },
  content: { padding: spacing.xl, gap: spacing.xl },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  section: { gap: spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  link: { textDecorationLine: 'underline' },
});
