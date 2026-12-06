import { HomeScreen } from '@/features/home/HomeScreen';
import { HomeWeb } from '@/features/home/HomeWeb';
import { isWeb } from '@/lib/responsive';

// 웹은 폭과 상관없이 W1 배치 (좁으면 그리드 열·2단이 줄어듦), iOS 는 02
export default isWeb ? HomeWeb : HomeScreen;
