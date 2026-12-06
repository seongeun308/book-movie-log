import type { ViewStyle } from 'react-native';

import type { DayKind } from '@/domain/calendar';
import type { Palette } from '@/theme/tokens';

/**
 * 날짜 원·점 색 (SCREENS §1 · 07-2): 영화 / 책 / 둘 다 = 양끝 원색·가운데만 섞인 135° 그라데이션.
 * 없으면 null — 부르는 쪽이 빈 모양을 정함.
 */
export function kindFill(kind: DayKind, colors: Palette): ViewStyle | null {
  if (kind === 'movie') return { backgroundColor: colors.movie };
  if (kind === 'book') return { backgroundColor: colors.book };
  if (kind === 'both')
    return {
      backgroundImage: `linear-gradient(135deg, ${colors.movie} 0%, ${colors.movie} 30%, ${colors.book} 70%, ${colors.book} 100%)`,
    };
  return null;
}
