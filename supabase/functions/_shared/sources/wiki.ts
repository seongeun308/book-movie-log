// 위키데이터 · 한국어 위키백과 — 인물 한국어 약력(위키백과 요약)·출생지(위키데이터 P19 한국어 이름).
// 키 없음. 위키미디어는 자동 호출에 User-Agent 를 요구함(연락처 없이 앱 이름만).
// 위키백과 문구는 CC BY-SA — 화면에 문서 링크로 출처를 보여 줌(domain/person infoSources). 위키데이터는 CC0.
// 호출: 위키데이터 2번(sitelink · P19, 병렬) → 위키백과 요약 · 출생지 이름 2번(병렬). 각각 짧은 타임아웃.
import { isKoWikiUrl, isWikidataId } from '../domain/person.ts';
import { fetchJson } from '../http.ts';

const WIKIDATA = 'https://www.wikidata.org/w/api.php';
const KOWIKI_SUMMARY = 'https://ko.wikipedia.org/api/rest_v1/page/summary/';
const HEADERS = {
  'User-Agent': 'BookMovieLog/1.0 (personal reading and watching log)',
  'Api-User-Agent': 'BookMovieLog/1.0 (personal reading and watching log)',
  accept: 'application/json',
};

export type WikiPersonInfo = {
  /** 한국어 위키백과 요약 (문서가 없거나 동음이의 문서면 null) */
  extract: string | null;
  /** 요약을 가져온 문서 주소 */
  wikiUrl: string | null;
  /** 출생지(P19)의 한국어 이름 */
  birthplaceKo: string | null;
};

function wikidata<T>(params: Record<string, string>, timeoutMs: number) {
  const qs = new URLSearchParams({ format: 'json', ...params });
  return fetchJson<T>(`${WIKIDATA}?${qs}`, { headers: HEADERS }, timeoutMs);
}

type Sitelinks = {
  entities?: Record<string, { sitelinks?: { kowiki?: { title: string; url?: string } } }>;
};
type Claims = {
  claims?: { P19?: { mainsnak?: { datavalue?: { value?: { id?: string } } } }[] };
};
type Labels = { entities?: Record<string, { labels?: { ko?: { value: string } } }> };
type Summary = {
  type?: string;
  extract?: string;
  content_urls?: { desktop?: { page?: string } };
};

/**
 * 위키데이터 항목(Q…)으로 한국어 약력·출생지. 어느 한쪽이 실패해도 나머지는 돌려줌.
 * needBio / needBirthplace 가 false 면 그쪽은 부르지 않음 (TMDB 에 한국어가 이미 있을 때)
 */
export async function wikiPersonInfo(
  qid: string,
  opts: { needBio: boolean; needBirthplace: boolean; timeoutMs?: number },
): Promise<WikiPersonInfo> {
  const empty: WikiPersonInfo = { extract: null, wikiUrl: null, birthplaceKo: null };
  if (!isWikidataId(qid) || (!opts.needBio && !opts.needBirthplace)) return empty;
  const t = opts.timeoutMs ?? 2500;
  const warn = (what: string) => (e: unknown) => (console.warn(what, e), null);

  const [links, claims] = await Promise.all([
    opts.needBio
      ? wikidata<Sitelinks>(
          { action: 'wbgetentities', ids: qid, props: 'sitelinks/urls', sitefilter: 'kowiki' },
          t,
        ).catch(warn('wikidata sitelinks'))
      : null,
    opts.needBirthplace
      ? wikidata<Claims>({ action: 'wbgetclaims', entity: qid, property: 'P19' }, t).catch(
          warn('wikidata P19'),
        )
      : null,
  ]);
  const title = links?.entities?.[qid]?.sitelinks?.kowiki?.title ?? null;
  const placeId = claims?.claims?.P19?.[0]?.mainsnak?.datavalue?.value?.id ?? null;

  const [summary, labels] = await Promise.all([
    title
      ? fetchJson<Summary>(
          KOWIKI_SUMMARY + encodeURIComponent(title.replaceAll(' ', '_')),
          { headers: HEADERS },
          t,
        ).catch(warn('kowiki summary'))
      : null,
    placeId && isWikidataId(placeId)
      ? wikidata<Labels>(
          { action: 'wbgetentities', ids: placeId, props: 'labels', languages: 'ko' },
          t,
        ).catch(warn('wikidata label'))
      : null,
  ]);

  const wikiUrl = summary?.content_urls?.desktop?.page ?? null;
  const usable = summary?.type === 'standard' && isKoWikiUrl(wikiUrl);
  return {
    extract: usable ? summary?.extract?.trim() || null : null,
    wikiUrl: usable ? wikiUrl : null,
    birthplaceKo: (placeId && labels?.entities?.[placeId]?.labels?.ko?.value?.trim()) || null,
  };
}
