import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { inRange, lineAtPoint, lineRange, type LineRange, type OcrLine } from '@/domain/ocr';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type Props = {
  uri: string;
  /** 인식한 사진 크기 (방향 보정 후) — 줄 상자 비율의 기준 */
  width: number;
  height: number;
  lines: OcrLine[];
  range: LineRange | null;
  onRangeChange: (range: LineRange) => void;
};

/**
 * 13 · W18 — 사진 위에 인식된 줄을 하이라이트하고, 끌어서 범위를 고름 (탭하면 한 줄).
 * 주어진 칸 안에 사진을 맞춰(contain) 그리므로 스크롤 없이 끌 수 있음.
 * 줄 상자·사진은 pointerEvents none — 손가락 위치는 늘 이 칸 기준.
 */
export function OcrLineSelector({ uri, width, height, lines, range, onRangeChange }: Props) {
  const { colors } = useTheme();
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const scale = box && width > 0 && height > 0 ? Math.min(box.w / width, box.h / height) : 0;
  const dw = width * scale;
  const dh = height * scale;

  // 드래그 시작 줄 — 이벤트 처리에서만 읽고 씀
  const drag = useRef<{ anchor: number; moved: boolean } | null>(null);

  const indexAt = (e: GestureResponderEvent) => {
    if (!dw || !dh) return -1;
    const { locationX, locationY } = e.nativeEvent;
    return lineAtPoint(lines, locationX / dw, locationY / dh);
  };
  const start = (e: GestureResponderEvent) => {
    const i = indexAt(e);
    drag.current = i >= 0 ? { anchor: i, moved: false } : null;
    if (i >= 0) onRangeChange(lineRange(i, i));
  };
  const move = (e: GestureResponderEvent) => {
    const d = drag.current;
    if (!d) return;
    const i = indexAt(e);
    if (i >= 0 && (d.moved || i !== d.anchor)) {
      d.moved = true;
      onRangeChange(lineRange(d.anchor, i));
    }
  };
  const end = () => {
    drag.current = null;
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setBox((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }));
  };

  return (
    <View style={styles.fill} onLayout={onLayout}>
      {scale > 0 ? (
        <View
          style={[styles.photo, { width: dw, height: dh }]}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="인식된 줄. 끌어서 남길 문장을 골라요"
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          // 위의 스크롤 · 시트 제스처에 넘기지 않음 (끄는 동안 화면이 움직이지 않게)
          onStartShouldSetResponderCapture={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={start}
          onResponderMove={move}
          onResponderRelease={end}
          onResponderTerminate={end}>
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            contentFit="fill"
            pointerEvents="none"
          />
          {lines.map((l, i) => {
            const selected = inRange(range, i);
            return (
              <View
                key={i}
                pointerEvents="none"
                style={[
                  styles.line,
                  {
                    left: l.box.x * dw - 2,
                    top: l.box.y * dh - 2,
                    width: l.box.w * dw + 4,
                    height: l.box.h * dh + 4,
                    backgroundColor: selected ? colors.book : 'rgba(255, 214, 10, 0.22)',
                    opacity: selected ? 0.38 : 1,
                    borderColor: selected ? colors.book : 'transparent',
                  },
                ]}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { position: 'relative' },
  line: { position: 'absolute', borderRadius: radius.cover, borderWidth: 1 },
});
