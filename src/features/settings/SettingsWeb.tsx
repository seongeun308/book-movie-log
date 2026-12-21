import Constants from 'expo-constants';
import { Link, router, Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';

import { Toggle } from '@/components/Toggle';
import { PageContainer } from '@/components/PageContainer';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import type { DefaultDate } from '@/domain/settings';
import type { WebPressState } from '@/lib/responsive';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { FORMAT_DESC, useBackupExport } from '@/features/backup/useBackupExport';

import { TmdbMark, TMDB_NOTICE } from './AboutScreen';
import { accountLabel } from './accountLabel';
import { useSettingsModel } from './useSettingsModel';

const MAX_WIDTH = 960;
/** 이 폭부터 왼쪽 목차 */
const WITH_TOC = 800;

const SECTIONS = [
  { id: 'settings-record', label: '기록' },
  { id: 'settings-display', label: '화면' },
  { id: 'settings-notify', label: '알림' },
  { id: 'settings-data', label: '데이터' },
  { id: 'settings-account', label: '계정' },
  { id: 'settings-info', label: '정보' },
] as const;

/** 목차 → 그 묶음으로 스크롤 (RN Web 은 nativeID 를 DOM id 로 씀) */
function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * W8 설정 (웹) — 별도 페이지, 본문 960px. "‹ MY" + 제목 → 왼쪽 따라오는 목차 + 오른쪽 묶음별 카드.
 * 항목: 기간 막대 · 기본 날짜 · 테마 · 알림(앱에서 설정 안내 · 올해의 리캡) · 데이터(백업 JSON · CSV) ·
 * 로그인 계정 · 로그아웃 · 계정 삭제 · 정보/TMDB, 맨 아래 버전 · 약관 링크. 계정 삭제는 확인 단계 화면으로.
 * 앱 시작 화면은 웹에서 쓰지 않음(주소가 곧 화면) — 앱에서만. 웹 브라우저 알림은 아직 없음.
 */
export function SettingsWeb() {
  const { colors, preference, setPreference } = useTheme();
  const { width } = useWindowDimensions();
  const { settings, session, change, confirmSignOut } = useSettingsModel();
  const backup = useBackupExport();
  const [active, setActive] = useState<string>(SECTIONS[0].id);
  const toc = width >= WITH_TOC;
  const version = Constants.expoConfig?.version ?? '-';

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ headerShown: false, title: '설정' }} />
      <PageContainer maxWidth={MAX_WIDTH} style={styles.page}>
        <View style={styles.head}>
          <Pressable
            accessibilityRole="link"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/my'))}
            style={({ hovered }: WebPressState) => [styles.back, { opacity: hovered ? 0.7 : 1 }]}>
            <SymbolView name="chevron.left" tintColor={colors.textSecondary} size={16} />
            <Text color="textSecondary">MY</Text>
          </Pressable>
          <Text variant="title" accessibilityRole="header" style={styles.title}>
            설정
          </Text>
        </View>

        <View style={styles.body}>
          {toc ? (
            <View role="navigation" aria-label="설정 목차" style={[styles.toc, styles.sticky]}>
              {SECTIONS.map((s) => {
                const on = active === s.id;
                return (
                  <Pressable
                    key={s.id}
                    accessibilityRole="link"
                    onPress={() => {
                      setActive(s.id);
                      scrollToSection(s.id);
                    }}
                    style={({ hovered }: WebPressState) => [
                      styles.tocItem,
                      { backgroundColor: on || hovered ? colors.surface : 'transparent' },
                    ]}>
                    <Text variant="bodyMedium" color={on ? 'text' : 'textSecondary'}>
                      {s.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          <View style={styles.cards}>
            <Group id="settings-record" title="기록">
              <Item
                label="캘린더 '읽는 중' 기간 막대"
                description="읽는 중·보는 중인 기간을 월간·주간 캘린더에 막대로 이어서 보여 줘요.">
                <Toggle
                  accessibilityLabel="캘린더 읽는 중 기간 막대"
                  value={settings.progressBar}
                  onValueChange={(v) => change({ progressBar: v })}
                />
              </Item>
              <Item
                label="상태를 바꿀 때 기본 날짜"
                description="이미 날짜가 있는 상태는 그 날짜를 그대로 보여 줘요.">
                <View style={styles.choice}>
                  <Segmented<DefaultDate>
                    options={[
                      { value: 'today', label: '오늘' },
                      { value: 'none', label: '날짜 없음' },
                    ]}
                    value={settings.defaultDate}
                    onChange={(v) => change({ defaultDate: v })}
                  />
                </View>
              </Item>
            </Group>

            <Group id="settings-display" title="화면">
              <Item label="테마" description="이 브라우저에만 적용돼요.">
                <View style={styles.choiceWide}>
                  <Segmented<ThemePreference>
                    options={[
                      { value: 'system', label: '시스템' },
                      { value: 'light', label: '라이트' },
                      { value: 'dark', label: '다크' },
                    ]}
                    value={preference}
                    onChange={setPreference}
                  />
                </View>
              </Item>
              <Item
                label="내보내기 워터마크"
                description="이미지로 내보낼 때 아래쪽에 앱 이름을 작게 넣어요. 내보낼 때마다 바꿀 수도 있어요.">
                <Toggle
                  accessibilityLabel="내보내기 워터마크"
                  value={settings.exportWatermark}
                  onValueChange={(v) => change({ exportWatermark: v })}
                />
              </Item>
            </Group>

            <Group id="settings-notify" title="알림">
              <Item
                label="읽는 중인 책 리마인드 · 연말 리캡"
                description="알림은 기기에서 보내요. iOS · Android 앱의 설정에서 켜 주세요."
              />
              <Item
                label="올해의 기록 리캡"
                description="올해 본 영화 · 읽은 책을 한 장씩 넘겨 보고 이미지로 저장해요.">
                <ActionButton label="보기" onPress={() => router.push('/recap')} />
              </Item>
            </Group>

            <Group id="settings-data" title="데이터">
              <Item label="백업 · 내보내기 (JSON)" description={FORMAT_DESC.json}>
                <ActionButton
                  label={
                    backup.pending && backup.pendingFormat === 'json' ? '만드는 중…' : '내려받기'
                  }
                  disabled={backup.pending}
                  onPress={() => backup.run('json')}
                />
              </Item>
              <Item label="기록 표 내보내기 (CSV)" description={FORMAT_DESC.csv}>
                <ActionButton
                  label={
                    backup.pending && backup.pendingFormat === 'csv' ? '만드는 중…' : '내려받기'
                  }
                  disabled={backup.pending}
                  onPress={() => backup.run('csv')}
                />
              </Item>
            </Group>

            <Group id="settings-account" title="계정">
              <Item label="로그인 계정" description={accountLabel(session)} />
              <Item label="로그아웃" description="이 브라우저에서 로그아웃해요.">
                <ActionButton label="로그아웃" onPress={confirmSignOut} />
              </Item>
              <Item
                label="계정 삭제"
                description="계정과 모든 기록이 지워지고 되돌릴 수 없어요. 다음 화면에서 한 번 더 확인해요.">
                <ActionButton
                  label="계정 삭제"
                  danger
                  onPress={() => router.push('/settings/delete-account')}
                />
              </Item>
            </Group>

            <Group id="settings-info" title="정보">
              <View style={styles.info}>
                <TmdbMark />
                <Text>{TMDB_NOTICE}</Text>
                <Text variant="caption" color="textSecondary">
                  영화 정보와 포스터는 TMDB, 책 정보는 카카오 · 국립중앙도서관에서 가져와요.
                </Text>
              </View>
              <Item
                label="정보 · 데이터 출처"
                description="TMDB · 카카오 · 국립중앙도서관 · KOBIS · 위키백과">
                <ActionButton label="자세히" onPress={() => router.push('/settings/about')} />
              </Item>
            </Group>

            <View style={styles.footer}>
              <Text variant="caption" color="textSecondary">
                버전 {version}
              </Text>
              <Text variant="caption" color="textSecondary">
                ·
              </Text>
              <Text variant="caption" color="textSecondary">
                <Link href="/terms" style={styles.underline}>
                  이용약관
                </Link>
              </Text>
              <Text variant="caption" color="textSecondary">
                ·
              </Text>
              <Text variant="caption" color="textSecondary">
                <Link href="/privacy" style={styles.underline}>
                  개인정보 처리방침
                </Link>
              </Text>
            </View>
          </View>
        </View>
      </PageContainer>
    </ScrollView>
  );
}

function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View nativeID={id} style={styles.group}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {children}
      </View>
    </View>
  );
}

/** 항목 한 줄 — 왼쪽 이름 · 설명 한 줄, 오른쪽 스위치/선택/버튼 */
function Item({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.item, { borderTopColor: colors.border }]}>
      <View style={styles.texts}>
        <Text variant="bodyMedium">{label}</Text>
        {description ? (
          <Text variant="caption" color="textSecondary">
            {description}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function ActionButton({
  label,
  danger,
  disabled,
  onPress,
}: {
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ hovered }: WebPressState) => [
        styles.action,
        danger
          ? {
              borderColor: colors.danger,
              backgroundColor: hovered ? colors.surface : 'transparent',
            }
          : {
              borderColor: 'transparent',
              backgroundColor: hovered ? colors.border : colors.surface,
            },
      ]}>
      <Text variant="bodyMedium" color={danger ? 'danger' : 'text'}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: spacing.xl, paddingBottom: 80 },
  page: { gap: spacing.xl },
  head: { gap: spacing.sm },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
    minHeight: 32,
  },
  title: { fontSize: 28, lineHeight: 38 },
  body: { flexDirection: 'row', gap: spacing.xxl, alignItems: 'flex-start' },
  toc: { width: 160, gap: spacing.xxs },
  // 웹 CSS sticky — 스크롤 영역 안에서 위에 붙어 따라옴 (ReviewEditorWeb 과 같은 방법)
  sticky: { position: 'sticky' as 'relative', top: spacing.xl } as ViewStyle,
  tocItem: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
  },
  cards: { flex: 1, gap: spacing.xxl },
  group: { gap: spacing.md, scrollMarginTop: spacing.xl } as ViewStyle,
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.xl,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.lg,
    paddingVertical: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: -StyleSheet.hairlineWidth,
  },
  texts: { flex: 1, minWidth: 240, gap: spacing.xxs },
  choice: { width: 200 },
  choiceWide: { width: 260 },
  action: {
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { gap: spacing.sm, paddingVertical: spacing.lg },
  footer: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
});
