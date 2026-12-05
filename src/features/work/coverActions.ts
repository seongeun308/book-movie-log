import * as ImagePicker from 'expo-image-picker';
import { ActionSheetIOS, Alert, Platform } from 'react-native';

export type PickedPhoto = { uri: string; width: number; height: number };

const SHEET_DISMISS_MS = 400;

type Option = { label: string; destructive?: boolean; onPress: () => void };

/** iOS 는 액션 시트, 그 밖은 알림 버튼 */
export function showActions(title: string, options: Option[]) {
  if (Platform.OS === 'ios') {
    const labels = [...options.map((o) => o.label), '취소'];
    const destructive = options.findIndex((o) => o.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: labels,
        cancelButtonIndex: labels.length - 1,
        destructiveButtonIndex: destructive >= 0 ? destructive : undefined,
      },
      // 시트가 닫히는 중에 다른 화면(사진 선택기)을 띄우면 iOS 가 무시함 → 닫힌 뒤 실행
      (i) => {
        const option = options[i];
        if (option) setTimeout(option.onPress, SHEET_DISMISS_MS);
      },
    );
    return;
  }
  Alert.alert(title, undefined, [
    ...options.map((o) => ({
      text: o.label,
      style: o.destructive ? ('destructive' as const) : ('default' as const),
      onPress: o.onPress,
    })),
    { text: '취소', style: 'cancel' },
  ]);
}

/** 책 표지 사진 — 카메라 또는 앨범. 취소하면 null */
export async function pickCoverPhoto(source: 'camera' | 'library'): Promise<PickedPhoto | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('카메라를 쓸 수 없어요', '설정에서 카메라 접근을 허용해 주세요.');
      return null;
    }
  }
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;
  const { uri, width, height } = result.assets[0];
  return { uri, width, height };
}
