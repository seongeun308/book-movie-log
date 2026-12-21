import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { MenuButton } from '@/components/MenuButton';
import { Cover } from '@/components/Cover';
import { Reveal } from '@/components/motion/Reveal';
import { RatingStars } from '@/components/RatingStars';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { StatusBadge } from '@/components/StatusBadge';
import { Text } from '@/components/Text';
import { COMMON_GENRES, genreColor } from '@/domain/genre';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type Palette } from '@/theme/tokens';

import { ModalDemo } from './ModalDemo';

/** 개발용: 라이트/다크 토큰과 공용 컴포넌트를 한 화면에서 확인 (M0 다크 토큰 초안 검토) */
export function ComponentGallery() {
  const { colors, scheme } = useTheme();
  const [rating, setRating] = useState<number | null>(3.5);
  const [scope, setScope] = useState<'all' | 'movie' | 'book'>('all');
  const [genres, setGenres] = useState<string[]>(['drama']);
  const [revealKey, setRevealKey] = useState(0);
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [sort, setSort] = useState<'recent' | 'title'>('recent');

  return (
    <Screen scroll edges={[]}>
      <Section title={`색 토큰 · ${scheme}`}>
        <View style={styles.wrap}>
          {(Object.keys(colors) as (keyof Palette)[]).map((k) => (
            <View key={k} style={styles.swatchItem}>
              <View
                style={[styles.swatch, { backgroundColor: colors[k], borderColor: colors.border }]}
              />
              <Text variant="small" color="textSecondary">
                {k}
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="글자">
        <Text variant="title">제목 22 · 기록의 즐거움</Text>
        <Text variant="heading">소제목 17</Text>
        <Text>본문 15 — 보고 읽은 것을 기록하고, 전시하고, 돌아보고, 공유합니다.</Text>
        <Text variant="caption" color="textSecondary">
          보조 13
        </Text>
        <Text variant="quote">“우리는 모두 각자의 방식으로 길을 찾는다.”</Text>
      </Section>

      <Section title="버튼">
        <Button label="저장하고 리뷰 쓰기" />
        <Button label="취소" variant="secondary" />
        <Button label="건너뛰기" variant="ghost" />
        <Button label="계정 삭제" variant="danger" />
        <Button label="저장 중" loading />
      </Section>

      <Section title="세그먼트 · 칩">
        <Segmented
          options={[
            { value: 'all', label: '전체' },
            { value: 'movie', label: '영화' },
            { value: 'book', label: '책' },
          ]}
          value={scope}
          onChange={setScope}
        />
        <View style={styles.wrap}>
          {COMMON_GENRES.map((g) => (
            <Chip
              key={g.id}
              label={g.name}
              dotColor={genreColor(g.id, scheme)}
              selected={genres.includes(g.id)}
              onPress={() =>
                setGenres((cur) =>
                  cur.includes(g.id) ? cur.filter((x) => x !== g.id) : [...cur, g.id],
                )
              }
            />
          ))}
        </View>
      </Section>

      <Section title="상태 배지">
        <View style={styles.wrap}>
          <StatusBadge type="movie" status="planned" />
          <StatusBadge type="movie" status="in_progress" />
          <StatusBadge type="movie" status="done" />
          <StatusBadge type="book" status="planned" />
          <StatusBadge type="book" status="in_progress" />
          <StatusBadge type="book" status="done" round={2} />
        </View>
      </Section>

      <Section title={`평점 · ${rating ?? '-'}`}>
        <RatingStars value={rating} onChange={setRating} size={32} />
        <RatingStars value={4} size={16} />
      </Section>

      <Section title="표지 (이미지 실패 → 기본 표지)">
        <View style={styles.wrap}>
          <Cover uri={null} title="헤어질 결심" type="movie" width={88} />
          <Cover uri={null} title="데미안" type="book" width={88} fallbackColor="#5E7A6B" />
          <Cover uri="https://invalid.example/x.jpg" title="실패한 이미지" type="book" width={88} />
          <Cover uri={null} title="볼 예정" type="movie" width={88} dimmed />
        </View>
      </Section>

      <Section title="모션 · 차례로 등장">
        <View key={revealKey} style={styles.wrap}>
          {REVEAL_SAMPLES.map((s, i) => (
            <Reveal key={s.title} index={i}>
              <Cover uri={null} title={s.title} type={s.type} width={72} />
            </Reveal>
          ))}
        </View>
        <Button label="다시 재생" variant="secondary" onPress={() => setRevealKey((k) => k + 1)} />
      </Section>

      <Section title="모션 · 선택 표시 · 누름 · 모달">
        <Text variant="caption" color="textSecondary">
          선택 배경은 새 칸으로 미끄러지고, 칩·메뉴 버튼은 누르면 살짝 줄어듦. 상단 메뉴는 이 페이지 위
          메뉴로 확인.
        </Text>
        <Segmented
          options={[
            { value: 'week', label: '주' },
            { value: 'month', label: '월' },
            { value: 'year', label: '년' },
          ]}
          value={period}
          onChange={setPeriod}
        />
        <View style={styles.wrap}>
          <Chip label="오늘" onPress={() => {}} />
          <MenuButton
            label={sort === 'recent' ? '최신 등록순' : '제목순'}
            title="정렬"
            options={[
              { value: 'recent', label: '최신 등록순' },
              { value: 'title', label: '제목순' },
            ]}
            value={sort}
            onChange={setSort}
          />
        </View>
        <ModalDemo />
      </Section>
    </Screen>
  );
}

const REVEAL_SAMPLES = [
  { title: '헤어질 결심', type: 'movie' },
  { title: '데미안', type: 'book' },
  { title: '애프터썬', type: 'movie' },
  { title: '작별하지 않는다', type: 'book' },
  { title: '퍼펙트 데이즈', type: 'movie' },
  { title: '이처럼 사소한 것들', type: 'book' },
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text variant="heading">{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatchItem: { width: 72, gap: 2 },
  swatch: { width: 72, height: 32, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth },
});
