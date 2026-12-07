import { getFontEmbedCSS, toBlob } from 'html-to-image';
import type { RefObject } from 'react';
import type { HostInstance } from 'react-native';

import type { CapturedImage } from './captureImage';

/**
 * 웹 W19 — 카드 DOM 을 html-to-image 로 PNG Blob 으로 (SVG foreignObject 라 키워도 글자가 선명함).
 * 글꼴(Noto Serif KR 등)은 처음 한 번 CSS 로 묶어 두고 다시 씀 — 매번 묶으면 느림.
 */
let fontCss: Promise<string> | null = null;

export async function captureCard(
  ref: RefObject<HostInstance | null>,
  size: { width: number; height: number },
): Promise<CapturedImage> {
  const node = ref.current as unknown as HTMLElement | null;
  if (!node) throw new Error('capture target missing');
  fontCss ??= getFontEmbedCSS(node).catch((e: unknown) => {
    fontCss = null;
    throw e;
  });
  const blob = await toBlob(node, {
    canvasWidth: size.width,
    canvasHeight: size.height,
    pixelRatio: 1,
    fontEmbedCSS: await fontCss,
  });
  if (!blob) throw new Error('capture failed');
  return { blob };
}

/** PNG 내려받기 (<a download>) — 브라우저 다운로드 폴더 */
export async function saveImage(image: CapturedImage, fileName: string): Promise<boolean> {
  if (!image.blob) return false;
  const url = URL.createObjectURL(image.blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    // 클릭 직후 바로 해제하면 일부 브라우저에서 내려받기가 끊김
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return true;
}

/** 웹 공유 — W19 에는 없음 */
export async function shareImage(_image: CapturedImage): Promise<boolean> {
  return false;
}

/**
 * 클립보드에 이미지 복사 — 지원하지 않는 브라우저면 false.
 * Safari 는 누른 순간(같은 이벤트 안)에 ClipboardItem 을 만들어야 해서 이미지는 Promise 로 받음
 */
export async function copyImage(image: Promise<CapturedImage>): Promise<boolean> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return false;
  const blob = image.then((i) => {
    if (!i.blob) throw new Error('capture failed');
    return i.blob;
  });
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  return true;
}
