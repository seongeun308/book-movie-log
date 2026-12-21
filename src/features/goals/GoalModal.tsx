import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { closeModal } from '@/components/ModalFrame';
import { ModalLayout } from '@/features/record/ModalLayout';
import { today } from '@/lib/date';

import { GoalFields } from './GoalFields';
import { fixYearLabel, GoalMismatch } from './GoalMismatch';
import { useGoalForm } from './useGoalForm';

/** W7 · W1 · 23 → 올해 · 이번 달 목표 정하기 (웹 가운데 모달) */
export function GoalModal() {
  const date = today();
  const year = Number(date.slice(0, 4));
  const form = useGoalForm(year, Number(date.slice(5, 7)));
  if (!form.loaded) return null;
  if (form.mismatches) {
    return (
      <ModalLayout
        caption="목표"
        title="올해 목표와 어긋나요"
        footer={
          <>
            <View style={styles.flex} />
            <Button
              label={`${form.month}월 목표 다시 정하기`}
              variant="ghost"
              onPress={form.redoMonth}
            />
            <Button
              label={fixYearLabel(form.mismatches)}
              onPress={form.fixYear}
              disabled={!form.canFixYear}
            />
          </>
        }>
        <GoalMismatch items={form.mismatches} month={form.month} canFixYear={form.canFixYear} />
      </ModalLayout>
    );
  }
  return (
    <ModalLayout
      caption="목표"
      title={`${year}년 · ${form.month}월에 읽고 볼 만큼`}
      footer={
        <>
          <View style={styles.flex} />
          <Button label="취소" variant="ghost" onPress={closeModal} />
          <Button label="저장" onPress={form.save} disabled={!form.valid} />
        </>
      }>
      <GoalFields form={form} year={year} />
    </ModalLayout>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
