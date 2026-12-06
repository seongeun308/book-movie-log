import { withModalFrame } from '@/components/ModalFrame';
import { QuoteEditorScreen } from '@/features/quote/QuoteEditorScreen';
import { QuoteEditorModal } from '@/features/quote/QuoteEditorWeb';
import { isWeb } from '@/lib/responsive';

// 웹은 가운데 모달(직접 입력), iOS 는 13 모달 화면
export default isWeb
  ? withModalFrame(QuoteEditorModal, { width: 820, label: '문장 남기기' })
  : QuoteEditorScreen;
