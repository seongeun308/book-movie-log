import { StatsScreen } from '@/features/stats/StatsScreen';
import { StatsWeb } from '@/features/stats/StatsWeb';
import { isWeb } from '@/lib/responsive';

// 웹은 폭과 상관없이 W6 배치 (카드 열 수가 폭에 맞춰 줄어듦), iOS 는 09
export default isWeb ? StatsWeb : StatsScreen;
