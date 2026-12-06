import { Slot, usePathname } from 'expo-router';
import { StyleSheet } from 'react-native';

import { PageContainer } from './PageContainer';

/** 화면이 스스로 PageContainer 로 본문 폭을 정하는 탭 — 스크롤 막대가 창 가장자리에 오게 폭 전체를 줌 */
const FULL_WIDTH_PATHS = ['/', '/records', '/library', '/stats', '/my'];

/**
 * 웹 — 메뉴 5개(홈·기록·서재·통계·MY)는 루트의 WebTopBar 가 맡고(모든 웹 페이지 공통),
 * 여기서는 고른 화면을 본문 틀(최대 1120px 가운데)에 넣기만 함. 각 화면은 자기 좌우 여백을 가짐.
 */
export function AppTabs() {
  const pathname = usePathname();
  // 같은 틀을 유지해야 탭을 오갈 때 Slot 이 다시 마운트되지 않음 → 최대 폭만 바꿈
  const full = FULL_WIDTH_PATHS.includes(pathname);
  return (
    <PageContainer flush style={[styles.fill, full && styles.full]}>
      <Slot />
    </PageContainer>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, full: { maxWidth: '100%' } });
