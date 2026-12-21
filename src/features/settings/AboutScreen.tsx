import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/** 성곡 세리프 저작권 표시 — CC BY-ND 는 저작권 정보 표시를 요구함 */
export const SUNGKOK_NOTICE = 'KMU80 성곡 세리프 © 국민대학교';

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
    name: '국립중앙도서관 ISBN 서지정보 · 저자 전거',
    detail: '쪽수 · 판형 · 분류 · 목차, 저자 정보',
    url: 'https://www.nl.go.kr/seoji/',
  },
  {
    name: '영화진흥위원회 KOBIS',
    detail: '국내 영화 정보 보완',
    url: 'https://www.kobis.or.kr',
  },
  {
    name: '위키백과 · 위키데이터',
    detail: '인물 약력 · 출생지 (위키백과 글은 CC BY-SA 4.0, 인물 화면에 원문 링크)',
    url: 'https://ko.wikipedia.org',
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

      <View style={[styles.card, { backgroundColor: colors.card }]}>
        <Text variant="bodyMedium">글꼴</Text>
        <View style={styles.source}>
          <Text>{SUNGKOK_NOTICE}</Text>
          <Text variant="caption" color="textSecondary">
            홈의 달마다 바뀌는 문구에 써요. CC BY-ND 라이선스로, 파일은 고치지 않고 그대로 담았어요.
          </Text>
          <Link
            label="80.kookmin.ac.kr/vision/font"
            onPress={() => open('https://80.kookmin.ac.kr/vision/font')}
          />
        </View>
        <View style={styles.source}>
          <Text>Wanted Sans © The Wanted Sans Project Authors</Text>
          <Text variant="caption" color="textSecondary">
            앱의 기본 글씨에 써요. SIL Open Font License
          </Text>
          <Link
            label="github.com/wanteddev/wanted-sans"
            onPress={() => open('https://github.com/wanteddev/wanted-sans')}
          />
        </View>
        <View style={styles.source}>
          <Text>부크크 명조 © (주)부크크</Text>
          <Text variant="caption" color="textSecondary">
            문장 · 리뷰처럼 옮겨 적는 글에 써요. 상업적 사용이 허락된 무료 글꼴로, 파일은 고치지
            않고 그대로 담았어요.
          </Text>
          <Link label="bookk.co.kr/font" onPress={() => open('https://bookk.co.kr/font')} />
        </View>
      </View>

      <Text variant="caption" color="textSecondary">
        표지·포스터 이미지는 각 출처가 준 주소를 그대로 보여 주고 서버에 저장하지 않아요. 직접 찍은
        표지 사진만 내 계정에 저장돼요.
      </Text>
    </ScrollView>
  );
}

/**
 * TMDB 공식 로고 (Primary short, https://www.themoviedb.org/about/logos-attribution 에서 받은 SVG 그대로).
 * 비율 273.42 : 35.52 유지
 */
const TMDB_LOGO = require('../../../assets/images/tmdb-logo.svg');

export function TmdbMark() {
  return (
    <Image
      source={TMDB_LOGO}
      accessibilityRole="image"
      accessibilityLabel="TMDB"
      contentFit="contain"
      style={styles.mark}
    />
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
  mark: { alignSelf: 'flex-start', height: 20, aspectRatio: 273.42 / 35.52 },
  link: { textDecorationLine: 'underline' },
});
