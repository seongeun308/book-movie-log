import { router } from 'expo-router';
import { useEffect, useId, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputKeyPressEvent,
  type ViewStyle,
} from 'react-native';

import { Cover } from '@/components/Cover';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  groupSearchItems,
  isScopeFailure,
  matchedPersonLabel,
  representative,
  type SearchItem,
} from '@/domain/search';
import { isWeb, type WebPressState } from '@/lib/responsive';
import { useSearchQuery } from '@/lib/useSearchQuery';
import { useWarmUpSearch, useWorkSearch } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { field, hitSize, radius, shadow, spacing } from '@/theme/tokens';

import { SearchedPeople } from '@/features/person/SearchedPeople';

import { goManual, useAddFromSearch } from './useAddFromSearch';

/** 미리보기에 보이는 작품 수 — 나머지는 "모두 보기"(검색 결과 화면) */
const MAX = isWeb ? 6 : 5;
const COVER = spacing.xxl;
/** RN 의 role 타입에 listbox 가 없음 — 웹(react-native-web)은 그대로 role 속성으로 그림 */
const LISTBOX = { role: 'listbox' } as object;

/**
 * 홈 본문 맨 위 검색 — 입력하는 대로(디바운스, 한글 조합 중엔 대기) 바로 아래에 상위 결과.
 * 웹은 본문 위로 뜨는 패널(위·아래 화살표로 고르기, Enter 로 열기, Esc · 바깥 누름으로 닫기),
 * iOS 는 화면 안에 펼쳐지는 목록(키보드 바깥을 누르면 닫힘).
 * 결과를 누르면 작품 상세, 오른쪽 + 는 바로 기록 추가. 고른 결과 없이 Enter(키보드 검색)는 검색 결과 화면(/search?q=).
 */
