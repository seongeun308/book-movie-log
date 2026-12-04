// 국립중앙도서관 ISBN 서지정보(seoji) — https://www.nl.go.kr/NL/contents/N31101030500.do
// 알라딘 Open API 종료(2026-10-30)로 쪽수·판형·표지·KDC 를 여기서 받음 (docs M2-SETUP)
import { fetchJson } from '../http.ts';

export type NlBook = {
  TITLE?: string;
  AUTHOR?: string;
  PUBLISHER?: string;
  EA_ISBN?: string;
  PAGE?: string; // "328 p." 처럼 올 수 있음
  BOOK_SIZE?: string; // "23 cm" / "152*225mm"
  PUBLISH_PREDATE?: string; // YYYYMMDD
  TITLE_URL?: string; // 표지
  KDC?: string;
};

export const hasNlKey = () => Boolean(Deno.env.get('NL_CERT_KEY'));

export async function findNlBook(isbn13: string): Promise<NlBook | null> {
  const qs = new URLSearchParams({
    cert_key: Deno.env.get('NL_CERT_KEY')!,
    result_style: 'json',
    page_no: '1',
    page_size: '5',
    isbn: isbn13,
  });
  const data = await fetchJson<{ docs?: NlBook[]; RESULT?: string; ERR_MESSAGE?: string }>(
    `https://www.nl.go.kr/seoji/SearchApi.do?${qs}`,
  );
  return (data.docs ?? []).find((d) => d.EA_ISBN === isbn13) ?? data.docs?.[0] ?? null;
}

export function nlPageCount(page: string | undefined): number | null {
  const m = /(\d+)/.exec(page ?? '');
  const n = m ? Number(m[1]) : NaN;
  return n > 0 && n < 20000 ? n : null;
}

export function nlDate(predate: string | undefined): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(predate ?? '');
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
