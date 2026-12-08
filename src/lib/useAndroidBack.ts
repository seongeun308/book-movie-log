import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * Android 하드웨어 뒤로 가기를 화면이 가로챔 — iOS 의 gestureEnabled: false 짝.
 * 쓰던 내용이 있는 편집 화면에서 뒤로 가기를 누르면 바로 닫지 않고 onBack(취소 확인)을 부름.
 * enabled 가 false 면 기본 동작(화면 닫기). 화면이 앞에 있을 때만 듣는다. iOS·웹은 아무것도 안 함.
 */
export function useAndroidBack(enabled: boolean, onBack: () => void) {
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android' || !enabled) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => sub.remove();
    }, [enabled, onBack]),
  );
}
