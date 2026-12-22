import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { parseDecorTab } from '@/domain/decor';
import { Alert } from '@/lib/alert';
import { useAndroidBack } from '@/lib/useAndroidBack';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';

import { DECOR_TABS, DecorOptions, DecorPreview } from './DecorParts';
import { useDecorDraft } from './useDecorDraft';

const GUTTER = spacing.lg;

/**
 * 21 서재 꾸미기 (iOS 모달) — 영화 벽 / 책장 탭, 위에 실시간 미리보기(고정), 아래 선택지.
 * 우측 상단 "적용" = 저장 후 닫기. 바꾼 채로 취소하면 버릴지 물어봄.
 */
export function DecorScreen() {
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  // 딥링크로 바로 열면 뒤 화면이 없으니 서재로
  const close = () => (router.canGoBack() ? router.back() : router.replace('/library'));
  const m = useDecorDraft(parseDecorTab(tabParam), close);
  const inner = width - GUTTER * 2;

  const cancel = () => {
    if (!m.changed) return close();
    Alert.alert('바꾼 꾸미기를 버릴까요?', undefined, [
      { text: '계속 꾸미기', style: 'cancel' },
      { text: '버리기', style: 'destructive', onPress: close },
    ]);
  };
  useAndroidBack(m.changed, cancel);

  return (
    <View style={[styles.root, { backgroundColor: colors.card }]}>
      <Stack.Screen
        options={{
          title: '서재 꾸미기',
          gestureEnabled: !m.changed,
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={cancel}
              style={styles.headerButton}>
              <Text variant="bodyMedium">취소</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityHint="저장하고 서재로 돌아가요"
              accessibilityState={{ disabled: !m.ready || m.uploading }}
              disabled={!m.ready || m.uploading}
              hitSlop={8}
              onPress={m.apply}
              style={styles.headerButton}>
              <Text
                variant="bodyMedium"
                color={m.ready && !m.uploading ? 'text' : 'textDisabled'}
                style={{ fontFamily: fonts.sansBold }}>
                {m.uploading ? '올리는 중…' : '적용'}
              </Text>
            </Pressable>
          ),
        }}
      />
      <View style={[styles.top, { borderBottomColor: colors.border }]}>
        <Segmented options={DECOR_TABS} value={m.tab} onChange={m.setTab} />
        <DecorPreview tab={m.tab} decor={m.draft} samples={m.samples} width={inner} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <DecorOptions
          tab={m.tab}
          decor={m.draft}
          width={inner}
          setWall={m.setWall}
          setShelf={m.setShelf}
          pickPhoto={m.pickPhoto}
          clearPhoto={m.clearPhoto}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: {
    gap: spacing.md,
    paddingHorizontal: GUTTER,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  content: { padding: GUTTER, paddingBottom: spacing.xxxl },
  headerButton: { paddingHorizontal: spacing.xs },
});
