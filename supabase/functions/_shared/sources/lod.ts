// 국립중앙도서관 국가서지 LOD (SPARQL) — 책 저자 전거번호(KAC…)·저자 정보·저서. 키 없음, CORS 없음(서버에서만).
// ISBN·전거 URI 정확 일치로만 묻는다 — 문자열 필터(STRSTARTS/CONTAINS)를 바깥에 걸면 전체 스캔이라 타임아웃.
// 응답 0.1~0.5초. 호출 제한 공지는 없어 저장할 때 1회 · 저자 정보는 공유 캐시(authors)로만 부름.
import type { LodBook, LodCreator } from '../domain/author.ts';
import { wikidataIdFromUri } from '../domain/person.ts';
import { isKacId } from '../domain/workInfo.ts';
import { fetchJson } from '../http.ts';

const ENDPOINT = 'https://lod.nl.go.kr/sparql';
const RESOURCE = 'http://lod.nl.go.kr/resource/';
const PREFIXES = `PREFIX dcterms: <http://purl.org/dc/terms/>
PREFIX dc: <http://purl.org/dc/elements/1.1/>
PREFIX bibo: <http://purl.org/ontology/bibo/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX foaf: <http://xmlns.com/foaf/0.1/>
PREFIX schema: <http://schema.org/>
PREFIX nlon: <http://lod.nl.go.kr/ontology/>
PREFIX owl: <http://www.w3.org/2002/07/owl#>
`;

type Binding = Record<string, { value: string } | undefined>;

async function query(sparql: string, timeoutMs: number): Promise<Binding[]> {
  const qs = new URLSearchParams({ query: PREFIXES + sparql });
  const data = await fetchJson<{ results: { bindings: Binding[] } }>(
    `${ENDPOINT}?${qs}`,
    { headers: { accept: 'application/sparql-results+json' } },
    timeoutMs,
  );
  return data.results?.bindings ?? [];
}

const kacOf = (uri: string | undefined) => {
  const id = uri?.startsWith(RESOURCE) ? uri.slice(RESOURCE.length) : '';
  return isKacId(id) ? id : null;
};

/**
 * ISBN13 → 이 책의 지은이·옮긴이 전거 (구분 없음 — domain/author matchAuthorities 가 가름).
 * 책 가져오기를 막지 않게 짧은 타임아웃. LOD 에 없는 책은 빈 배열.
 */
export async function lodCreatorsByIsbn(isbn13: string, timeoutMs = 3000): Promise<LodCreator[]> {
  if (!/^\d{13}$/.test(isbn13)) return [];
  const rows = await query(
    `SELECT DISTINCT ?a ?label WHERE { ?b bibo:isbn "${isbn13}" ; dcterms:creator ?a . OPTIONAL { ?a rdfs:label ?label } }`,
    timeoutMs,
  );
  return rows.flatMap((r) => {
    const kac = kacOf(r.a?.value);
    return kac ? [{ kac, label: r.label?.value ?? '' }] : [];
  });
}

export type LodAuthor = {
  label: string | null;
  birthYear: number | null;
  jobs: string[];
  photoUrl: string | null;
  isni: string | null;
  /** owl:sameAs 의 위키데이터 항목 (Q…) — 한국어 위키백과 약력용 */
  wikidataId: string | null;
};

/** 저자 전거 — 이름 · 생년 · 직업 · 사진(일부) · ISNI · 위키데이터 */
export async function lodAuthor(kac: string, timeoutMs = 6000): Promise<LodAuthor | null> {
  if (!isKacId(kac)) return null;
  const rows = await query(
    `SELECT ?p ?o WHERE { <${RESOURCE}${kac}> ?p ?o .
      FILTER(?p IN (rdfs:label, nlon:birthYear, schema:jobTitle, foaf:depiction, nlon:isni, owl:sameAs)) }`,
    timeoutMs,
  );
  if (!rows.length) return null;
  const all = (p: string) => rows.filter((r) => r.p?.value === p).map((r) => r.o?.value ?? '');
  const one = (p: string) => all(p).find(Boolean) ?? null;
  const photo = one('http://xmlns.com/foaf/0.1/depiction');
  return {
    label: one('http://www.w3.org/2000/01/rdf-schema#label'),
    birthYear: Number(one('http://lod.nl.go.kr/ontology/birthYear')) || null,
    jobs: all('http://schema.org/jobTitle'),
    photoUrl: photo?.startsWith('https://') ? wikimediaThumb(photo) : null,
    isni: one('http://lod.nl.go.kr/ontology/isni'),
    wikidataId:
      all('http://www.w3.org/2002/07/owl#sameAs')
        .map(wikidataIdFromUri)
        .find((q): q is string => !!q) ?? null,
  };
}

/**
 * 저자의 국내 단행본(KMO…) — 책마다 ISBN 여러 개(판차·권차·세트)를 한 줄씩 펼침.
 * 지은이·옮긴이 수(creatorCount)로 선집을 거름 (domain/author pickAuthorBooks)
 */
export async function lodAuthorBooks(kac: string, timeoutMs = 8000): Promise<LodBook[]> {
  if (!isKacId(kac)) return [];
  const rows = await query(
    `SELECT ?b (SAMPLE(?title) AS ?t) (GROUP_CONCAT(DISTINCT ?isbn; separator="|") AS ?isbns)
       (SAMPLE(?year) AS ?y) (SAMPLE(?pub) AS ?p) (COUNT(DISTINCT ?c) AS ?n)
     WHERE {
       ?b dcterms:creator <${RESOURCE}${kac}> ; dcterms:title ?title ; bibo:isbn ?isbn ; dcterms:creator ?c .
       OPTIONAL { ?b dcterms:issued ?year } OPTIONAL { ?b dc:publisher ?pub }
       FILTER(STRSTARTS(STR(?b), "${RESOURCE}KMO"))
     } GROUP BY ?b LIMIT 400`,
    timeoutMs,
  );
  return rows.flatMap((r) =>
    (r.isbns?.value ?? '')
      .split('|')
      .filter(Boolean)
      .map((isbn) => ({
        title: r.t?.value ?? '',
        isbn,
        year: r.y?.value ?? null,
        publisher: r.p?.value ?? null,
        creatorCount: Number(r.n?.value) || 1,
      })),
  );
}

/**
 * 위키미디어 썸네일은 정해진 폭만 받음(220px 같은 임의 폭은 400) — 화면 2배 밀도에 맞는 330px 로.
 * 썸네일 주소가 아니면 그대로
 */
export function wikimediaThumb(url: string): string {
  return url.replace(/(upload\.wikimedia\.org\/.+\/thumb\/.+\/)\d+px-([^/]+)$/, '$1330px-$2');
}
