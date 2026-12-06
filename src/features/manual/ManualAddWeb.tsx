import { router, Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Cover } from '@/components/Cover';
import { PageContainer } from '@/components/PageContainer';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { BOOK_FORMATS, type BookFormatId } from '@/domain/bookSize';
import { formatMonthDay } from '@/domain/detail';
import { COMMON_GENRES, genreColor, type CommonGenre } from '@/domain/genre';
import { statusLabel } from '@/domain/status';
import { RECORD_STATUSES, type RecordStatus, type WorkType } from '@/domain/types';
import { Alert } from '@/lib/alert';
import { today as getToday } from '@/lib/date';
import { showSaveError } from '@/lib/saveError';
import { useSettings } from '@/queries/settings';
import { useManualRegister } from '@/queries/works';
import { StatusOptions } from '@/features/record/StatusOptions';
import { pickCoverPhoto, type PickedPhoto } from '@/features/work/coverActions';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { toPositiveInt } from './parse';

const COVER_WIDTH = 200;

/**
 * W20 직접 등록 (웹 ≥768px) — 본문 960px. 필드·규칙은 15 와 같음.
 * 책/영화 전환 → 왼쪽 표지 올리기(파일 선택, 없으면 기본 표지) · 오른쪽 입력 칸
 * → "저장하면서 바로 기록하기" 상태 → 하단 고정 바(취소 · 등록하고 기록하기) → 작품 상세(W3)
 */
