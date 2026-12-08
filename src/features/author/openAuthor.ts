import { router } from 'expo-router';

/**
 * 28 · W21 2차 책 저자 상세로. 전거번호(KAC…)가 있으면 /author/KAC…?name=, 없으면 /author/<이름>.
 * from=search — 앱 검색 시트 위에서 열면 닫기 버튼 (영화 인물과 같은 규칙)
 */
export function openAuthor(author: { name: string; kac?: string | null }, from?: string | null) {
  const params = {
    id: author.kac || author.name,
    ...(author.kac ? { name: author.name } : null),
    ...(from ? { from } : null),
  };
  router.push({ pathname: '/author/[id]', params });
}
