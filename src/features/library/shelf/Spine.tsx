import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { verticalChars, type ShelfBook } from '@/domain/shelf';
import { statusLabel } from '@/domain/status';
import type { WorkListItem } from '@/domain/workList';
import { isWeb } from '@/lib/responsive';
import type { ShelfPalette } from '@/theme/decor';
import { fonts } from '@/theme/tokens';

import { useLift } from '../useLift';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = {
  book: ShelfBook<WorkListItem>;
  shelf: ShelfPalette;
  onPress: (book: ShelfBook<WorkListItem>) => void;
  onLongPress?: (book: ShelfBook<WorkListItem>) => void;
  /** W5 — 고른 책은 살짝 위로 빠져 있음 */
  lifted?: boolean;
};

/** 책등 위아래 여백과 출판사 자리 */
const PAD = 8;
const LIFT = 14;
/** 책갈피가 책등 위로 내려오는 길이 — 읽는 중이면 제목을 이만큼 아래에서 시작 (첫 글자를 가리지 않게) */
const RIBBON_IN = 12;

/**
 * 책등 한 권 (11 · W5) — 일반 View 로 그림: 색 면 + 위아래 띠 + 세로쓰기 제목(한 글자씩) + 아래 출판사.
 * 책등 사진(domain/spinePhoto)이 있으면 색 · 글자 대신 사진 — 못 불러오면(오프라인 등) 색으로.
 * 지금 읽는 중이면 위에 빨간 책갈피, 읽을 예정이면 반투명.
 * 고르면 spring.object 로 LIFT 만큼 위로 빠지고, 다른 책을 고르면 같은 spring 으로 제자리에 내려앉음.
 * 웹 hover · 포커스는 hoverLift 만큼만.
 */
export const Spine = memo(function Spine({ book, shelf, onPress, onLongPress, lifted }: Props) {
  const { item, width, height, color, textColor, reading, planned, photo } = book;
  // 사진을 못 불러오면 그 URL 동안은 색 책등으로
  const [failed, setFailed] = useState<string | null>(null);
  const lift = useLift({ lifted: !!lifted, liftBy: LIFT });
  const showPhoto = !!photo && failed !== photo.uri;

  // 글자 크기 — 두께에 맞춰 (얇은 책은 작게), 제목은 남는 높이만큼만
  const titleSize = Math.max(9, Math.min(15, Math.floor(width * 0.5)));
  const titleLine = Math.round(titleSize * 1.08);
  const pubSize = Math.max(7, Math.min(9, titleSize - 3));
  const pubLine = Math.round(pubSize * 1.1);
  const publisher = item.publisher && width >= 18 ? item.publisher : null;
  // 출판사는 아래에 세 글자까지 — 제목 자리를 먼저
  const pubChars = publisher ? verticalChars(publisher, height < 160 ? 3 : 4) : [];
  const pubHeight = pubChars.length ? pubChars.length * pubLine + 4 : 0;
  const padTop = reading ? RIBBON_IN + 4 : PAD;
  const titleChars = verticalChars(item.title, (height - padTop - PAD - pubHeight - 4) / titleLine);

  const status = statusLabel('book', item.status);
  const label = [item.title, item.creators[0], item.publisher, status].filter(Boolean).join(', ');

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={
        isWeb ? '요약을 보여 줘요' : '작품 상세로 가요. 길게 누르면 책등 색 · 사진을 바꿀 수 있어요'
      }
      accessibilityState={isWeb ? { selected: !!lifted } : undefined}
      onPress={() => onPress(book)}
      onLongPress={onLongPress ? () => onLongPress(book) : undefined}
      delayLongPress={350}
      {...lift.handlers}
      style={[styles.press, { width, height }, lift.style]}>
      {showPhoto ? (
        <View style={[styles.body, { backgroundColor: color, opacity: planned ? 0.5 : 1 }]}>
          <Image
            source={{ uri: photo.uri, cacheKey: photo.cacheKey ?? undefined }}
            recyclingKey={photo.cacheKey ?? photo.uri}
            contentFit="cover"
            transition={120}
            cachePolicy="disk"
            onError={() => setFailed(photo.uri)}
            style={StyleSheet.absoluteFill}
            accessible={false}
          />
        </View>
      ) : (
        <View
          style={[
            styles.body,
            {
              backgroundColor: color,
              opacity: planned ? 0.5 : 1,
              paddingTop: padTop,
              paddingBottom: PAD,
            },
          ]}>
          {/* 위아래 장식 띠 — 실제 책등의 헤드밴드 느낌 */}
          <View style={[styles.band, styles.bandTop, { backgroundColor: textColor }]} />
          <Text
            allowFontScaling={false}
            numberOfLines={titleChars.length || 1}
            style={[
              styles.title,
              { color: textColor, fontSize: titleSize, lineHeight: titleLine, width },
            ]}>
            {titleChars.join('\n')}
          </Text>
          {pubChars.length ? (
            <Text
              allowFontScaling={false}
              numberOfLines={pubChars.length}
              style={[
                styles.publisher,
                { color: textColor, fontSize: pubSize, lineHeight: pubLine, width },
              ]}>
              {pubChars.join('\n')}
            </Text>
          ) : null}
          <View style={[styles.band, styles.bandBottom, { backgroundColor: textColor }]} />
        </View>
      )}
      {/* 책 사이 그늘 — 왼쪽 가장자리를 조금 어둡게 */}
      <View pointerEvents="none" style={[styles.edge, { backgroundColor: shelf.shadow }]} />
      {reading ? (
        <View
          pointerEvents="none"
          style={[
            styles.ribbon,
            { backgroundColor: shelf.ribbon, left: Math.max(3, width / 2 - 3) },
          ]}
        />
      ) : null}
    </AnimatedPressable>
  );
});

const styles = StyleSheet.create({
  press: { justifyContent: 'flex-end' },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    overflow: 'hidden',
  },
  band: { position: 'absolute', left: 0, right: 0, height: 2, opacity: 0.35 },
  bandTop: { top: 5 },
  bandBottom: { bottom: 5 },
  title: { fontFamily: fonts.sansBold, textAlign: 'center' },
  publisher: { fontFamily: fonts.sansMedium, textAlign: 'center', opacity: 0.85 },
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 1 },
  ribbon: {
    position: 'absolute',
    top: -10,
    width: 6,
    height: 10 + RIBBON_IN,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
  },
});
