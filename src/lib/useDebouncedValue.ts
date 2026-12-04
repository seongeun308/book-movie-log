import { useEffect, useState } from 'react';

/** 입력값을 ms 동안 바뀌지 않을 때만 내보냄 — 검색 300ms (PLANNING §4.1) */
export function useDebouncedValue<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}
