import { LibraryScreen } from '@/features/library/LibraryScreen';
import { LibraryWeb } from '@/features/library/LibraryWeb';
import { isWeb } from '@/lib/responsive';

// 웹은 폭과 상관없이 W4 · W5 단순 그리드 (열 수가 폭에 맞춰 줄어듦), iOS 는 10 · 11
export default isWeb ? LibraryWeb : LibraryScreen;
