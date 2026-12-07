import { withModalFrame } from '@/components/ModalFrame';
import { DecorScreen } from '@/features/decor/DecorScreen';
import { DecorModal } from '@/features/decor/DecorWeb';
import { isWeb } from '@/lib/responsive';

// 21 서재 꾸미기 — 웹은 가운데 모달, iOS 는 취소/적용 헤더가 있는 모달 화면
export default isWeb
  ? withModalFrame(DecorModal, { width: 720, label: '서재 꾸미기' })
  : DecorScreen;
