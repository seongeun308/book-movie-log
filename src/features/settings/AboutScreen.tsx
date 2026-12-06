import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/** TMDB 고지 문구 — TMDB API 이용 약관이 요구하는 영문 그대로 (PLANNING §9 외부 API) */
export const TMDB_NOTICE =
  'This product uses the TMDB API but is not endorsed or certified by TMDB.';

const SOURCES = [
  {
    name: '카카오 책 검색',
    detail: '책 검색 · 기본 정보',
    url: 'https://developers.kakao.com',
  },
  {
    name: '국립중앙도서관 ISBN 서지정보',
    detail: '쪽수 · 판형 · 분류',
    url: 'https://www.nl.go.kr/seoji/',
  },
  {
    name: '영화진흥위원회 KOBIS',
    detail: '국내 영화 정보 보완',
    url: 'https://www.kobis.or.kr',
  },
] as const;

/** 18 → 정보 · 데이터 출처 (About/Credits) */
export function AboutScreen() {
  const { colors } = useTheme();
  const open = (url: string) => void WebBrowser.openBrowserAsync(url);
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '정보 · 데이터 출처' }} />

      <View style={styles.head}>
        <Text variant="title">{Constants.expoConfig?.name ?? 'Book Movie Log'}</Text>
        <Text color="textSecondary">버전 {Constants.expoConfig?.version ?? '-'}</Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card }]}>
        <TmdbMark />
        <Text>{TMDB_NOTICE}</Text>
        <Text variant="caption" color="textSecondary">
          영화 정보와 포스터는 TMDB(The Movie Database)에서 가져와요. 이 앱은 TMDB 의 승인이나
          인증을 받은 서비스가 아니에요.
        </Text>
        <Link label="themoviedb.org" onPress={() => open('https://www.themoviedb.org')} />
      </View>

      <View style={[styles.card, { backgroundColor: colors.card }]}>
        <Text variant="bodyMedium">책·영화 정보 출처</Text>
        {SOURCES.map((s) => (
          <View key={s.name} style={styles.source}>
            <Text>{s.name}</Text>
            <Text variant="caption" color="textSecondary">
              {s.detail}
            </Text>
            <Link label={s.url.replace(/^https:\/\//, '')} onPress={() => open(s.url)} />
          </View>
        ))}
      </View>

      <Text variant="caption" color="textSecondary">
        표지·포스터 이미지는 각 출처가 준 주소를 그대로 보여 주고 서버에 저장하지 않아요. 직접 찍은
        표지 사진만 내 계정에 저장돼요.
      </Text>
    </ScrollView>
  );
}

/**
 * TMDB 표기 — 공식 로고 파일을 넣기 전까지 TMDB 브랜드 색으로 만든 글자 표시.
 * TODO: TMDB 공식 로고(https://www.themoviedb.org/about/logos-attribution) SVG/PNG 를 assets 에 추가해 교체
 */
function TmdbMark() {
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="TMDB"
      style={[styles.mark, { backgroundColor: '#0D253F' }]}>
      <Text variant="heading" style={styles.markText}>
        TMDB
      </Text>
    </View>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8}>
      {({ pressed }) => (
        <Text variant="caption" style={[styles.link, { opacity: pressed ? 0.6 : 1 }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxxl },
  head: { gap: spacing.xs },
  card: { borderRadius: radius.card, padding: spacing.lg, gap: spacing.md },
  source: { gap: spacing.xxs },
  mark: {
    alignSelf: 'flex-start',
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  markText: { color: '#01B4E4', letterSpacing: 1 },
  link: { textDecorationLine: 'underline' },
});
