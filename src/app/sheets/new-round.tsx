import { withModalFrame } from '@/components/ModalFrame';
import { NewRoundSheet } from '@/features/record/NewRoundSheet';

export default withModalFrame(NewRoundSheet, { label: '새 회차' });
