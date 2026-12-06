import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { MiniCalendar } from '@/components/MiniCalendar';
import { RangeSlider } from '@/components/RangeSlider';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { COMMON_GENRES, genreColor } from '@/domain/genre';
import { RATING_MAX, RATING_MIN, RATING_STEP } from '@/domain/rating';
import {
  EMPTY_FILTER,
  matchingPreset,
  PERIOD_PRESET_LABEL,
  periodLabel,
  periodPreset,
  PERSON_ROLE_LABEL,
  ratingLabel,
  samePerson,
  searchPeople,
  setPeriodEnd,
  toggleIn,
  type ListFilter,
  type PeriodPreset,
  type PersonOption,
} from '@/domain/workList';
import { today as getToday } from '@/lib/date';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

type Props = {
  visible: boolean;
  /** 열 때의 필터 — 시트 안에서는 사본을 고치다가 "결과 N개 보기"로 적용 */
  value: ListFilter;
  /** 내 기록에 나오는 감독·작가·출판사 (domain collectPeople) */
  people: readonly PersonOption[];
  /** 이 조건이면 몇 개인지 — 조건을 바꿀 때마다 다시 셈 */
  countFor: (filter: ListFilter) => number;
  onApply: (filter: ListFilter) => void;
  onClose: () => void;
};

const PRESETS: PeriodPreset[] = ['thisMonth', 'last3Months', 'thisYear', 'lastYear'];

/**
 * 16 필터 시트 (리스트·서재 공용) — iOS 페이지 시트.
 * 장르 · 감독/작가/출판사 · 평점 범위 · 기간 · 리뷰/문장/여러 번, 상단 초기화, 하단 "결과 N개 보기".
 */
