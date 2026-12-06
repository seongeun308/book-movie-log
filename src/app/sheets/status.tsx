import { withModalFrame } from '@/components/ModalFrame';
import { StatusModal } from '@/features/record/StatusModal';
import { StatusSheet } from '@/features/record/StatusSheet';
import { isWeb } from '@/lib/responsive';

// 웹은 W11 가운데 모달, iOS 는 05 시트
export default isWeb ? withModalFrame(StatusModal, { label: '상태 · 날짜 변경' }) : StatusSheet;
