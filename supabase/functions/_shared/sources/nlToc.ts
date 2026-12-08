// 국립중앙도서관 ISBN 서지정보(seoji) 목차 — BOOK_TB_CNT(본문) 또는 BOOK_TB_CNT_URL(텍스트 파일).
// 출판사가 납본·CIP 신청 때 낸 책만 있음. 정리 규칙은 domain/workExtras normalizeToc.
import { normalizeToc } from '../domain/workExtras.ts';
import { fetchJson } from '../http.ts';

type SeojiToc = { EA_ISBN?: string; BOOK_TB_CNT?: string; BOOK_TB_CNT_URL?: string };

/** 목차 파일은 국립중앙도서관 서버 것만 받음 (응답에 든 URL 을 그대로 따라가지 않게) */
const TOC_FILE = /^https:\/\/www\.nl\.go\.kr\/seoji\/fu\/ecip\/dbfiles\/[\w/.-]+\.txt$/;

/** 목차 파일 — UTF-8 이 아니면 EUC-KR(CP949)로 읽음 */
async function fetchTocFile(url: string): Promise<string | null> {
  const https = url.replace(/^http:\/\//, 'https://');
  if (!TOC_FILE.test(https)) return null;
  const res = await fetch(https, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`nl toc ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > 200_000) return null;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('euc-kr').decode(bytes);
  }
}

/**
 * ISBN13 → 정리한 목차. 서지에 없거나 목차가 없으면 null. 호출 실패는 throw (다음에 다시).
 * 본문(BOOK_TB_CNT)을 먼저, 없으면 파일.
 */
export async function findNlToc(isbn13: string): Promise<string | null> {
  const qs = new URLSearchParams({
    cert_key: Deno.env.get('NL_CERT_KEY')!,
    result_style: 'json',
    page_no: '1',
    page_size: '5',
    isbn: isbn13,
  });
  const data = await fetchJson<{ docs?: SeojiToc[] }>(
    `https://www.nl.go.kr/seoji/SearchApi.do?${qs}`,
  );
  const doc = (data.docs ?? []).find((d) => d.EA_ISBN === isbn13);
  if (!doc) return null;
  const inline = normalizeToc(doc.BOOK_TB_CNT);
  if (inline) return inline;
  if (!doc.BOOK_TB_CNT_URL) return null;
  return normalizeToc(await fetchTocFile(doc.BOOK_TB_CNT_URL));
}