export function FilterSheet({ visible, value, people, countFor, onApply, onClose }: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      {/* 열 때마다 사본을 새로 만듦 */}
      {visible ? (
        <SheetBody
          initial={value}
          people={people}
          countFor={countFor}
          onApply={onApply}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

function SheetBody({
  initial,
  people,
  countFor,
  onApply,
  onClose,
}: Omit<Props, 'visible' | 'value'> & { initial: ListFilter }) {
  const { colors, scheme } = useTheme();
  const [draft, setDraft] = useState(initial);
  const [personQuery, setPersonQuery] = useState('');
  const [editing, setEditing] = useState<'from' | 'to' | null>(null);
  const today = getToday();
  const count = useMemo(() => countFor(draft), [countFor, draft]);
  const suggestions = searchPeople(people, personQuery, draft.people);
  const preset = matchingPreset(draft.from, draft.to, today);
  const set = (patch: Partial<ListFilter>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <SafeAreaView edges={['bottom']} style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderColor: colors.border }]}>
        <HeaderButton label="닫기" onPress={onClose} />
        <Text variant="heading" accessibilityRole="header">
          필터
        </Text>
        <HeaderButton
          label="초기화"
          onPress={() => {
            setDraft(EMPTY_FILTER);
            setEditing(null);
          }}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <Section title="장르">
          <View style={styles.wrap}>
            {COMMON_GENRES.map((g) => (
              <Chip
                key={g.id}
                label={g.name}
                dotColor={genreColor(g.id, scheme)}
                selected={draft.genres.includes(g.id)}
                onPress={() => set({ genres: toggleIn(draft.genres, g.id) })}
              />
            ))}
          </View>
        </Section>

        <Section title="감독 · 작가 · 출판사">
          {draft.people.length ? (
            <View style={styles.wrap}>
              {draft.people.map((p) => (
                <Chip
                  key={`${p.role}:${p.name}`}
                  label={`${p.name} ✕`}
                  selected
                  onPress={() => set({ people: draft.people.filter((x) => !samePerson(x, p)) })}
                />
              ))}
            </View>
          ) : null}
          <View
            style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <SymbolView name="magnifyingglass" tintColor={colors.textSecondary} size={15} />
            <TextInput
              value={personQuery}
              onChangeText={setPersonQuery}
              placeholder="이름 검색"
              placeholderTextColor={colors.textDisabled}
              accessibilityLabel="감독, 작가, 출판사 이름 검색"
              autoCorrect={false}
              returnKeyType="search"
              style={[styles.searchInput, { color: colors.text }]}
            />
          </View>
          {suggestions.map((p) => (
            <Pressable
              key={`${p.role}:${p.name}`}
              accessibilityRole="button"
              accessibilityLabel={`${PERSON_ROLE_LABEL[p.role]} ${p.name}, 작품 ${p.count}개, 고르기`}
              onPress={() => {
                set({ people: [...draft.people, { role: p.role, name: p.name }] });
                setPersonQuery('');
              }}
              style={({ pressed }) => [
                styles.suggestion,
                { backgroundColor: pressed ? colors.surface : 'transparent' },
              ]}>
              <Text variant="body" style={styles.flex} numberOfLines={1}>
                {p.name}
              </Text>
              <Text variant="caption" color="textSecondary">
                {PERSON_ROLE_LABEL[p.role]} · {p.count}
              </Text>
            </Pressable>
          ))}
          {personQuery.trim() && !suggestions.length ? (
            <Text variant="caption" color="textSecondary">
              내 기록에 없는 이름이에요.
            </Text>
          ) : null}
        </Section>

        <Section
          title="평점"
          aside={
            draft.rating.min <= RATING_MIN && draft.rating.max >= RATING_MAX
              ? '전체 (평점 없는 작품 포함)'
              : ratingLabel(draft.rating)
          }>
          <RangeSlider
            value={draft.rating}
            onChange={(rating) => set({ rating })}
            lower={RATING_MIN}
            upper={RATING_MAX}
            step={RATING_STEP}
            format={(v) => `${v}점`}
          />
        </Section>

        <Section title="기간" aside={periodLabel(draft.from, draft.to)}>
          <View style={styles.wrap}>
            <Chip
              label="전체"
              selected={!draft.from && !draft.to}
              onPress={() => {
                set({ from: null, to: null });
                setEditing(null);
              }}
            />
            {PRESETS.map((p) => (
              <Chip
                key={p}
                label={PERIOD_PRESET_LABEL[p]}
                selected={preset === p}
                onPress={() => {
                  set(periodPreset(p, today));
                  setEditing(null);
                }}
              />
            ))}
          </View>
          <View style={styles.periodRow}>
            {(['from', 'to'] as const).map((end) => (
              <Pressable
                key={end}
                accessibilityRole="button"
                accessibilityState={{ selected: editing === end }}
                accessibilityLabel={`${end === 'from' ? '시작' : '끝'} 날짜 ${draft[end] ?? '없음'}, 고르기`}
                onPress={() => setEditing(editing === end ? null : end)}
                style={[
                  styles.periodButton,
                  {
                    backgroundColor: colors.card,
                    borderColor: editing === end ? colors.primary : colors.border,
                  },
                ]}>
                <Text variant="small" color="textSecondary">
                  {end === 'from' ? '시작' : '끝'}
                </Text>
                <Text variant="bodyMedium" color={draft[end] ? 'text' : 'textDisabled'}>
                  {draft[end]?.replaceAll('-', '.') ?? '날짜 선택'}
                </Text>
              </Pressable>
            ))}
          </View>
          {editing ? (
            <MiniCalendar
              key={editing}
              value={draft[editing]}
              today={today}
              onChange={(date) => set(setPeriodEnd(draft, editing, date))}
            />
          ) : null}
          <Text variant="caption" color="textSecondary">
            회차마다 지금 상태의 날짜(예정일·시작일·완료일)로 찾아요.
          </Text>
        </Section>

        <Section title="이런 작품만">
          <CheckRow
            label="리뷰가 있는 작품만"
            checked={draft.hasReview}
            onToggle={() => set({ hasReview: !draft.hasReview })}
          />
          <CheckRow
            label="문장 카드가 있는 작품만"
            checked={draft.hasQuote}
            onToggle={() => set({ hasQuote: !draft.hasQuote })}
          />
          <CheckRow
            label="여러 번 본 작품만"
            checked={draft.multiRound}
            onToggle={() => set({ multiRound: !draft.multiRound })}
          />
        </Section>
      </ScrollView>

      <View style={[styles.footer, { borderColor: colors.border }]}>
        <Button
          label={`결과 ${count.toLocaleString()}개 보기`}
          accessibilityLiveRegion="polite"
          fullWidth
          onPress={() => onApply(draft)}
        />
      </View>
    </SafeAreaView>
  );
}

function HeaderButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.headerButton}>
      <Text variant="body">{label}</Text>
    </Pressable>
  );
}

function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="bodyMedium" accessibilityRole="header" style={styles.flex}>
          {title}
        </Text>
        {aside ? (
          <Text variant="caption" color="textSecondary">
            {aside}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function CheckRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={styles.check}>
      <SymbolView
        name={checked ? 'checkmark.circle.fill' : 'circle'}
        tintColor={checked ? colors.primary : colors.borderStrong}
        size={22}
      />
      <Text variant="body">{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: { minWidth: 56, minHeight: 44, justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxxl },
  section: { gap: spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 44,
  },
  searchInput: { flex: 1, fontFamily: fonts.sans, fontSize: 15, paddingVertical: spacing.sm },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.button,
  },
  periodRow: { flexDirection: 'row', gap: spacing.sm },
  periodButton: {
    flex: 1,
    gap: 2,
    padding: spacing.md,
    borderRadius: radius.button,
    borderWidth: 1,
  },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
