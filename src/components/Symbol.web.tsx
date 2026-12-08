import { SymbolView as BaseSymbolView, type SymbolViewProps } from 'expo-symbols';

import { MATERIAL_NAMES } from './symbolNames';

export type { SFSymbol, SymbolViewProps } from 'expo-symbols';

/** 웹 — SF Symbol 이름을 Material Symbols 이름으로 바꿔 그림 (symbolNames.ts) */
export function SymbolView({ name, ...props }: SymbolViewProps) {
  const resolved =
    typeof name === 'string' ? (MATERIAL_NAMES[name] ? { web: MATERIAL_NAMES[name] } : name) : name;
  return <BaseSymbolView name={resolved} {...props} />;
}