export function HomeSearch() {
  const { colors, scheme } = useTheme();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const query = useSearchQuery(text);
  const search = useWorkSearch(query, 'all');
  const { openDetail, choose } = useAddFromSearch({ detailFrom: null });
  useWarmUpSearch();

  const groups = search.data ? groupSearchItems(search.data.items).slice(0, MAX) : [];
  const items = groups.map(representative);
  // 인물로 찾은 판본이 묶음 안에 있으면 그 이유("출연 송강호")를 보여 줌
  const persons = groups.map((g) => g.items.find((i) => i.matchedPerson)?.matchedPerson);
  // 검색어가 바뀌면 고른 줄을 풂
  const [activeFor, setActiveFor] = useState(query);
  if (activeFor !== query) {
    setActiveFor(query);
    setActive(-1);
  }

  const shown = open && !!query && !!text.trim();
  const listId = useId();
  const optionId = (i: number) => `${listId}-option-${i}`;

  // 웹: 패널 바깥을 누르거나 포커스가 밖으로 나가면 닫음 (결과 · + 버튼으로의 이동은 안쪽이라 유지)
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!isWeb || !open) return;
    const root = rootRef.current as unknown as HTMLElement | null;
    const away = (e: Event) => {
      if (root && !root.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    setActive(-1);
    if (!isWeb) Keyboard.dismiss();
  };
  const pick = (item: SearchItem) => {
    close();
    openDetail(item);
  };
  const add = (item: SearchItem) => {
    close();
    choose(item);
  };
  const submit = () => {
    const q = text.trim();
    if (!q) return;
    close();
    router.push({ pathname: '/search', params: { q } });
  };

  const onKeyPress = (e: TextInputKeyPressEvent) => {
    const { key } = e.nativeEvent;
    // 한글 조합 중의 화살표 · Enter 는 조합을 끝내는 키 — 가로채지 않음
    if ((e.nativeEvent as unknown as KeyboardEvent).isComposing) return;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      e.preventDefault();
      if (!shown) {
        setOpen(true);
        return;
      }
      if (!items.length) return;
      const step = key === 'ArrowDown' ? 1 : -1;
      setActive((i) =>
        i < 0 && step < 0 ? items.length - 1 : (i + step + items.length) % items.length,
      );
    } else if (key === 'Escape') {
      // 열려 있으면 닫고, 닫혀 있으면 검색어를 지움
      if (shown) close();
      else setText('');
    } else if (key === 'Enter' && shown && items[active]) {
      // 막으면 onSubmitEditing(검색 결과 화면)이 불리지 않음
      e.preventDefault();
      pick(items[active]);
    }
  };

  // 웹 전용 ARIA — combobox 가 지금 고른 결과를 스크린 리더에 알려 줌
  const comboAria = isWeb
    ? ({
        'aria-autocomplete': 'list',
        'aria-controls': shown ? listId : undefined,
        'aria-activedescendant': shown && active >= 0 ? optionId(active) : undefined,
      } as object)
    : {};

  return (
    <View ref={rootRef} style={[styles.root, isWeb && styles.rootWeb]}>
      <View
        style={[
          styles.box,
          {
            backgroundColor: colors.card,
            borderColor: focused || shown ? colors.borderStrong : colors.border,
          },
        ]}>
        <SymbolView
          name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
          tintColor={colors.textSecondary}
          size={18}
        />
        <TextInput
          autoComplete="off"
          autoCorrect={false}
          value={text}
          onChangeText={(v) => {
            setText(v);
            setOpen(true);
          }}
          onFocus={() => {
            setFocused(true);
            setOpen(true);
          }}
          onBlur={() => {
            setFocused(false);
            // iOS: 키보드 바깥을 누르면(키보드가 내려가면) 닫음. 웹은 위의 바깥 누름 처리
            if (!isWeb) setOpen(false);
          }}
          onKeyPress={isWeb ? onKeyPress : undefined}
          onSubmitEditing={submit}
          placeholder="영화·책 제목, 감독, 배우, 저자"
          placeholderTextColor={colors.textDisabled}
          returnKeyType="search"
          enterKeyHint="search"
          role="combobox"
          accessibilityLabel="영화·책 검색"
          aria-expanded={shown}
          {...comboAria}
          style={[styles.input, { color: colors.text }]}
        />
        {text ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="검색어 지우기"
            hitSlop={spacing.sm}
            onPress={() => {
              setText('');
              setActive(-1);
            }}>
            <SymbolView name="xmark.circle.fill" tintColor={colors.textSecondary} size={18} />
          </Pressable>
        ) : null}
      </View>

      {shown ? (
        <View
          style={[
            styles.panel,
            isWeb && styles.panelWeb,
            isWeb && scheme === 'light' && styles.shadow,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}>
          <Results
            query={query}
            search={search}
            items={items}
            persons={persons}
            active={active}
            listId={listId}
            optionId={optionId}
            onHover={setActive}
            onPick={pick}
            onAdd={add}
            onClose={close}
          />
          <View style={[styles.footer, { borderColor: colors.border }]}>
            <FooterButton label={`“${query}” 검색 결과 모두 보기`} onPress={submit} />
            <FooterButton
              label="직접 등록하기"
              secondary
              onPress={() => {
                close();
                goManual();
              }}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Results({
  query,
  search,
  items,
  persons,
  active,
  listId,
  optionId,
  onHover,
  onPick,
  onAdd,
  onClose,
}: {
  query: string;
  search: ReturnType<typeof useWorkSearch>;
  items: SearchItem[];
  persons: SearchItem['matchedPerson'][];
  active: number;
  listId: string;
  optionId: (i: number) => string;
  onHover: (i: number) => void;
  onPick: (item: SearchItem) => void;
  onAdd: (item: SearchItem) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();

  if ((search.isError && !search.data) || isScopeFailure(search.data)) {
    return (
      <View style={styles.note} accessibilityLiveRegion="polite" aria-live="polite">
        <Text variant="bodyMedium">작품 정보를 불러오지 못했어요</Text>
        <Text variant="caption" color="textSecondary" style={styles.noteText}>
          잠시 후 다시 시도하거나 직접 등록해 주세요.
        </Text>
        <FooterButton label="다시 시도" onPress={() => search.refetch()} />
      </View>
    );
  }
  if (search.isPending) {
    return (
      <View style={styles.note}>
        <ActivityIndicator color={colors.textSecondary} accessibilityLabel="찾는 중" />
      </View>
    );
  }
  if (!items.length) {
    return (
      <View style={styles.note} accessibilityLiveRegion="polite" aria-live="polite">
        <Text variant="bodyMedium">찾는 작품이 없어요</Text>
        <Text variant="caption" color="textSecondary" style={styles.noteText}>
          원제나 감독·배우·작가 이름으로 다시 찾아보세요.
        </Text>
      </View>
    );
  }

  return (
    <View style={search.isPlaceholderData && styles.stale}>
      {/* 감독·배우·저자 이름으로 찾았으면 맨 위에 인물 바로가기 (28 · W21) */}
      <SearchedPeople items={search.data?.items} query={query} compact onBeforeOpen={onClose} />
      <View
        {...LISTBOX}
        nativeID={listId}
        accessibilityLabel={`“${query}” 검색 미리보기 ${items.length}개`}>
        {items.map((item, i) => {
          const meta = [
            item.type === 'movie' ? '영화' : '책',
            // 인물로 찾았으면 감독/저자 대신 "출연 송강호" 처럼 찾은 이유를
            matchedPersonLabel(persons[i]) ?? item.creators.slice(0, 2).join(', '),
            item.date?.slice(0, 4),
          ].filter(Boolean);
          const selected = i === active;
          return (
            <View key={item.key} style={styles.rowWrap}>
              <Pressable
                role="option"
                nativeID={optionId(i)}
                aria-selected={selected}
                accessibilityLabel={`${item.title}, ${meta.join(', ')}${item.recorded ? ', 기록함' : ''}`}
                // 웹: 화살표로 고르는 줄이라 Tab 순서에서는 뺌 (+ 버튼만 Tab 으로)
                focusable={!isWeb}
                onHoverIn={() => onHover(i)}
                onPress={() => onPick(item)}
                style={({ pressed }) => [
                  styles.row,
                  (selected || pressed) && { backgroundColor: colors.surface },
                ]}>
                <Cover uri={item.coverUrl} title={item.title} type={item.type} width={COVER} />
                <View style={styles.rowText}>
                  <Text variant="bodyMedium" numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text variant="caption" color="textSecondary" numberOfLines={1}>
                    {meta.join(' · ')}
                  </Text>
                </View>
                {item.recorded ? (
                  <Text variant="small" color="textSecondary">
                    기록함
                  </Text>
                ) : null}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.title} 기록하기`}
                onPress={() => onAdd(item)}
                style={({ hovered, pressed }: WebPressState) => [
                  styles.add,
                  { backgroundColor: hovered || pressed ? colors.border : colors.surface },
                ]}>
                <SymbolView name="plus" tintColor={colors.text} size={16} />
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function FooterButton({
  label,
  onPress,
  secondary,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={secondary ? 'button' : 'link'}
      onPress={onPress}
      style={({ hovered, pressed }: WebPressState) => [
        styles.footerBtn,
        (hovered || pressed) && { backgroundColor: colors.surface },
      ]}>
      <Text variant="caption" color={secondary ? 'textSecondary' : 'text'} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  // 웹: 패널이 아래 섹션 위로 뜨게
  rootWeb: { position: 'relative', zIndex: 20 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: hitSize + spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    ...field.text,
    paddingVertical: spacing.sm,
    // 웹 기본 포커스 테두리 대신 상자 테두리 색으로 표시
    outlineStyle: 'none',
  } as object,
  panel: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.card,
    paddingTop: spacing.xs,
    overflow: 'hidden',
  },
  panelWeb: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: spacing.xs,
  },
  shadow: { boxShadow: shadow.popover } as ViewStyle,
  rowWrap: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.md },
  row: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.button,
  },
  rowText: { flex: 1, minWidth: 0 },
  add: {
    width: hitSize - spacing.md,
    height: hitSize - spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stale: { opacity: 0.6 },
  note: { padding: spacing.lg, gap: spacing.xs, alignItems: 'center' },
  noteText: { textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.xs,
    padding: spacing.xs,
  },
  footerBtn: {
    flexShrink: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.button,
  },
});
