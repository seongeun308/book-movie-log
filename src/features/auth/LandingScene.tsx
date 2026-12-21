import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { duration, easing, stageOffset, stagger } from '@/theme/motion';
import { genreColors, palettes, radius, spacing } from '@/theme/tokens';

/**
 * W9 랜딩 장면 — 추상 표지·포스터·책등이 원근감 있게 한 줄로 서서 아주 천천히 흐름.
 * 실제 표지 이미지는 쓰지 않음(PLANNING §12 #11) — 토큰 색 도형과 제목 자리 막대만.
 * 처음 열릴 때 duration.stage 로 한 번 올라오고, 그 뒤 duration.drift 로 끝없이 흐름.
 * 동작 줄이기면 흐르지 않고, 올라오지 않고 페이드만.
 */

const brand = palettes.light;

type Kind = 'spine' | 'cover' | 'poster';
type Item = { kind: Kind; w: number; h: number; color: string; mark: string };

/** 영화(슬레이트·포스터)와 책(샌드·책등)이 섞인 한 줄 — 색은 모두 토큰 */
const ITEMS: Item[] = [
  { kind: 'poster', w: 132, h: 196, color: brand.movie, mark: brand.onMovie },
  { kind: 'spine', w: 30, h: 176, color: brand.book, mark: brand.onBook },
  { kind: 'spine', w: 24, h: 196, color: genreColors.history, mark: brand.onMovie },
  { kind: 'cover', w: 124, h: 180, color: genreColors.essay, mark: brand.onBook },
  { kind: 'spine', w: 36, h: 168, color: brand.bookText, mark: brand.onMovie },
  { kind: 'poster', w: 132, h: 196, color: genreColors.thriller, mark: brand.onMovie },
  { kind: 'spine', w: 26, h: 188, color: brand.surface, mark: brand.onBook },
  { kind: 'cover', w: 120, h: 172, color: genreColors.drama, mark: brand.onMovie },
  { kind: 'spine', w: 32, h: 200, color: genreColors.sf, mark: brand.onMovie },
  { kind: 'poster', w: 132, h: 196, color: brand.textSecondary, mark: brand.onMovie },
  { kind: 'spine', w: 22, h: 180, color: genreColors.animation, mark: brand.onBook },
  { kind: 'spine', w: 34, h: 164, color: brand.movie, mark: brand.onMovie },
  { kind: 'cover', w: 124, h: 184, color: genreColors.humanities, mark: brand.onBook },
];

const GAP = spacing.md;
/** 한 벌의 폭 — 두 벌을 잇대어 놓고 이만큼 흘러가면 처음과 같은 모습이 되어 이음매가 없음 */
const SET_WIDTH = ITEMS.reduce((sum, it) => sum + it.w + GAP, 0);

export function LandingScene({ compact }: { compact: boolean }) {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    // 등장 연출이 끝난 뒤부터 흐름
    const settle = duration.stage + stagger.max * stagger.step;
    x.set(
      withDelay(
        settle,
        withRepeat(
          withTiming(-SET_WIDTH, { duration: duration.drift, easing: easing.linear }),
          -1,
          false,
        ),
      ),
    );
  }, [reduced, x]);

  const drift = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View aria-hidden style={[styles.band, compact && styles.bandCompact, edgeFade]}>
      <View style={[styles.stage, compact && styles.stageCompact]}>
        <Animated.View style={[styles.strip, drift]}>
          {[0, 1].map((set) =>
            ITEMS.map((it, i) => (
              <StageIn key={`${set}-${i}`} index={set === 0 ? i : stagger.max}>
                <Shape item={it} />
              </StageIn>
            )),
          )}
        </Animated.View>
        <View style={styles.shelf} />
      </View>
    </View>
  );
}

/**
 * 장면 물건·문구가 올라오는 연출(duration.stage) — 앞쪽부터 차례로, 동작 줄이기면 페이드만.
 * entering 레이아웃 애니메이션은 웹에서 원근 변환 안의 자리를 잘못 재고
 * 백그라운드 탭에서 숨김으로 남을 수 있어 shared value 로 직접 함.
 */
