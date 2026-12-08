import { Link, router, useGlobalSearchParams, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { HeaderSearchSuggest } from '@/features/search/HeaderSearchSuggest';
import { useAddFromSearch } from '@/features/search/useAddFromSearch';
import { useIsWideWeb, type WebPressState } from '@/lib/responsive';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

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
 * 앱 이름 · 홈/기록/서재/통계/MY · 검색창 · "+ 기록 추가" · 프로필.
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

        <View role="navigation" style={[styles.tabs, !wide && styles.tabsNarrow]}>
          {TABS.map((t) => {
            const active = isActive(t.href, pathname);
            return (
              <NavLink
                key={t.name}
                href={t.href}
                aria-current={active ? 'page' : undefined}
                style={styles.tab}
                hoverStyle={{ backgroundColor: colors.surface }}
                baseStyle={{ backgroundColor: active ? colors.surface : 'transparent' }}>
                <Text variant="bodyMedium" color={active ? 'text' : 'textSecondary'}>
                  {t.label}
                </Text>
              </NavLink>
            );
          })}
        </View>

        <View style={[styles.actions, !wide && styles.actionsNarrow]}>
          {/* 좁은 화면은 자리가 없어 검색창 대신 + 기록 추가(검색 화면)로 */}
          {wide ? <SearchBox /> : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/search')}
            style={({ hovered, pressed }: WebPressState) => [
              styles.add,
              { backgroundColor: colors.primary, opacity: pressed ? 0.75 : hovered ? 0.88 : 1 },
            ]}>
            <SymbolView name="plus" tintColor={colors.onPrimary} size={18} />
            <Text variant="bodyMedium" color="onPrimary">
              기록 추가
            </Text>
          </Pressable>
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

/**
 * 상단 검색창 — 입력하는 대로(300ms) 아래에 미리보기 결과, Enter 는 W10 검색 결과 페이지.
 * 결과 페이지에 있는 동안은 미리보기 대신 페이지 결과가 입력을 따라 바뀜.
 */
function SearchBox() {
  const { colors } = useTheme();
  const pathname = usePathname();
  const onResults = pathname === '/search';
  const { q } = useGlobalSearchParams<{ q?: string }>();
  const current = onResults ? (q ?? '') : '';
  const [text, setText] = useState(current);
  const [shown, setShown] = useState(current);
  const [open, setOpen] = useState(false);
  if (current !== shown) {
    setShown(current);
    setText(current);
  }
  const query = useDebouncedValue(text.trim(), 300);
  const { openDetail } = useAddFromSearch();

  // 결과 페이지에서는 입력을 따라 검색어(?q=)를 바꿈
  useEffect(() => {
    if (onResults && query && query !== (q ?? '').trim()) router.setParams({ q: query });
    // q 는 일부러 뺌 — 뒤로 가기로 q 가 바뀌면 위의 shown 처리로 입력칸이 따라감
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onResults, query]);

  // 결과를 누를 시간을 주고 닫음 (blur 가 click 보다 먼저 옴)
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const submit = () => {
    const next = text.trim();
    if (!next) return;
    setOpen(false);
    if (onResults) router.setParams({ q: next });
    else router.push({ pathname: '/search', params: { q: next } });
  };
  return (
    <View style={styles.searchWrap}>
      <View style={[styles.search, { backgroundColor: colors.surface }]}>
        <SymbolView name="magnifyingglass" tintColor={colors.textSecondary} size={16} />
        <TextInput
          value={text}
          onChangeText={(v) => {
            setText(v);
            setOpen(true);
          }}
          onFocus={() => {
            clearTimeout(closeTimer.current);
            setOpen(true);
          }}
          onBlur={() => {
            closeTimer.current = setTimeout(() => setOpen(false), 200);
          }}
          onKeyPress={(e) => {
            if (e.nativeEvent.key === 'Escape') setOpen(false);
          }}
          onSubmitEditing={submit}
          placeholder="영화·책 검색"
          placeholderTextColor={colors.textDisabled}
          accessibilityLabel="영화·책 검색"
          enterKeyHint="search"
          style={[styles.searchInput, { color: colors.text }]}
        />
      </View>
      {open && !onResults && query ? (
        <HeaderSearchSuggest
          query={query}
          onClose={() => setOpen(false)}
          onSeeAll={submit}
          onOpen={openDetail}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // 검색 미리보기가 페이지 위로 뜨게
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
  searchWrap: { position: 'relative', zIndex: 20 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 40,
    width: 240,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontFamily: fonts.sans,
    fontSize: 15,
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    height: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
