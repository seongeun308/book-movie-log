import { MyScreen } from '@/features/my/MyScreen';
import { MyWeb } from '@/features/my/MyWeb';
import { isWeb } from '@/lib/responsive';

// 웹은 폭과 상관없이 W7 배치 (좁으면 2단이 1단으로), iOS 는 17
export default isWeb ? MyWeb : MyScreen;
