import { RecordsScreen } from '@/features/records/RecordsScreen';
import { RecordsWeb } from '@/features/records/RecordsWeb';
import { isWeb } from '@/lib/responsive';

// 웹은 폭과 상관없이 W2 · W17 배치 (좁으면 달력 칸이 줄고 표만 가로 스크롤), iOS 는 07 · 08
export default isWeb ? RecordsWeb : RecordsScreen;
