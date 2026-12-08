import { useHeaderHeight } from 'expo-router/react-navigation';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';

/**
 * Android 키보드 가림 막기 — Expo 앱은 edge-to-edge 라 창이 키보드만큼 줄지 않음
 * (adjustResize 가 먹지 않음). ScrollView 의 automaticallyAdjustKeyboardInsets 는 iOS 전용이라
 * Android 에서만 padding 으로 감쌈. iOS·웹은 그대로 children.
 * 헤더 아래 놓이는 화면이면 헤더 높이만큼 오프셋.
 */
export function KeyboardAvoidAndroid({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'android') return children;
  return <Avoider>{children}</Avoider>;
}

function Avoider({ children }: { children: ReactNode }) {
  const headerHeight = useHeaderHeight();
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      style={styles.flex}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
