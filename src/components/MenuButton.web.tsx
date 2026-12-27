import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  type ViewInstance,
  type ViewStyle,
} from 'react-native';

import { SymbolView } from '@/components/Symbol';
import type { WebPressState } from '@/lib/responsive';
import { useMarkMenuOpen } from '@/lib/webDialog';
import { useTheme } from '@/theme/ThemeProvider';
import { outlineButton, plainButton } from '@/theme/buttons';
import { fonts, hitSize, radius, shadow, spacing } from '@/theme/tokens';

import type { MenuButtonProps, MenuOption } from './MenuButton';
import { Text } from './Text';

/** RN 의 role 타입에는 없지만 웹 메뉴에서 고른 항목을 읽어 주려면 필요 */
const RADIO = { role: 'menuitemradio' };
const ROW_HEIGHT = 40;
const MENU_MIN_WIDTH = 160;
const GAP = 4;
/** 창 가장자리에서 띄우는 거리 */
const EDGE = spacing.sm;

type Rect = { left: number; right: number; top: number; bottom: number };

/** 웹 회차 · 정렬 · 상태 버튼 — 누르면 글자 바로 아래에 메뉴가 펼쳐짐 (iOS 는 액션 시트) */
export function MenuButton<T>({
  label,
  title,
  options,
  value,
  onChange,
  plain,
}: MenuButtonProps<T>) {
  const { colors } = useTheme();
  const ref = useRef<ViewInstance>(null);
  const [anchor, setAnchor] = useState<Rect | null>(null);
  // 닫으면 키보드 포커스를 버튼으로 돌려줌
  const close = useCallback(() => {
    setAnchor(null);
    requestAnimationFrame(() => (ref.current as unknown as HTMLElement | null)?.focus());
  }, []);
  const open = () => {
    const r = (ref.current as unknown as HTMLElement | null)?.getBoundingClientRect();
    if (r) setAnchor({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
  };
  return (
    <>
      <Pressable
        ref={ref}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${label}. 바꾸기`}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onPress={open}
        style={({ hovered }: WebPressState) => [
          styles.button,
          plain ? [styles.plain, plainButton(hovered)] : outlineButton(colors, hovered),
        ]}>
        <Text variant={plain ? 'body' : 'caption'}>{label}</Text>
        <SymbolView name="chevron.down" tintColor={colors.textSecondary} size={10} />
      </Pressable>
      {anchor ? (
        <Menu
          anchor={anchor}
          title={title}
          options={options}
          value={value}
          onClose={close}
          onSelect={(v) => {
            close();
            onChange(v);
          }}
        />
      ) : null}
    </>
  );
}

function Menu<T>({
  anchor,
  title,
  options,
  value,
  onSelect,
  onClose,
}: {
  anchor: Rect;
  title: string;
  options: readonly MenuOption<T>[];
  value: T;
  onSelect: (v: T) => void;
  onClose: () => void;
}) {
  const { colors, scheme } = useTheme();
  const list = useRef<ViewInstance>(null);
  useMarkMenuOpen();

  useEffect(() => {
    const items = () => [
      ...((list.current as unknown as HTMLElement | null)?.querySelectorAll<HTMLElement>(
        '[role="menuitemradio"]',
      ) ?? []),
    ];
    const all = items();
    (all.find((i) => i.getAttribute('aria-checked') === 'true') ?? all[0])?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      const now = items();
      const at = now.indexOf(document.activeElement as HTMLElement);
      const next = {
        ArrowDown: (at + 1) % now.length,
        ArrowUp: (at - 1 + now.length) % now.length,
        Home: 0,
        End: now.length - 1,
      }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      now[next]?.focus();
    };
    // 캡처 단계 — 아래 모달의 Esc 닫기나 화면의 ← → 보다 먼저 받음
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  // 아래 자리가 모자라면 위로, 오른쪽이 모자라면 글자 오른쪽 끝에 맞춤
  const height = options.length * ROW_HEIGHT + spacing.xs * 2;
  const below = anchor.bottom + GAP + height <= window.innerHeight - EDGE;
  const alignRight = anchor.left + MENU_MIN_WIDTH > window.innerWidth - EDGE;
  const place: ViewStyle = {
    ...(below ? { top: anchor.bottom + GAP } : { top: Math.max(EDGE, anchor.top - GAP - height) }),
    ...(alignRight
      ? { right: window.innerWidth - anchor.right }
      : { left: Math.max(EDGE, anchor.left - spacing.md) }),
  };

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel="메뉴 닫기"
        tabIndex={-1}
        onPress={onClose}
        style={[StyleSheet.absoluteFill, styles.backdrop]}
      />
      <View
        ref={list}
        role="menu"
        aria-label={title}
        style={[
          styles.menu,
          place,
          { backgroundColor: colors.card, borderColor: colors.border },
          scheme === 'dark' ? null : { boxShadow: shadow.popover },
        ]}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={String(o.value)}
              {...(RADIO as object)}
              aria-checked={selected}
              onPress={() => onSelect(o.value)}
              style={({ hovered, focused }: WebPressState & { focused?: boolean }) => [
                styles.item,
                (hovered || focused) && { backgroundColor: colors.surface },
              ]}>
              <Text variant="body" style={[styles.itemLabel, selected && styles.bold]}>
                {o.label}
              </Text>
              {selected ? <SymbolView name="checkmark" tintColor={colors.text} size={14} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  plain: { minHeight: hitSize, paddingHorizontal: 0 },
  backdrop: { cursor: 'auto' },
  menu: {
    position: 'absolute',
    minWidth: MENU_MIN_WIDTH,
    paddingVertical: spacing.xs,
    borderRadius: radius.button,
    borderWidth: 1,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: ROW_HEIGHT,
    paddingHorizontal: spacing.md,
    outlineStyle: 'none',
  } as object,
  itemLabel: { flexGrow: 1 },
  bold: { fontFamily: fonts.sansBold },
});
