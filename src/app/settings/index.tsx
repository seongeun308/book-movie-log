import { SettingsScreen } from '@/features/settings/SettingsScreen';
import { SettingsWeb } from '@/features/settings/SettingsWeb';
import { isWeb } from '@/lib/responsive';

// 웹은 W8 별도 페이지(본문 960px, 목차 + 묶음 카드), iOS 는 18
export default isWeb ? SettingsWeb : SettingsScreen;
