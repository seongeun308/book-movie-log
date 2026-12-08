import { SymbolView as BaseSymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform } from 'react-native';

import { MATERIAL_NAMES } from './symbolNames';

export type { SFSymbol, SymbolViewProps } from 'expo-symbols';

/**
 * 아이콘 — iOS 는 expo-symbols 그대로(SF Symbols).
 * Android 는 SF 이름 문자열을 그리지 못해 symbolNames.ts 로 Material Symbols 이름을 붙여 줌.
 * 웹은 Symbol.web.tsx. 화면에서는 'expo-symbols' 대신 이 파일에서 import 한다.
 */
export function SymbolView({ name, ...props }: SymbolViewProps) {
  if (Platform.OS === 'android' && typeof name === 'string') {
    const android = MATERIAL_NAMES[name];
    return <BaseSymbolView name={android ? { ios: name, android } : name} {...props} />;
  }
  return <BaseSymbolView name={name} {...props} />;
}
