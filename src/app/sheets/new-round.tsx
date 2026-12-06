import { withModalFrame } from '@/components/ModalFrame';
import { NewRoundModal } from '@/features/record/NewRoundModal';
import { NewRoundSheet } from '@/features/record/NewRoundSheet';
import { isWeb } from '@/lib/responsive';

// 웹은 W12 가운데 모달, iOS 는 05-1 시트
export default isWeb ? withModalFrame(NewRoundModal, { label: '새 회차' }) : NewRoundSheet;
