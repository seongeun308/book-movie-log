import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { CalendarScreen, type ListPreset } from '@/features/calendar/CalendarScreen';
import type { WorkListInitial } from '@/features/list/WorkListView';
import { WorkListScreen } from '@/features/list/WorkListScreen';
import { COMMON_GENRES, type CommonGenre } from '@/domain/genre';
import type { ListFilter, PersonRole, StatusTab } from '@/domain/workList';
import type { SearchScope } from '@/domain/search';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

type Mode = 'calendar' | 'list';

const MODES = [
  { value: 'calendar', label: '캘린더' },
  { value: 'list', label: '리스트' },
] as const;

/** 연간 "기록 전체 보기" 조건 → 08 리스트 처음 상태 (정렬은 리스트에서) */
function toListInitial(p: ListPreset): WorkListInitial {
  return { tabs: { scope: p.scope }, filter: { from: p.from, to: p.to } };
}

/**
 * 다른 탭에서 기록 탭을 열 때 넘기는 값 (홈 "전체 보기"·"캘린더 보기", 09 통계 카드).
 * k 는 같은 조건으로 다시 눌러도 새로 열리게 하는 값.
 */
export type RecordsParams = {
  mode?: Mode;
  scope?: SearchScope;
  status?: StatusTab;
  from?: string;
  to?: string;
  /** 09 통계 장르 · 감독/작가에서 넘어올 때 — 리스트 필터로 */
  genre?: string;
  person?: string;
  role?: string;
  k?: string;
};

const GENRE_IDS = new Set<string>(COMMON_GENRES.map((g) => g.id));
const PERSON_ROLES = new Set<string>(['director', 'author', 'publisher']);

/** 주소의 장르 · 사람 → 리스트 필터 (모르는 값은 버림) */
export function paramsFilter(p: RecordsParams): Pick<ListFilter, 'genres' | 'people'> {
  return {
    genres: p.genre && GENRE_IDS.has(p.genre) ? [p.genre as CommonGenre] : [],
    people:
      p.person && p.role && PERSON_ROLES.has(p.role)
        ? [{ role: p.role as PersonRole, name: p.person }]
        : [],
  };
}

function paramsToInitial(p: RecordsParams): WorkListInitial {
  return {
    tabs: { ...(p.scope ? { scope: p.scope } : {}), ...(p.status ? { status: p.status } : {}) },
    filter: { from: p.from || null, to: p.to || null, ...paramsFilter(p) },
  };
}

/** 기록 탭 — 캘린더(07 · 07-1 · 07-2) ⇄ 리스트(08) */
export function RecordsScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<RecordsParams>();
  const [mode, setMode] = useState<Mode>(params.mode === 'list' ? 'list' : 'calendar');
  // 연간에서 넘어올 때마다 리스트를 새 조건으로 다시 엶 (key)
  const [listPreset, setListPreset] = useState<{ key: number; initial?: WorkListInitial }>(() => ({
    key: 0,
    initial: params.mode === 'list' ? paramsToInitial(params) : undefined,
  }));

  // 다른 탭에서 조건을 걸고 넘어올 때 (탭 화면은 남아 있으므로 k 가 바뀔 때마다) — 렌더 중에 맞춤
  const [seenK, setSeenK] = useState(params.k);
  if (params.k && params.k !== seenK) {
    setSeenK(params.k);
    if (params.mode === 'list') {
      setListPreset((p) => ({ key: p.key + 1, initial: paramsToInitial(params) }));
      setMode('list');
    } else if (params.mode === 'calendar') {
      setMode('calendar');
    }
  }
  const changeMode = (m: Mode) => {
    // 탭으로 리스트에 가면 조건 없이
    if (m === 'list') setListPreset((p) => ({ key: p.key + 1 }));
    setMode(m);
  };
  const head = (
    <>
      <Text variant="title">기록</Text>
      <Segmented options={MODES} value={mode} onChange={changeMode} />
    </>
  );

  if (mode === 'list') {
    // 리스트는 1,000건 넘게 스크롤하므로 FlashList 하나가 화면 전체를 맡고, 제목·전환은 그 머리로
    return (
      <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: colors.background }]}>
        <WorkListScreen
          key={listPreset.key}
          initial={listPreset.initial}
          header={<View style={styles.head}>{head}</View>}
        />
      </SafeAreaView>
    );
  }
  return (
    <Screen scroll>
      {head}
      <CalendarScreen
        onOpenList={(preset) => {
          setListPreset((p) => ({ key: p.key + 1, initial: toListInitial(preset) }));
          setMode('list');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xs },
});
