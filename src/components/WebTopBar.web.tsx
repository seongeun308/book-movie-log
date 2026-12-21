import { Link, usePathname, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { useSlidingIndicator, type IndicatorFrame } from '@/components/motion/useSlidingIndicator';
import { useIsWideWeb } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { PageContainer } from './PageContainer';
import { SymbolView } from './Symbol';
import { TABS } from './tabs';
import { Text } from './Text';

/** 현재 주소가 어느 메뉴에 속하는지 — 홈은 정확히 '/' 일 때만 */
function isActive(href: string, pathname: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * 웹 공통 상단 가로 메뉴 (SCREENS W1~W20 공통 · §5) — 사이드바 없음.
 * 앱 이름 · 홈/기록/서재/통계/MY · 검색 아이콘 · 프로필. 기록은 검색 결과의 + 나 작품 상세에서.
 * 좁은 화면에서는 두 줄로 접힘(메뉴가 아래 줄로).
 */
export function WebTopBar() {
  const { colors } = useTheme();
  const pathname = usePathname();
  const wide = useIsWideWeb();

  // W13 리뷰 작성은 메뉴 대신 "‹ 작품으로 돌아가기" 줄을 화면이 직접 그림
  if (wide && pathname.startsWith('/review/')) return null;

  return (
    <View
      role="banner"
      style={[styles.bar, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <PageContainer style={[styles.inner, !wide && styles.innerNarrow]}>
        <NavLink href="/" style={styles.brand}>
          <Text variant="heading">Book Movie Log</Text>
        </NavLink>

        <TopTabs pathname={pathname} narrow={!wide} />

        <View style={[styles.actions, !wide && styles.actionsNarrow]}>
          {/* 검색창은 홈 본문 맨 위(HomeSearch) — 다른 화면에서는 이 아이콘으로 검색 화면에 */}
          <NavLink
            href="/search"
            accessibilityLabel="영화·책 검색"
            style={styles.avatar}
            baseStyle={{ backgroundColor: colors.surface, borderColor: colors.border }}
            hoverStyle={{ borderColor: colors.borderStrong }}>
            <SymbolView name="magnifyingglass" tintColor={colors.textSecondary} size={18} />
          </NavLink>
          <NavLink
            href="/my"
            accessibilityLabel="MY"
            style={styles.avatar}
            baseStyle={{ backgroundColor: colors.surface, borderColor: colors.border }}
            hoverStyle={{ borderColor: colors.borderStrong }}>
            <SymbolView name="person.fill" tintColor={colors.textSecondary} size={18} />
          </NavLink>
        </View>
      </PageContainer>
    </View>
  );
}

/**
 * 홈/기록/서재/통계/MY — 현재 메뉴 표시(배경)가 하나로 탭 사이를 미끄러져 옮겨 감.
 * 메뉴가 아닌 페이지(검색·작품 상세 등)에서는 표시가 사라짐.
 */
function TopTabs({ pathname, narrow }: { pathname: string; narrow: boolean }) {
  const { colors } = useTheme();
  const [frames, setFrames] = useState<Record<string, IndicatorFrame>>({});
  const active = TABS.find((t) => isActive(t.href, pathname));
  const frame = active ? frames[active.name] : undefined;
  const indicator = useSlidingIndicator(active?.name ?? null, frame ?? null);

  return (
    <View role="navigation" style={[styles.tabs, narrow && styles.tabsNarrow]}>
      <Animated.View
        pointerEvents="none"
        style={[styles.tabIndicator, { backgroundColor: colors.surface }, indicator]}
      />
      {TABS.map((t) => {
        const current = active?.name === t.name;
        return (
          <View
            key={t.name}
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              setFrames((f) =>
                f[t.name]?.x === x && f[t.name]?.width === width
                  ? f
                  : { ...f, [t.name]: { x, width } },
              );
            }}>
            <NavLink
              href={t.href}
              aria-current={current ? 'page' : undefined}
              style={styles.tab}
              // 현재 메뉴는 미끄러지는 표시가 배경 — 재기 전 첫 그림에서만 칸 자체에
              baseStyle={{
                backgroundColor: current && !frame ? colors.surface : 'transparent',
              }}
              hoverStyle={current ? undefined : { backgroundColor: colors.surface }}>
              <Text variant="bodyMedium" color={current ? 'text' : 'textSecondary'}>
                {t.label}
              </Text>
            </NavLink>
          </View>
        );
      })}
    </View>
  );
}

/**
 * 메뉴 링크 — 웹에서 진짜 <a href> 로 그려 새 탭 열기·키보드 이동이 되게 함.
 * Link asChild 는 함수형 style 을 받지 않아서 마우스 올림은 상태로 직접 관리.
 */
function NavLink({
  href,
  children,
  style,
  baseStyle,
  hoverStyle,
  ...rest
}: {
  href: Href;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  baseStyle?: StyleProp<ViewStyle>;
  hoverStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  'aria-current'?: 'page';
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        // Link asChild(Slot)는 스타일 배열을 받지 않음 → 하나로 합쳐 넘김
        style={StyleSheet.flatten([style, baseStyle, hovered && hoverStyle])}
        {...rest}>
        {children}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 10 },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    // 여러 줄로 접혀도 줄 묶음이 세로 가운데
    alignContent: 'center',
    flexWrap: 'wrap',
    minHeight: 64,
    columnGap: spacing.lg,
  },
  innerNarrow: { paddingVertical: spacing.sm, rowGap: spacing.xs },
  brand: { paddingVertical: spacing.sm, marginRight: spacing.md },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  // 좁은 화면: 메뉴가 둘째 줄을 통째로 씀
  tabsNarrow: { order: 3, width: '100%' } as ViewStyle,
  tabIndicator: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.button },
  tab: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.button,
  },
  actions: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionsNarrow: { order: 2 } as ViewStyle,
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
