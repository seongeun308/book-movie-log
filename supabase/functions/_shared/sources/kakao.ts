// 카카오 책 검색 — https://developers.kakao.com/docs/latest/ko/daum-search/dev-guide#search-book
// 결과는 영구 저장 금지 (PLANNING §7.1) → 검색은 메모리 캐시만, 등록 시 저장분은 fetched_at 으로 갱신 대상
import { fetchJson } from '../http.ts';
import { pickIsbn13 } from '../domain/edition.ts';

export type KakaoBook = {
  title: string;
  isbn: string;
  datetime: string;
  authors: string[];
  translators: string[];
  publisher: string;
  thumbnail: string;
  contents: string;
};

type Response = { documents: KakaoBook[]; meta: { total_count: number; is_end: boolean } };

export const hasKakaoKey = () => Boolean(Deno.env.get('KAKAO_REST_API_KEY'));

export async function searchKakaoBooks(
  query: string,
  opts: {
    target?: 'title' | 'isbn' | 'person' | 'publisher';
    size?: number;
    page?: number;
    sort?: 'accuracy' | 'latest';
  } = {},
): Promise<KakaoBook[]> {
  const params = new URLSearchParams({ query, size: String(opts.size ?? 30) });
  if (opts.target) params.set('target', opts.target);
  if (opts.page) params.set('page', String(opts.page));
  if (opts.sort) params.set('sort', opts.sort);
  const data = await fetchJson<Response>(`https://dapi.kakao.com/v3/search/book?${params}`, {
    headers: { Authorization: `KakaoAK ${Deno.env.get('KAKAO_REST_API_KEY')}` },
  });
  return data.documents;
}

export async function findKakaoBookByIsbn(isbn13: string): Promise<KakaoBook | null> {
  const docs = await searchKakaoBooks(isbn13, { target: 'isbn', size: 5 });
  return docs.find((d) => pickIsbn13(d.isbn) === isbn13) ?? null;
}

/** "2014-11-20T00:00:00.000+09:00" → "2014-11-20" */
export function kakaoDate(datetime: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(datetime ?? '');
  return m ? m[1] : null;
}