export function StageIn({ index, children }: { index: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    const delay = Math.min(index, stagger.max) * stagger.step;
    p.set(
      withDelay(
        delay,
        withTiming(1, { duration: reduced ? duration.fast : duration.stage, easing: easing.out }),
      ),
    );
  }, [index, reduced, p]);
  const style = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ translateY: reduced ? 0 : (1 - p.get()) * stageOffset }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** 표지·포스터·책등 도형. 제목 자리는 짧은 막대로만, 왼쪽 빛 · 오른쪽 그늘로 두께감 */
function Shape({ item }: { item: Item }) {
  const { kind, w, h, color, mark } = item;
  return (
    <View
      style={[
        styles.shape,
        { width: w, height: h, backgroundColor: color },
        kind === 'spine' ? spineShade : faceShade,
      ]}>
      {kind === 'spine' ? (
        <>
          <View style={[styles.spineBand, { backgroundColor: mark }]} />
          <View style={[styles.spineTitle, { backgroundColor: mark }]} />
        </>
      ) : (
        <View style={kind === 'poster' ? styles.posterTitle : styles.coverTitle}>
          <View style={[styles.line, styles.lineLong, { backgroundColor: mark }]} />
          <View style={[styles.line, styles.lineShort, { backgroundColor: mark }]} />
        </View>
      )}
    </View>
  );
}

// 웹 전용 CSS — 표지 면에는 왼쪽 빛, 책등에는 둥근 등의 그늘. 그라데이션은 아주 옅게만
const faceShade = {
  backgroundImage:
    'linear-gradient(90deg, rgba(0,0,0,0.18) 0%, rgba(255,255,255,0.08) 6%, rgba(255,255,255,0) 40%, rgba(0,0,0,0.12) 100%)',
} as ViewStyle;
const spineShade = {
  backgroundImage:
    'linear-gradient(90deg, rgba(0,0,0,0.22) 0%, rgba(255,255,255,0.10) 35%, rgba(0,0,0,0.18) 100%)',
} as ViewStyle;
// 줄 양 끝을 배경으로 녹여 흐름이 화면 밖에서 오고 가는 것처럼
const edgeFade = {
  maskImage: 'linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%)',
  WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 14%, #000 86%, transparent 100%)',
} as ViewStyle;

const styles = StyleSheet.create({
  band: { height: 300, overflow: 'hidden', justifyContent: 'center' },
  bandCompact: { height: 200 },
  // 원근 — 줄이 오른쪽 안쪽으로 물러나며(가까운 왼쪽으로 흘러옴), 살짝 내려다보는 각도
  stage: {
    marginLeft: -spacing.xxxl,
    transform: [{ perspective: 1200 }, { rotateY: '26deg' }, { rotateX: '4deg' }],
  },
  stageCompact: { transform: [{ perspective: 900 }, { rotateY: '26deg' }, { scale: 0.72 }] },
  strip: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP },
  shelf: { height: 1, marginTop: spacing.xs, backgroundColor: 'rgba(255,255,255,0.18)' },
  shape: { borderRadius: radius.cover, overflow: 'hidden' },
  spineBand: { position: 'absolute', left: 0, right: 0, top: spacing.lg, height: 2, opacity: 0.4 },
  spineTitle: {
    position: 'absolute',
    left: '50%',
    top: spacing.xxl,
    width: 3,
    height: 56,
    marginLeft: -1,
    borderRadius: 2,
    opacity: 0.55,
  },
  posterTitle: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.lg },
  coverTitle: { position: 'absolute', left: spacing.md, right: spacing.md, top: spacing.lg },
  line: { height: 3, borderRadius: 2, opacity: 0.7, marginTop: spacing.xs },
  lineLong: { width: '72%' },
  lineShort: { width: '40%', opacity: 0.45 },
});
