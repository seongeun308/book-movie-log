import { withModalFrame } from '@/components/ModalFrame';
import { ExportScreen } from '@/features/export/ExportScreen';
import { EXPORT_MODAL_WIDTH, ExportModal } from '@/features/export/ExportWeb';
import { isWeb } from '@/lib/responsive';

// 14 내보내기 — 웹 W19 는 880px 가운데 모달, iOS 는 모달 화면
export default isWeb
  ? withModalFrame(ExportModal, { width: EXPORT_MODAL_WIDTH, label: '이미지로 내보내기' })
  : ExportScreen;
