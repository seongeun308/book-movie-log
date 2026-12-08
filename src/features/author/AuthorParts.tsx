import { StyleSheet, View } from 'react-native';

import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import type { AuthorProfile } from '@/domain/author';
import type { InfoSource } from '@/domain/person';
import { SourceLine } from '@/features/person/PersonParts';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/** "소설가 · 시인 · 1970년생" — 직업은 전거에 있을 때만 */
export function authorLine(author: AuthorProfile): string | null {
  const parts = [...author.jobs, author.birthYear ? `${author.birthYear}년생` : null].filter(
    Boolean,
  );
  return parts.length ? parts.join(' · ') : null;
}

/** 이름 기반 페이지 안내 — 전거가 없어 같은 이름의 다른 저자 책이 섞일 수 있음 */
export function SameNameNotice({ layout }: { layout: 'app' | 'web' }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.notice,
        { backgroundColor: colors.surface },
        layout === 'web' && styles.noticeWeb,
      ]}>
      <SymbolView
        name={{ ios: 'info.circle', android: 'info', web: 'info' }}
        tintColor={colors.textSecondary}
        size={16}
      />
      <Text variant="caption" color="textSecondary" style={styles.noticeText}>
        이름으로 찾은 책이에요. 동명이인이 섞여 있을 수 있어요.
      </Text>
    </View>
  );
}

/** 예전 응답(출처 목록 없음)용 — 전거 페이지는 국립중앙도서관(저자 · 저서) + 카카오(표지), 이름 기반은 카카오 */
function fallbackSources(byName: boolean): InfoSource[] {
  return (byName ? ['카카오'] : ['국립중앙도서관', '카카오']).map((label) => ({ label, url: null }));
}

/** 출처 표시 — 실제로 쓴 출처 (약력을 가져왔으면 위키백과 링크까지) */
export function AuthorSource({ author, byName }: { author: AuthorProfile; byName: boolean }) {
  return (
    <SourceLine
      sources={author.sources?.length ? author.sources : fallbackSources(byName)}
      align="right"
    />
  );
}

/** 약력 아래에 붙일 출처 — 주소가 있는 것(위키백과, CC BY-SA)만 */
export const biographySources = (author: AuthorProfile): InfoSource[] =>
  (author.sources ?? []).filter((s) => s.url);

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.card,
  },
  noticeWeb: { alignSelf: 'flex-start' },
  noticeText: { flexShrink: 1 },
});
