import { Asset, requestPermissionsAsync } from 'expo-media-library';
import type { RefObject } from 'react';
import { PixelRatio, Share, type HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** 찍은 이미지 — 네이티브는 캐시 폴더 파일, 웹은 Blob (captureImage.web) */
export type CapturedImage = { uri?: string; blob?: Blob };

/**
 * 내보내기 이미지 (14) — 그린 카드 뷰를 PNG 로 찍어 캐시 폴더에 둠 (iOS · Android).
 * size 는 원하는 픽셀 크기. 뷰는 그 크기(포인트 = 픽셀 / 화면 배율)로 그려 두어야 선명함.
 */
export async function captureCard(
  ref: RefObject<HostInstance | null>,
  size: { width: number; height: number },
): Promise<CapturedImage> {
  if (!ref.current) throw new Error('capture target missing');
  const scale = PixelRatio.get();
  const uri = await captureRef(ref, {
    format: 'png',
    result: 'tmpfile',
    width: size.width / scale,
    height: size.height / scale,
  });
  return { uri };
}

/** 사진 앱에 저장 — 추가 전용 권한만 물음. 거절하면 false */
export async function saveImage(image: CapturedImage, _fileName: string): Promise<boolean> {
  if (!image.uri) return false;
  const permission = await requestPermissionsAsync(true);
  if (!permission.granted) return false;
  await Asset.create(image.uri);
  return true;
}

/** 공유 시트 (인스타그램 스토리 · 메시지 · 이미지 저장 등). 닫으면 false */
export async function shareImage(image: CapturedImage): Promise<boolean> {
  if (!image.uri) return false;
  const result = await Share.share({ url: image.uri });
  return result.action === Share.sharedAction;
}

/** 클립보드 복사 — 네이티브는 공유 시트의 "복사하기"로 (따로 지원하지 않음) */
export async function copyImage(_image: Promise<CapturedImage>): Promise<boolean> {
  return false;
}
