import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Text } from '@/components/Text';
import {
  MEDIUM_LABEL,
  MEDIUM_TITLE,
  MEDIUMS_BY_TYPE,
  mediumFor,
  type Medium,
} from '@/domain/medium';
import {
  addTag,
  collectTags,
  removeTag,
  suggestTags,
  tagLabel,
  TAGS_PER_RECORD,
} from '@/domain/tags';
import type { WorkType } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { showSaveError } from '@/lib/saveError';
import { useSetRecordMeta } from '@/queries/records';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

export type RecordMetaDraft = { medium: Medium | null; tags: string[] };

/**
 * 05 · W11 회차의 관람 · 독서 방식과 태그 — 방식은 칩 하나(다시 누르면 해제),
 * 태그는 입력 + 내가 쓴 태그 추천(많이 쓴 순). iOS 시트 · 웹 모달 공용
 */
export function RecordMetaFields({
  type,
  value,
  onChange,
}: {
  type: WorkType;
  value: RecordMetaDraft;
  onChange: (v: RecordMetaDraft) => void;
}) {
  return (
    <View style={styles.root}>
      <MediumField
        type={type}
        value={value.medium}
        onChange={(medium) => onChange({ ...value, medium })}
      />
      <TagsField value={value.tags} onChange={(tags) => onChange({ ...value, tags })} />
    </View>
  );
}

function MediumField({
  type,
  value,
  onChange,
}: {
  type: WorkType;
  value: Medium | null;
  onChange: (m: Medium | null) => void;
}) {
  return (
    <View style={styles.section}>
      <Text variant="bodyMedium">{MEDIUM_TITLE[type]}</Text>
      <View style={styles.wrap} accessibilityRole="radiogroup">
        {MEDIUMS_BY_TYPE[type].map((m) => (
          <Chip
            key={m}
            label={MEDIUM_LABEL[m]}
            selected={value === m}
            onPress={() => onChange(value === m ? null : m)}
          />
        ))}
      </View>
    </View>
  );
}

function TagsField({ value, onChange }: { value: string[]; onChange: (t: string[]) => void }) {
  const { colors } = useTheme();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const list = useWorkList();
  const options = useMemo(() => collectTags((list.data ?? []).map((i) => i.tags)), [list.data]);
  const suggestions = suggestTags(options, input, value, 6);
  const full = value.length >= TAGS_PER_RECORD;

  const add = (raw: string) => {
    const r = addTag(value, raw);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setError(null);
    setInput('');
    onChange(r.tags);
  };

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text variant="bodyMedium" style={styles.flex}>
          태그
        </Text>
        <Text variant="caption" color="textSecondary">
          {value.length}/{TAGS_PER_RECORD}
        </Text>
      </View>
      {value.length ? (
        <View style={styles.wrap}>
          {value.map((t) => (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityLabel={`태그 ${t} 지우기`}
              onPress={() => onChange(removeTag(value, t))}
              style={({ pressed, hovered }: WebPressState) => [
                styles.tag,
                {
                  backgroundColor: colors.surface,
                  opacity: pressed || hovered ? 0.7 : 1,
                },
              ]}>
              <Text variant="caption">{tagLabel(t)}</Text>
              <Text variant="caption" color="textSecondary">
                ✕
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {!full ? (
        <View
          style={[styles.inputRow, { borderColor: error ? colors.danger : colors.borderStrong }]}>
          <Text variant="body" color="textSecondary">
            #
          </Text>
          <TextInput
            value={input}
            onChangeText={(v) => {
              setInput(v);
              if (error) setError(null);
            }}
            onSubmitEditing={() => input.trim() && add(input)}
            submitBehavior="submit"
            placeholder="태그 입력 후 엔터 (예: 인생책, 2026 영화제)"
            placeholderTextColor={colors.textDisabled}
            accessibilityLabel="태그 추가"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="done"
            style={[styles.input, { color: colors.text }]}
          />
          {input.trim() ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="태그 추가"
              onPress={() => add(input)}
              hitSlop={8}>
              <Text variant="caption">추가</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
      {!full && suggestions.length ? (
        <View style={styles.wrap}>
          {suggestions.map((o) => (
            <Chip key={o.tag} label={`+ ${tagLabel(o.tag)}`} onPress={() => add(o.tag)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xl },
  section: { gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.button,
  },
  input: { flex: 1, fontFamily: fonts.sans, fontSize: 15, paddingVertical: spacing.sm },
});

const sameTags = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((t, i) => t === b[i]);

/**
 * 고르는 중인 방식 · 태그. 기존 회차(record)가 있으면 그 값에서 시작하고,
 * submit() 은 바뀐 게 있을 때만 저장 (낙관적 갱신, 실패하면 전역 알림에서 다시 시도)
 */
export function useRecordMetaDraft(
  type: WorkType,
  workId: string,
  record?: { id: string; medium: string | null; tags: string[] },
) {
  const initial: RecordMetaDraft = {
    medium: mediumFor(type, record?.medium),
    tags: record?.tags ?? [],
  };
  const [value, setValue] = useState<RecordMetaDraft>(initial);
  const setMeta = useSetRecordMeta(workId);
  const changed = value.medium !== initial.medium || !sameTags(value.tags, initial.tags);

  const submit = () => {
    if (!record || !changed) return;
    const input = { recordId: record.id, meta: value };
    const run = () => {
      setMeta.mutateAsync(input).catch((e: unknown) => showSaveError(e, { retry: run }));
    };
    run();
  };
  return { value, setValue, submit };
}
