import { QuoteScanScreen } from '@/features/quote/QuoteScanScreen';
import { QuoteScanWeb } from '@/features/quote/QuoteScanWeb';
import { isWeb } from '@/lib/responsive';

// 13 문장 발췌(iOS, 기기 안 글자 인식) · W18 문장 남기기 사진(웹, 브라우저 안 PaddleOCR)
export default isWeb ? QuoteScanWeb : QuoteScanScreen;
