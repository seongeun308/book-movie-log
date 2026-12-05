import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

export { showActions } from '@/lib/actionSheet';

export type PickedPhoto = { uri: string; width: number; height: number };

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