export function ManualAddWeb() {
  const { colors, scheme } = useTheme();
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
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [status, setStatus] = useState<RecordStatus>('in_progress');
  const { defaultDate } = useSettings();
  const register = useManualRegister();

  const yearNum = toPositiveInt(year);
  const yearValid = !year || (yearNum !== null && yearNum >= 1800 && yearNum <= 2100);
  const canSave = title.trim().length > 0 && yearValid;
  const today = getToday();
  const date = status === 'planned' || defaultDate === 'none' ? null : today;

  const switchType = (t: WorkType) => {
    setType(t);
    // 영화는 대부분 본 뒤에 기록 (PLANNING §2.1) — 05 시트의 기본 상태와 같게
    setStatus(t === 'movie' ? 'done' : 'in_progress');
  };
  const toggleGenre = (g: CommonGenre) =>
    setGenres((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));

  const choosePhoto = async () => {
    try {
      const picked = await pickCoverPhoto('library');
      if (picked) setPhoto(picked);
    } catch {
      Alert.alert('사진을 열 수 없어요', '다른 사진으로 다시 시도해 주세요.');
    }
  };

  const cancel = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const save = (): void => {
    const t = title.trim();
    register.mutate(
      {
        type,
        title: t,
        creator: creator.trim() || null,
        publisher: type === 'book' ? publisher.trim() || null : null,
        year: yearNum,
        genres,
        pageCount: type === 'book' ? toPositiveInt(pages) : null,
        format: type === 'book' ? format : null,
        runtime: type === 'movie' ? toPositiveInt(runtime) : null,
        country: type === 'movie' ? country.trim() || null : null,
        photo: type === 'book' ? photo : null,
        status,
        date,
      },
      {
        onSuccess: ({ workId, coverFailed }) => {
          router.replace({ pathname: '/work/[id]', params: { id: workId } });
          if (coverFailed)
            Alert.alert(
              '표지 사진을 올리지 못했어요',
              '작품과 기록은 저장됐어요. 상세 화면의 더 보기 → 표지 바꾸기에서 다시 올려 주세요.',
            );
        },
        onError: (e) => showSaveError(e, { retry: save }),
      },
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false, title: '직접 등록' }} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PageContainer maxWidth={960} style={styles.page}>
          <View style={styles.head}>
            <View style={styles.flex}>
              <Text variant="title">직접 등록</Text>
              <Text color="textSecondary">
                검색에 없는 독립출판물 · 해외 원서 · 영화제 상영작을 등록해요. 나에게만 보여요.
              </Text>
            </View>
            <View style={styles.typeSwitch}>
              <Segmented<WorkType>
                options={[
                  { value: 'book', label: '책' },
                  { value: 'movie', label: '영화' },
                ]}
                value={type}
                onChange={switchType}
              />
            </View>
          </View>

          <View style={styles.columns}>
            <View style={styles.coverColumn}>
              <Cover
                key={photo?.uri ?? 'none'}
                uri={type === 'book' ? photo?.uri : null}
                title={title.trim() || (type === 'movie' ? '영화 제목' : '책 제목')}
                type={type}
                width={COVER_WIDTH}
              />
              {type === 'book' ? (
                <>
                  <Button
                    label={photo ? '다른 사진 고르기' : '표지 올리기'}
                    variant="secondary"
                    onPress={choosePhoto}
                    fullWidth
                  />
                  {photo ? (
                    <Button
                      label="표지 빼기"
                      variant="ghost"
                      onPress={() => setPhoto(null)}
                      fullWidth
                    />
                  ) : null}
                  <Text variant="caption" color="textSecondary">
                    없으면 제목이 들어간 기본 표지를 써요. 사진은 줄여서(긴 변 1200px) 올려요.
                  </Text>
                </>
              ) : (
                <Text variant="caption" color="textSecondary">
                  직접 등록한 영화는 제목이 들어간 기본 포스터를 써요.
                </Text>
              )}
            </View>

            <View style={styles.fields}>
              <TextField label="제목" required value={title} onChangeText={setTitle} />
              <Row>
                <TextField
                  label={type === 'movie' ? '감독' : '작가'}
                  value={creator}
                  onChangeText={setCreator}
                />
                {type === 'book' ? (
                  <TextField label="출판사" value={publisher} onChangeText={setPublisher} />
                ) : (
                  <TextField label="국가" value={country} onChangeText={setCountry} />
                )}
              </Row>
              <Row>
                <TextField
                  label={type === 'movie' ? '개봉 연도' : '출간 연도'}
                  value={year}
                  onChangeText={setYear}
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="2024"
                />
                {type === 'book' ? (
                  <TextField
                    label="쪽수 (책 두께 계산)"
                    value={pages}
                    onChangeText={setPages}
                    inputMode="numeric"
                    maxLength={5}
                  />
                ) : (
                  <TextField
                    label="러닝타임 (분)"
                    value={runtime}
                    onChangeText={setRuntime}
                    inputMode="numeric"
                    maxLength={4}
                  />
                )}
              </Row>
              {!yearValid ? (
                <Text variant="caption" color="danger">
                  연도를 네 자리로 입력해 주세요.
                </Text>
              ) : null}

              {type === 'book' ? (
                <Field label="판형 (책장 높이 계산)">
                  {BOOK_FORMATS.map((f) => (
                    <Chip
                      key={f.id}
                      label={f.label}
                      selected={format === f.id}
                      onPress={() => setFormat(format === f.id ? null : f.id)}
                    />
                  ))}
                </Field>
              ) : null}

              <Field label="장르">
                {COMMON_GENRES.map((g) => (
                  <Chip
                    key={g.id}
                    label={g.name}
                    dotColor={genreColor(g.id, scheme)}
                    selected={genres.includes(g.id)}
                    onPress={() => toggleGenre(g.id)}
                  />
                ))}
              </Field>

              <View
                style={[
                  styles.record,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}>
                <Text variant="heading">저장하면서 바로 기록하기</Text>
                <StatusOptions
                  type={type}
                  statuses={RECORD_STATUSES}
                  value={status}
                  onChange={setStatus}
                />
                <Text variant="caption" color="textSecondary">
                  {date
                    ? `"${statusLabel(type, status)}" ${formatMonthDay(date)}(오늘)로 기록돼요. 날짜는 상세 화면에서 고칠 수 있어요.`
                    : status === 'planned'
                      ? '예정은 캘린더에 표시되지 않아요.'
                      : '날짜 없이 기록돼요(설정의 기본 날짜). 상세 화면에서 날짜를 넣을 수 있어요.'}
                </Text>
              </View>
            </View>
          </View>
        </PageContainer>
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <PageContainer maxWidth={960} style={styles.barInner}>
          <Text variant="caption" color="textSecondary" style={styles.flex}>
            {title.trim() ? '' : '제목을 입력하면 등록할 수 있어요.'}
          </Text>
          <Button label="취소" variant="ghost" onPress={cancel} />
          <Button
            label="등록하고 기록하기"
            onPress={save}
            disabled={!canSave}
            loading={register.isPending}
          />
        </PageContainer>
      </View>
    </View>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { paddingBottom: spacing.xxxl },
  page: { paddingTop: spacing.xxl, gap: spacing.xxl },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xl, flexWrap: 'wrap' },
  typeSwitch: { width: 200 },
  columns: { flexDirection: 'row', gap: spacing.xxl, alignItems: 'flex-start' },
  coverColumn: { width: COVER_WIDTH, gap: spacing.md },
  fields: { flex: 1, gap: spacing.lg, minWidth: 0 },
  row: { flexDirection: 'row', gap: spacing.md },
  field: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  record: { padding: spacing.lg, borderRadius: radius.card, borderWidth: 1, gap: spacing.md },
  bar: { borderTopWidth: StyleSheet.hairlineWidth },
  barInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
});
