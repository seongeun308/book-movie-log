import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { isWeb } from '@/lib/responsive';
import { ApiError } from '@/queries/works';
import { spacing } from '@/theme/tokens';

import { goBarcode } from './goBarcode';
import { goManual } from './useAddFromSearch';

/** 25 검색 결과 없음 */
export function EmptyState() {
  return (
    <View style={styles.center}>
      <Text variant="heading">찾는 작품이 없어요</Text>
      <Text color="textSecondary" style={styles.centerText}>
        원제나 감독·배우·작가 이름으로 다시 찾아보세요.{'\n'}독립출판물·영화제 상영작은 직접 등록할
        수 있어요.
      </Text>
      <View style={styles.actions}>
        {isWeb ? null : <Button label="바코드로 찾기" variant="secondary" onPress={goBarcode} />}
        <Button label="직접 등록하기" variant="secondary" onPress={goManual} />
      </View>
    </View>
  );
}

/** 27 외부 API 실패 */
export function ErrorState({ error, onRetry }: { error?: Error | null; onRetry: () => void }) {
  const offline = error instanceof ApiError && error.code === 'network';
  return (
    <View style={styles.center}>
      <Text variant="heading">작품 정보를 불러오지 못했어요</Text>
      <Text color="textSecondary" style={styles.centerText}>
        {offline
          ? '인터넷 연결을 확인한 뒤 다시 시도해 주세요.'
          : '영화·책 정보 서비스가 잠시 응답하지 않아요.\n조금 뒤 다시 시도하거나 직접 등록해 주세요.'}
      </Text>
      <View style={styles.actions}>
        <Button label="다시 시도" onPress={onRetry} />
        <Button label="직접 등록하기" variant="secondary" onPress={goManual} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: spacing.md, padding: spacing.xxl, paddingTop: spacing.xxxl },
  centerText: { textAlign: 'center' },
  actions: { flexDirection: 'row', gap: spacing.sm },
});
