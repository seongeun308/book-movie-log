import { Slot } from 'expo-router';
import { StyleSheet } from 'react-native';

import { PageContainer } from './PageContainer';

/**
 * 웹 — 메뉴 5개(홈·기록·서재·통계·MY)는 루트의 WebTopBar 가 맡고(모든 웹 페이지 공통),
 * 여기서는 고른 화면을 본문 틀(최대 1120px 가운데)에 넣기만 함. 각 화면은 자기 좌우 여백을 가짐.
 */
export function AppTabs() {
  return (
    <PageContainer flush style={styles.fill}>
      <Slot />
    </PageContainer>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
