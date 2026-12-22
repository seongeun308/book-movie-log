import { Image } from 'expo-image';
import { useState } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';

import { sharpCoverUrl } from '@/domain/cover';
import type { WorkType } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

/** 포스터·표지 비율 (세로/가로) — 포스터 2:3, 국판 책과 비슷 */
export const COVER_ASPECT = 1.48;

type Props = {
  uri: string | null | undefined;
  /** 디스크 캐시 키 — 서명 URL 처럼 주소가 바뀌어도 같은 이미지일 때 */
  cacheKey?: string;
  title: string;
  type: WorkType;
  width: number;
  /** 포스터·표지 비율 (세로/가로). 기본 1.48 (포스터 2:3, 국판 책과 비슷) */
  aspect?: number;
  /** 대표색 — 기본 표지 배경에 사용 */
  fallbackColor?: string | null;
  /** '예정' 은 반투명 (§4.5) */
  dimmed?: boolean;
};

/** 표지·포스터. 이미지가 없거나 실패하면 제목이 들어간 기본 표지 (27) */
export function Cover({
  uri,
  cacheKey,
  title,
  type,
  width,
  aspect = COVER_ASPECT,
  fallbackColor,
  dimmed,
}: Props) {
  const { colors } = useTheme();
  // 실패를 주소별로 기억 — 긴 목록(FlashList)에서 칸이 다른 작품으로 재사용돼도 남지 않게
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const height = Math.round(width * aspect);
  // 책 표지는 그릴 크기에 맞는 큰 주소로, 그 주소가 안 되면 저장된 주소로 한 번 더
  const [failedSharp, setFailedSharp] = useState<string | null>(null);
  const sharp = uri ? sharpCoverUrl(uri, width * PixelRatio.get()) : null;
  const shown = sharp !== failedSharp ? sharp : uri;
  const showFallback = !uri || failedUri === uri;
  const bg = fallbackColor ?? colors[type];

  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`${title} ${type === 'movie' ? '포스터' : '표지'}`}
      style={[
        styles.box,
        { width, height, backgroundColor: colors.surface, opacity: dimmed ? 0.45 : 1 },
      ]}>
      {showFallback ? (
        <View style={[styles.fallback, { backgroundColor: bg }]}>
          <Text
            variant={width < 64 ? 'small' : 'caption'}
            numberOfLines={4}
            color={type === 'movie' ? 'onMovie' : 'onBook'}
            style={styles.fallbackText}>
            {title}
          </Text>
        </View>
      ) : (
        <>
          {/* 불러오는 동안 보이는 자리 — 빈 회색 칸 대신 제목 첫 글자. 이미지가 오면 그 위를 덮음 */}
          <View style={styles.pending} aria-hidden>
            <Text variant={width < 64 ? 'caption' : 'title'} color="textDisabled">
              {initial(title)}
            </Text>
          </View>
          <Image
            source={{ uri: shown ?? uri, cacheKey }}
            recyclingKey={cacheKey ?? uri}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
            cachePolicy="disk"
            onError={() => (shown === uri ? setFailedUri(uri) : setFailedSharp(shown ?? null))}
          />
        </>
      )}
    </View>
  );
}

/** 제목의 첫 글자(이모지 · 조합 문자도 한 글자로). 비어 있으면 빈 문자열 */
function initial(title: string): string {
  return Array.from(title.trim())[0] ?? '';
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.cover, overflow: 'hidden' },
  fallback: { flex: 1, padding: spacing.sm, justifyContent: 'flex-end' },
  pending: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: { fontFamily: fonts.serifBold },
});
