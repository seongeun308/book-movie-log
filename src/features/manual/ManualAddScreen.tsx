import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { KeyboardAvoidAndroid } from '@/components/KeyboardAvoidAndroid';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { BOOK_FORMATS, type BookFormatId } from '@/domain/bookSize';
import { COMMON_GENRES, genreColor, type CommonGenre } from '@/domain/genre';
import type { WorkType } from '@/domain/types';
import { useIsWideWeb } from '@/lib/responsive';
import { showSaveError } from '@/lib/saveError';
import { useCreateManualWork } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { ManualAddWeb } from './ManualAddWeb';
import { toPositiveInt } from './parse';

const toInt = toPositiveInt;

/**
 * 15 직접 등록 — 검색에 없는 독립출판물·해외 원서·영화제 상영작.
 * 만든 사람에게만 보이는 작품으로 저장 → 05 상태 시트.
 * TODO(M2 후속): 표지 사진(촬영·앨범) 압축 업로드 + 사진에서 책등 색 추출
 */
export function ManualAddScreen() {
  const wide = useIsWideWeb();
  return wide ? <ManualAddWeb /> : <ManualAddMobile />;
}

function ManualAddMobile() {
  const { scheme } = useTheme();
  const [type, setType] = useState<WorkType>('book');
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [publisher, setPublisher] = useState('');
  const [year, setYear] = useState('');
  const [pages, setPages] = useState('');
  const [format, setFormat] = useState<BookFormatId | null>(null);
  const [runtime, setRuntime] = useState('');
  const [country, setCountry] = useState('');
  const [genres, setGenres] = useState<CommonGenre[]>([]);
  const create = useCreateManualWork();

  const yearNum = toInt(year);
  const yearValid = !year || (yearNum !== null && yearNum >= 1800 && yearNum <= 2100);
  const canSave = title.trim().length > 0 && yearValid;

  const toggleGenre = (g: CommonGenre) =>
    setGenres((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));

  const next = (): void => {
    const t = title.trim();
    create.mutate(
      {
        type,
        title: t,
        creator: creator.trim() || null,
        publisher: type === 'book' ? publisher.trim() || null : null,
        year: yearNum,
        genres,
        pageCount: type === 'book' ? toInt(pages) : null,
        format: type === 'book' ? format : null,
        runtime: type === 'movie' ? toInt(runtime) : null,
        country: type === 'movie' ? country.trim() || null : null,
      },
      {
        onSuccess: ({ workId, editionId }) =>
          router.replace({
            pathname: '/sheets/status',
            params: { workId, editionId: editionId ?? '', type, title: t, mode: 'create' },
          }),
        onError: (e) => showSaveError(e, { retry: next }),
      },
    );
  };

  return (
    // Android 는 edge-to-edge 라 바깥 KeyboardAvoidAndroid 가 헤더 높이까지 셈
    <KeyboardAvoidAndroid>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}>
          <Segmented<WorkType>
            options={[
              { value: 'book', label: '책' },
              { value: 'movie', label: '영화' },
            ]}
            value={type}
            onChange={setType}
          />

          <TextField
            label="제목"
            required
            value={title}
            onChangeText={setTitle}
            returnKeyType="next"
          />
          <TextField
            label={type === 'movie' ? '감독' : '작가'}
            value={creator}
            onChangeText={setCreator}
          />
          <View style={styles.row}>
            {type === 'book' ? (
              <TextField label="출판사" value={publisher} onChangeText={setPublisher} />
            ) : (
              <TextField label="국가" value={country} onChangeText={setCountry} />
            )}
            <TextField
              label={type === 'movie' ? '개봉 연도' : '출간 연도'}
              value={year}
              onChangeText={setYear}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="2024"
            />
          </View>
          {!yearValid ? (
            <Text variant="caption" color="danger">
              연도를 네 자리로 입력해 주세요.
            </Text>
          ) : null}

          {type === 'book' ? (
            <>
              <TextField
                label="쪽수 (책 두께 계산)"
                value={pages}
                onChangeText={setPages}
                keyboardType="number-pad"
                maxLength={5}
              />
              <View style={styles.section}>
                <Text variant="caption" color="textSecondary">
                  판형 (책장 높이 계산)
                </Text>
                <View style={styles.chips}>
                  {BOOK_FORMATS.map((f) => (
                    <Chip
                      key={f.id}
                      label={f.label}
                      selected={format === f.id}
                      onPress={() => setFormat(format === f.id ? null : f.id)}
                    />
                  ))}
                </View>
              </View>
            </>
          ) : (
            <TextField
              label="러닝타임 (분)"
              value={runtime}
              onChangeText={setRuntime}
              keyboardType="number-pad"
              maxLength={4}
            />
          )}

          <View style={styles.section}>
            <Text variant="caption" color="textSecondary">
              장르
            </Text>
            <View style={styles.chips}>
              {COMMON_GENRES.map((g) => (
                <Chip
                  key={g.id}
                  label={g.name}
                  dotColor={genreColor(g.id, scheme)}
                  selected={genres.includes(g.id)}
                  onPress={() => toggleGenre(g.id)}
                />
              ))}
            </View>
          </View>

          <Button
            label="다음 · 상태 고르기"
            onPress={next}
            disabled={!canSave}
            loading={create.isPending}
            fullWidth
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </KeyboardAvoidAndroid>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  row: { flexDirection: 'row', gap: spacing.md },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
