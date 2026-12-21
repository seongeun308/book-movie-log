import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Toggle as Switch } from '@/components/Toggle';
import { Button } from '@/components/Button';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  BACKGROUND_STYLE_LABEL,
  BACKGROUND_STYLES,
  EXPORT_KIND_LABEL,
  EXPORT_KINDS,
  EXPORT_RATIO_LABEL,
  EXPORT_RATIOS,
} from '@/domain/exportCard';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

import type { ExportModel } from './useExportModel';

const ITEM_NOUN = { quote: '문장', record: '회차', review: '리뷰' } as const;

/**
 * 14 · W19 오른쪽 옵션 — 내보낼 것 · 항목 넘기기 · 비율 · 배경(스타일 · 색) · 표시 항목 · 앱 이름.
 * iOS 화면과 웹 모달이 같이 씀.
 */
export function ExportOptions({ model: m }: { model: ExportModel }) {
  const { colors } = useTheme();
  const kinds = EXPORT_KINDS.filter((k) => m.available[k]);

  return (
    <View style={styles.root}>
      {kinds.length > 1 ? (
        <Field label="내보낼 것">
          <Segmented
            options={kinds.map((k) => ({ value: k, label: EXPORT_KIND_LABEL[k] }))}
            value={m.kind ?? kinds[0]!}
            onChange={m.setKind}
          />
        </Field>
      ) : null}

      {m.kind && m.position.count > 1 ? (
        <View style={styles.stepper}>
          <StepButton icon="chevron.left" label="이전" onPress={() => m.position.step(-1)} />
          <Text variant="caption" color="textSecondary" style={styles.stepText}>
            {ITEM_NOUN[m.kind]} {m.position.at + 1} / {m.position.count}
          </Text>
          <StepButton icon="chevron.right" label="다음" onPress={() => m.position.step(1)} />
        </View>
      ) : null}

      <Field label="비율">
        <Segmented
          options={EXPORT_RATIOS.map((r) => ({ value: r, label: EXPORT_RATIO_LABEL[r] }))}
          value={m.ratio}
          onChange={m.setRatio}
        />
      </Field>

      <Field label="배경" hint="작품 표지·포스터에서 뽑은 색이에요">
        <Segmented
          options={BACKGROUND_STYLES.map((s) => ({ value: s, label: BACKGROUND_STYLE_LABEL[s] }))}
          value={m.bgStyle}
          onChange={m.setBgStyle}
        />
        <View style={styles.swatches}>
          {m.colors.map((c, i) => {
            const selected = i === m.colorIndex;
            return (
              <Pressable
                key={c}
                accessibilityRole="radio"
                accessibilityLabel={`배경색 ${i + 1}`}
                accessibilityState={{ selected }}
                onPress={() => m.setColorIndex(i)}
                style={[
                  styles.swatchRing,
                  { borderColor: selected ? colors.text : 'transparent' },
                ]}>
                <View style={[styles.swatch, { backgroundColor: c, borderColor: colors.border }]} />
              </Pressable>
            );
          })}
        </View>
      </Field>

      <View style={[styles.toggles, { borderColor: colors.border }]}>
        {m.kind === 'quote' ? (
          <Toggle label="작품 · 쪽 표시" value={m.showSource} onChange={m.setShowSource} />
        ) : null}
        {m.kind === 'record' || m.kind === 'review' ? (
          <Toggle label="평점 표시" value={m.showRating} onChange={m.setShowRating} />
        ) : null}
        {m.kind === 'record' ? (
          <Toggle label="한 줄 기록 표시" value={m.showOneLiner} onChange={m.setShowOneLiner} />
        ) : null}
        {m.spoilerToggle ? (
          <Toggle
            label="스포일러 내용 보이기"
            description="기본으로 가려 둬요"
            value={m.revealSpoiler}
            onChange={m.setRevealSpoiler}
          />
        ) : null}
        <Toggle label="앱 이름 표시" value={m.watermark} onChange={m.setWatermark} />
      </View>
    </View>
  );
}

/** 저작권 안내 — 내보내기를 처음 열 때 한 번 (PLANNING §12 #11, 날짜·확정 약속 없는 표현) */
export function CopyrightNotice({ onDismiss }: { onDismiss: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.notice, { backgroundColor: colors.surface }]}>
      <Text variant="caption">
        저작권 때문에 지금은 실제 포스터·표지 대신 그 색으로 만든 배경을 써요. 실제 이미지로
        내보내기는 준비하고 있어요.
      </Text>
      <Button label="알겠어요" variant="ghost" onPress={onDismiss} style={styles.noticeButton} />
    </View>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text variant="caption" color="textSecondary">
        {label}
        {hint ? ` · ${hint}` : ''}
      </Text>
      {children}
    </View>
  );
}

function Toggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggle}>
      <View style={styles.toggleText}>
        <Text>{label}</Text>
        {description ? (
          <Text variant="caption" color="textSecondary">
            {description}
          </Text>
        ) : null}
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} />
    </View>
  );
}

function StepButton({
  icon,
  label,
  onPress,
}: {
  icon: 'chevron.left' | 'chevron.right';
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 },
      ]}>
      <SymbolView name={icon} size={16} tintColor={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  field: { gap: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepText: { flex: 1, textAlign: 'center' },
  step: {
    width: hitSize,
    height: 36,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  swatchRing: {
    width: hitSize,
    height: hitSize,
    borderRadius: hitSize / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  toggles: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: hitSize,
  },
  toggleText: { flex: 1, gap: 2 },
  notice: { borderRadius: radius.card, padding: spacing.md, gap: spacing.xs },
  noticeButton: { alignSelf: 'flex-end', minHeight: 36 },
});
