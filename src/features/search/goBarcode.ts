import { router } from 'expo-router';

/** 03 검색 · 25 결과 없음 → 바코드로 찾기 (iOS · Android, 카메라) */
export const goBarcode = () => router.push('/scan-barcode');
