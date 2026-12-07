import { withModalFrame } from '@/components/ModalFrame';
import { ProgressModal, ProgressSheet } from '@/features/progress/ProgressSheet';
import { isWeb } from '@/lib/responsive';

// 책 진행률 — 현재 페이지 입력. 웹은 가운데 모달, iOS 는 시트
export default isWeb
  ? withModalFrame(ProgressModal, { width: 440, label: '지금 읽고 있는 쪽' })
  : ProgressSheet;
