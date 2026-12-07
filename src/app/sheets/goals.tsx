import { withModalFrame } from '@/components/ModalFrame';
import { GoalModal } from '@/features/goals/GoalModal';
import { GoalSheet } from '@/features/goals/GoalSheet';
import { isWeb } from '@/lib/responsive';

// 올해 목표 — 웹은 가운데 모달, iOS 는 시트
export default isWeb ? withModalFrame(GoalModal, { width: 480, label: '올해 목표' }) : GoalSheet;
