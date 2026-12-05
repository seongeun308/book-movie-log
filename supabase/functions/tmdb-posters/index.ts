// 04 표지 바꾸기 — 영화의 TMDB 포스터 목록(한국판·해외판·글자 없는 판).
// 작품은 호출한 사용자 권한(RLS)으로 읽어 TMDB id 를 얻음. 고른 포스터는 앱이 user_cover_overrides 에 저장.
import { TtlCache } from '../_shared/cache.ts';
import { userClient } from '../_shared/clients.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';
import { getTmdbPosters, hasTmdbToken, type TmdbImage } from '../_shared/sources/tmdb.ts';

type Body = { workId?: string };
type Poster = { path: string; language: 'ko' | 'en' | null; width: number; height: number };

const cache = new TtlCache<Poster[]>(60 * 60_000);
const LANG_ORDER: Record<string, number> = { ko: 0, en: 1 };
const MAX = 30;

Deno.serve(
  handle(async (req) => {
    const { workId } = await readBody<Body>(req);
    if (!workId || !/^[0-9a-f-]{36}$/i.test(workId)) {
      throw new HttpError(400, 'bad_request', '작품이 올바르지 않아요.');
    }
    const { data: work, error } = await userClient(req)
      .from('works')
      .select('type, source, source_id')
      .eq('id', workId)
      .maybeSingle();
    if (error) throw error;
    if (!work) throw new HttpError(404, 'not_found', '작품을 찾을 수 없어요.');
    if (work.type !== 'movie' || work.source !== 'tmdb' || !work.source_id) {
      // KOBIS·직접 등록 영화는 TMDB 포스터가 없음
      return json({ posters: [] });
    }
    if (!hasTmdbToken()) throw new HttpError(502, 'source_failed', '포스터를 불러오지 못했어요.');

    let posters = cache.get(work.source_id);
    if (!posters) {
      try {
        posters = toPosters(await getTmdbPosters(work.source_id));
      } catch (e) {
        console.warn('tmdb images', e);
        throw new HttpError(502, 'source_failed', '포스터를 불러오지 못했어요.');
      }
      cache.set(work.source_id, posters);
    }
    return json({ posters });
  }),
);

function toPosters(images: TmdbImage[]): Poster[] {
  return images
    .filter((p) => /^\/[A-Za-z0-9_-]+\.(jpg|png)$/.test(p.file_path))
    .sort(
      (a, b) =>
        (LANG_ORDER[a.iso_639_1 ?? ''] ?? 2) - (LANG_ORDER[b.iso_639_1 ?? ''] ?? 2) ||
        b.vote_count - a.vote_count ||
        b.vote_average - a.vote_average,
    )
    .slice(0, MAX)
    .map((p) => ({
      path: p.file_path,
      language: p.iso_639_1 === 'ko' || p.iso_639_1 === 'en' ? p.iso_639_1 : null,
      width: p.width,
      height: p.height,
    }));
}
