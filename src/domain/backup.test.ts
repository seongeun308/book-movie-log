import { describe, expect, it } from 'vitest';

import {
  backupFileName,
  buildBackupCsv,
  buildBackupJson,
  csvCell,
  CSV_HEADER,
  type BackupData,
} from './backup';

const data: BackupData = {
  works: [
    {
      id: 'w2',
      type: 'movie',
      title: '헤어질 결심',
      originalTitle: null,
      creators: [{ role: 'director', name: '박찬욱' }],
      releaseDate: '2022-06-29',
      genres: ['romance'],
      runtime: 138,
      country: 'KR',
      source: 'tmdb',
      sourceId: '705996',
    },
    {
      id: 'w1',
      type: 'book',
      title: '가나다, "책"',
      originalTitle: 'ABC',
      creators: [
        { role: 'author', name: '작가' },
        { role: 'translator', name: '옮긴이' },
      ],
      releaseDate: null,
      genres: [],
      runtime: null,
      country: null,
      source: 'kakao',
      sourceId: null,
    },
  ],
  editions: [
    {
      id: 'e1',
      workId: 'w1',
      isbn13: '9788900000000',
      editionLabel: null,
      publisher: '출판사',
      publishedDate: '2020-01-01',
      translator: null,
      pageCount: 300,
    },
  ],
  records: [
    {
      id: 'r3',
      workId: 'w2',
      editionId: null,
      round: 1,
      status: 'done',
      plannedDate: null,
      startedDate: null,
      finishedDate: '2026-12-01',
      rating: 4.5,
      medium: 'theater',
      tags: ['인생영화', '2026 영화제'],
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'r2',
      workId: 'w1',
      editionId: 'e1',
      round: 2,
      status: 'in_progress',
      plannedDate: null,
      startedDate: '2026-12-02',
      finishedDate: '2026-01-01',
      rating: null,
      medium: null,
      tags: [],
      createdAt: '2026-12-02T00:00:00Z',
      updatedAt: '2026-12-02T00:00:00Z',
    },
    {
      id: 'r1',
      workId: 'w1',
      editionId: 'e1',
      round: 1,
      status: 'done',
      plannedDate: null,
      startedDate: null,
      finishedDate: '2026-01-01',
      rating: 5,
      medium: 'ebook',
      tags: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ],
  reviews: [
    {
      id: 'v2',
      recordId: 'r1',
      oneLiner: '=SUM(A1)',
      body: '두 번째\n줄',
      hasSpoiler: true,
      hidden: false,
      createdAt: '2026-01-03T00:00:00Z',
      updatedAt: '2026-01-03T00:00:00Z',
    },
    {
      id: 'v1',
      recordId: 'r1',
      oneLiner: '첫 리뷰',
      body: null,
      hasSpoiler: false,
      hidden: false,
      createdAt: '2026-01-02T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    },
  ],
  quotes: [
    {
      id: 'q1',
      workId: 'w1',
      recordId: 'r1',
      text: '문장',
      page: 12,
      timecode: null,
      character: null,
      memo: null,
      createdAt: '2026-01-02T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    },
  ],
  goals: [{ year: 2026, month: null, type: 'book', target: 30 }],
  favorites: [
    { workId: 'w2', editionId: null, favoritedAt: '2026-12-02T00:00:00Z' },
    { workId: 'w1', editionId: 'e1', favoritedAt: '2026-12-01T00:00:00Z' },
  ],
};

describe('csvCell', () => {
  it('쉼표 · 따옴표 · 줄바꿈은 따옴표로 감쌈', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('a\nb')).toBe('"a\nb"');
    expect(csvCell(null)).toBe('');
    expect(csvCell(3)).toBe('3');
    expect(csvCell(true)).toBe('예');
    expect(csvCell(false)).toBe('');
  });
  it('수식으로 읽힐 글자는 앞에 따옴표 (CSV 주입 방지)', () => {
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('@x')).toBe("'@x");
    expect(csvCell('-3')).toBe("'-3");
  });
});

describe('buildBackupCsv', () => {
  const csv = buildBackupCsv(data);
  const lines = csv.slice(1).split('\r\n');
  it('BOM + 머리 + 회차 1행, CRLF 로 끝남', () => {
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(lines[0]).toBe(CSV_HEADER.join(','));
  });
  it('제목 가나다 · 회차 순, 리뷰는 시간순으로 이어 붙임', () => {
    expect(lines[1]).toBe(
      [
        '책',
        '"가나다, ""책"""',
        'ABC',
        '작가',
        '출판사',
        '9788900000000',
        '1',
        '읽음',
        '',
        '',
        '2026-01-01',
        '5.0',
        '전자책',
        '',
        '"첫 리뷰\n=SUM(A1)"',
        '"두 번째\n줄"',
        '예',
        '1',
        'r1',
        'w1',
      ].join(','),
    );
    expect(lines[3]).toBe(
      '영화,헤어질 결심,,박찬욱,,,1,봄,,,2026-12-01,4.5,극장,#인생영화 #2026 영화제,,,,0,r3,w2',
    );
    // 마지막 빈 줄 포함 4 + 1
    expect(lines).toHaveLength(5);
  });
});

describe('buildBackupJson', () => {
  it('모든 표와 개수, id · 회차 순으로 고정', () => {
    const json = buildBackupJson(data, '2026-12-07T00:00:00.000Z');
    expect(json.format).toBe('book-movie-log-backup');
    expect(json.version).toBe(1);
    expect(json.counts).toEqual({
      works: 2,
      records: 3,
      reviews: 2,
      quotes: 1,
      goals: 1,
      favorites: 2,
    });
    expect(json.favorites.map((f) => f.workId)).toEqual(['w1', 'w2']);
    expect(json.works.map((w) => w.id)).toEqual(['w1', 'w2']);
    expect(json.records.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
    expect(json.reviews.map((r) => r.id)).toEqual(['v1', 'v2']);
    expect(json.quoteCards[0]!.text).toBe('문장');
    // 다시 읽을 수 있는 순수 JSON
    expect(JSON.parse(JSON.stringify(json))).toEqual(json);
  });
});

describe('backupFileName', () => {
  it('날짜가 든 파일 이름', () => {
    expect(backupFileName('2026-12-07', 'csv')).toBe('book-movie-log-2026-12-07.csv');
  });
});
