import { StyleSheet } from 'react-native';

import { Button } from '@/components/Button';
import { closeModal } from '@/components/ModalFrame';
import { SheetBody } from '@/features/record/StatusSheet';
import { today } from '@/lib/date';
import { spacing } from '@/theme/tokens';

import { GoalFields } from './GoalFields';
import { fixYearLabel, GoalMismatch } from './GoalMismatch';
import { useGoalForm } from './useGoalForm';

/** 17 MY · 23 시작 가이드 → 올해 · 이번 달 목표 정하기 (iOS 시트) */
export function GoalSheet() {
  const date = today();
  const year = Number(date.slice(0, 4));
  const form = useGoalForm(year, Number(date.slice(5, 7)));
  if (!form.loaded) return null;
  if (form.mismatches) {
    return (
      <SheetBody caption="목표" title="올해 목표와 어긋나요">
        <GoalMismatch items={form.mismatches} month={form.month} canFixYear={form.canFixYear} />
        <Button
          label={fixYearLabel(form.mismatches)}
          onPress={form.fixYear}
          disabled={!form.canFixYear}
          fullWidth
        />
        <Button
          label={`${form.month}월 목표 다시 정하기`}
          variant="ghost"
          onPress={form.redoMonth}
          fullWidth
          style={styles.cancel}
        />
      </SheetBody>
    );
  }
  return (
    <SheetBody caption="목표" title={`${year}년 · ${form.month}월에 읽고 볼 만큼`}>
      <GoalFields form={form} year={year} />
      <Button label="저장" onPress={form.save} disabled={!form.valid} fullWidth />
      <Button label="취소" variant="ghost" onPress={closeModal} fullWidth style={styles.cancel} />
    </SheetBody>
  );
}

const styles = StyleSheet.create({ cancel: { marginTop: -spacing.md } });
