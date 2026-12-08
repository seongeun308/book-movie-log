import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ShelfPropKind } from '@/domain/shelf';
import type { PropColors } from '@/theme/decor';

type Props = { kind: ShelfPropKind; width: number; colors: PropColors };

/**
 * 책장 소품 (꾸미기 21) — 일반 View 로 그림(책등 · 북엔드와 같은 방식, 네이티브 모듈 없음).
 * 놓는 칸 · 쪽은 domain/shelf shelfPropFor · shelfPropSide. 스크린 리더에는 숨김(장식).
 */
export const ShelfProp = memo(function ShelfProp({ kind, width, colors }: Props) {
  return (
    <View
      style={[styles.root, { width }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {kind === 'plant' ? <Plant w={width} c={colors} /> : <Lamp w={width} c={colors} />}
    </View>
  );
});

/** 잎 — 화분 입구를 축으로 돌린 타원 (각도 · 길이 · 색) */
const LEAVES: [number, number, 'leaf' | 'leafDark'][] = [
  [-52, 0.78, 'leafDark'],
  [-24, 1.0, 'leaf'],
  [0, 1.12, 'leafDark'],
  [22, 0.96, 'leaf'],
  [48, 0.8, 'leafDark'],
  [-8, 0.7, 'leaf'],
];

/** 화분 — 테라코타 화분 + 위로 퍼진 잎 */
function Plant({ w, c }: { w: number; c: PropColors }) {
  const potH = Math.round(w * 0.72);
  const potW = Math.round(w * 0.66);
  const leafW = Math.max(6, Math.round(w * 0.3));
  const leafL = Math.round(w * 1.5);
  return (
    <View style={{ width: w, height: potH + leafL + 4 }}>
      {LEAVES.map(([deg, len, tone], i) => {
        const l = Math.round(leafL * len);
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: (w - leafW) / 2,
              bottom: potH - l,
              width: leafW,
              height: l * 2,
              transform: [{ rotate: `${deg}deg` }],
            }}>
            <View style={{ height: l, borderRadius: leafW, backgroundColor: c[tone] }} />
          </View>
        );
      })}
      {/* 화분 몸통 — 아래로 좁아지는 느낌만 (아래 모서리 둥글게) */}
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          left: (w - potW) / 2,
          width: potW,
          height: potH,
          backgroundColor: c.pot,
          borderBottomLeftRadius: potW * 0.32,
          borderBottomRightRadius: potW * 0.32,
          boxShadow: 'inset -4px 0 6px rgba(0,0,0,0.12)',
        }}
      />
      {/* 화분 테두리 */}
      <View
        style={{
          position: 'absolute',
          bottom: potH - 5,
          left: (w - potW) / 2 - 2,
          width: potW + 4,
          height: 6,
          borderRadius: 2,
          backgroundColor: c.potRim,
        }}
      />
    </View>
  );
}

/** 조명 — 둥근 갓 · 황동 기둥 · 받침, 갓 아래로 따뜻한 빛이 옆 책까지 번짐 */
function Lamp({ w, c }: { w: number; c: PropColors }) {
  const shadeW = w;
  const shadeH = Math.round(w * 0.5);
  const stemH = Math.round(w * 2.2);
  const baseW = Math.round(w * 0.72);
  const glow = w * 3.2;
  return (
    <View style={{ width: w, height: shadeH + stemH + 5 }}>
      <View
        style={{
          position: 'absolute',
          top: shadeH - glow * 0.18,
          left: (w - glow) / 2,
          width: glow,
          height: glow,
          backgroundImage: `radial-gradient(ellipse at center, ${c.lampGlow} 0%, transparent 65%)`,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 5,
          left: w / 2 - 1.5,
          width: 3,
          height: stemH,
          backgroundColor: c.lampMetal,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          left: (w - baseW) / 2,
          width: baseW,
          height: 5,
          borderTopLeftRadius: 3,
          borderTopRightRadius: 3,
          backgroundColor: c.lampMetal,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: shadeW,
          height: shadeH,
          borderTopLeftRadius: shadeW / 2,
          borderTopRightRadius: shadeW / 2,
          backgroundColor: c.lampShade,
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.14) 0%, rgba(0,0,0,0.12) 100%)',
        }}
      />
      {/* 갓 아래 테두리 — 불빛이 비치는 가장자리 */}
      <View
        style={{
          position: 'absolute',
          top: shadeH - 2,
          left: 0,
          width: shadeW,
          height: 2,
          backgroundColor: c.lampMetal,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { justifyContent: 'flex-end', alignItems: 'center' },
});
