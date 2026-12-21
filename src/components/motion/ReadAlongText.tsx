import { useEffect } from 'react';
import { Text as RNText, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { duration, easing, readAlong } from '@/theme/motion';

import { useSeenOnce } from './useSeenOnce';

type Props = {
  text: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  /** false 면 차오르지 않고 바로 다 보임 (두 번째 문장부터) */
  play: boolean;
};

/**
 * 문장이 단어 단위로 읽히듯 차오름 (Read along). 아직 안 읽힌 단어는 옅게 보여서
 * 문장 모양과 줄바꿈은 처음부터 그대로고, 앞에서부터 차례로 진해짐. 긴 문장도 readAlong.span 안에 끝남.
 * 동작 줄이기면 단어마다가 아니라 문장 전체가 한 번에 페이드.
 * 단어 하나하나가 안쪽 Text 라 웹에서는 span — 줄바꿈 · keep-all · numberOfLines 가 그대로 먹음.
 * 화면에 처음 들어올 때 시작 (스크롤 아래에 있으면 내려왔을 때).
 */
export function ReadAlongText({ text, style, numberOfLines, play }: Props) {
  const reduced = useReducedMotion();
  const { ref, seen } = useSeenOnce();
  // 공백도 조각으로 남겨 원문 그대로 이어 붙임
  const parts = text.split(/(\s+)/);
  const words = parts.filter((p) => p.trim()).length;
  const step = Math.min(readAlong.step, readAlong.span / Math.max(1, words));
  let w = 0;

  return (
    <RNText ref={ref} numberOfLines={numberOfLines} style={style}>
      {parts.map((p, i) =>
        p.trim() ? (
          <Word key={i} word={p} delay={reduced ? 0 : step * w++} play={play} start={seen} />
        ) : (
          p
        ),
      )}
    </RNText>
  );
}

function Word({
  word,
  delay,
  play,
  start,
}: {
  word: string;
  delay: number;
  /** 차오르게 할 문장인지 */
  play: boolean;
  /** 화면에 들어와 시작할 때 */
  start: boolean;
}) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(play ? (reduced ? 0 : readAlong.from) : 1);

  useEffect(() => {
    if (!play || !start) return;
    opacity.set(
      withDelay(
        delay,
        withTiming(1, { duration: reduced ? duration.base : duration.slow, easing: easing.out }),
      ),
    );
  }, [play, start, delay, reduced, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.Text style={style}>{word}</Animated.Text>;
}
