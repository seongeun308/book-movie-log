import { router } from 'expo-router';

/**
 * 28 · W21 영화 인물 상세로. from=search — 앱 검색 시트 위에서 열면 뒤로 버튼이 없어 닫기 버튼을 둠
 * (작품 상세와 같은 규칙, features/search/useAddFromSearch)
 */
export function openPerson(tmdbId: number, from?: string | null) {
  router.push({
    pathname: '/person/[id]',
    params: from ? { id: String(tmdbId), from } : { id: String(tmdbId) },
  });
}
