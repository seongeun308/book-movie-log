import { describe, expect, it } from 'vitest';

import {
  departmentLabel,
  infoSources,
  isWikidataId,
  PERSON_CACHE_VERSION,
  pickBiography,
  pickBirthplace,
  wikidataIdFromUri,
  isPersonStale,
  isPersonWork,
  lifeLine,
  parsePersonCredits,
  personMine,
  personTabs,
  pickActing,
  pickDirecting,
  sortByRelease,
  type MineWork,
} from './person';

describe('pickDirecting', () => {
  it('감독만, 같은 영화 하나, 최신순 · 개봉일 없는 것은 뒤', () => {
    const crew = [
      { id: 1, title: '살인의 추억', release_date: '2003-04-25', job: 'Director' },
      {
        id: 2,
        title: '기생충',
        release_date: '2019-05-30',
        job: 'Director',
        poster_path: '/p.jpg',
      },
      { id: 2, title: '기생충', release_date: '2019-05-30', job: 'Writer' },
      { id: 3, title: '미키 17', release_date: '', job: 'Director' },
      { id: 4, title: '옥자', release_date: '2017-06-28', job: 'Producer' },
      { id: 5, title: '성인물', release_date: '2010-01-01', job: 'Director', adult: true },
      { id: 6, title: '', release_date: '2011-01-01', job: 'Director' },
    ];
    expect(pickDirecting(crew).map((c) => c.movieId)).toEqual([2, 1, 3]);
    expect(pickDirecting(crew)[0]).toEqual({
      movieId: 2,
      title: '기생충',
      originalTitle: null,
      releaseDate: '2019-05-30',
      posterPath: '/p.jpg',
      character: null,
    });
  });

  it('상한', () => {
    const crew = Array.from({ length: 5 }, (_, i) => ({
      id: i + 1,
      title: `t${i}`,
      release_date: `200${i}-01-01`,
      job: 'Director',
    }));
    expect(pickDirecting(crew, 2).map((c) => c.movieId)).toEqual([5, 4]);
  });
});

describe('pickActing', () => {
  it('본인 출연·빈 배역 제외, 배역 여러 개는 합침, 원제는 제목과 다를 때만', () => {
    const cast = [
      {
        id: 1,
        title: '기생충',
        original_title: '기생충',
        release_date: '2019-05-30',
        character: '기택',
      },
      { id: 7, title: '다큐', release_date: '2020-01-01', character: 'Self' },
      { id: 8, title: '단역', release_date: '2021-01-01', character: '' },
      {
        id: 9,
        title: '브로커',
        original_title: 'Broker',
        release_date: '2022-06-08',
        character: '상현',
      },
      { id: 9, title: '브로커', release_date: '2022-06-08', character: '목소리' },
      { id: 9, title: '브로커', release_date: '2022-06-08', character: '상현' },
    ];
    const out = pickActing(cast);
    expect(out.map((c) => [c.movieId, c.character, c.originalTitle])).toEqual([
      [9, '상현 / 목소리', 'Broker'],
      [1, '기택', null],
    ]);
  });
});

describe('sortByRelease', () => {
  it('같은 날짜·날짜 없음은 제목순', () => {
    const list = [
      { title: '나', releaseDate: null },
      { title: '가', releaseDate: null },
      { title: '다', releaseDate: '2020-01-01' },
      { title: '라', releaseDate: '2021-01-01' },
    ];
    expect(sortByRelease(list).map((c) => c.title)).toEqual(['라', '다', '가', '나']);
  });
});

describe('parsePersonCredits', () => {
  it('모양이 맞는 것만', () => {
    expect(parsePersonCredits(null)).toEqual([]);
    expect(
      parsePersonCredits([
        { movieId: 1, title: 'a' },
        { movieId: 'x', title: 'b' },
        { movieId: 2 },
      ]),
    ).toEqual([{ movieId: 1, title: 'a' }]);
  });
});

describe('isPersonStale', () => {
  const now = new Date('2026-12-08T00:00:00Z');
  it('7일이 지나거나 없으면 다시 받음', () => {
    expect(isPersonStale(null, now)).toBe(true);
    expect(isPersonStale('bad', now)).toBe(true);
    expect(isPersonStale('2026-12-01T00:00:01Z', now)).toBe(false);
    expect(isPersonStale('2026-12-01T00:00:00Z', now)).toBe(true);
  });
});

describe('머리', () => {
  it('대표 분야 · 탭 · 생년월일 줄', () => {
    expect(departmentLabel('Directing')).toBe('감독');
    expect(departmentLabel('Acting')).toBe('배우');
    expect(departmentLabel('Lighting')).toBeNull();
    expect(personTabs({ directing: 3, acting: 1 }, 'Directing')).toEqual(['directing', 'acting']);
    expect(personTabs({ directing: 1, acting: 30 }, 'Acting')).toEqual(['acting', 'directing']);
    expect(personTabs({ directing: 0, acting: 3 }, 'Directing')).toEqual(['acting']);
    expect(personTabs({ directing: 0, acting: 0 }, 'Acting')).toEqual([]);
    expect(lifeLine({ birthday: '1969-09-14', placeOfBirth: ' Daegu, South Korea ' })).toBe(
      '1969.09.14 · Daegu, South Korea',
    );
    expect(lifeLine({ birthday: '1950-01-01', deathday: '2020-02-02', placeOfBirth: null })).toBe(
      '1950.01.01 ~ 2020.02.02',
    );
    expect(lifeLine({ birthday: null, placeOfBirth: '' })).toBeNull();
  });
});

describe('MY', () => {
  const bong = { tmdbId: 21684, name: '봉준호', originalName: 'Bong Joon-ho' };
  const work = (over: Partial<MineWork>): MineWork => ({
    workId: 'w',
    title: 't',
    source: 'tmdb',
    sourceId: '1',
    creators: [],
    cast: [],
    status: 'done',
    rating: null,
    date: null,
    ...over,
  });

  it('id 가 있으면 id 로만, 없으면 이름(원어 포함)으로', () => {
    expect(
      isPersonWork(work({ creators: [{ role: 'director', name: '봉준호', tmdbId: 21684 }] }), bong),
    ).toBe(true);
    // 동명이인 (다른 id)
    expect(
      isPersonWork(work({ creators: [{ role: 'director', name: '봉준호', tmdbId: 9 }] }), bong),
    ).toBe(false);
    // KOBIS · 이전 데이터 — 이름
    expect(
      isPersonWork(
        work({ source: 'kobis', creators: [{ role: 'director', name: '봉 준호' }] }),
        bong,
      ),
    ).toBe(true);
    expect(
      isPersonWork(work({ creators: [{ role: 'director', name: 'Bong Joon-ho' }] }), bong),
    ).toBe(true);
    // 감독만 — 저자·역자 역할은 아님
    expect(isPersonWork(work({ creators: [{ role: 'author', name: '봉준호' }] }), bong)).toBe(
      false,
    );
    expect(isPersonWork(work({ cast: [{ name: '봉준호', tmdbId: 21684 }] }), bong)).toBe(true);
    // 작품 목록에 있는 TMDB 영화
    expect(isPersonWork(work({ sourceId: '496243' }), bong, new Set(['496243']))).toBe(true);
    expect(
      isPersonWork(work({ source: 'kobis', sourceId: '496243' }), bong, new Set(['496243'])),
    ).toBe(false);
  });

  it('본 편수 · 평균 별점 · 가장 최근 기록', () => {
    const d = [{ role: 'director', name: '봉준호', tmdbId: 21684 }];
    const mine = personMine(
      [
        work({ workId: 'a', title: '기생충', creators: d, rating: 5, date: '2025-01-01' }),
        work({ workId: 'b', title: '마더', creators: d, rating: 4, date: '2026-03-01' }),
        work({ workId: 'c', title: '미키 17', creators: d, status: 'planned', date: null }),
        work({
          workId: 'd',
          title: '옥자',
          creators: d,
          status: 'in_progress',
          rating: 3.5,
          date: '2026-02-01',
        }),
        work({ workId: 'e', title: '남의 영화', rating: 1, date: '2026-12-01' }),
      ],
      bong,
    );
    expect(mine).toEqual({
      watched: 2,
      averageRating: 4.2,
      ratedCount: 3,
      latest: { workId: 'b', title: '마더', status: 'done', date: '2026-03-01' },
      recorded: 4,
    });
  });

  it('기록이 없으면 비어 있음', () => {
    expect(personMine([], bong)).toEqual({
      watched: 0,
      averageRating: null,
      ratedCount: 0,
      latest: null,
      recorded: 0,
    });
  });
});

describe('한국어 약력 · 출생지 (위키백과 · 위키데이터)', () => {
  it('약력: TMDB 한국어 → 위키백과 → TMDB 영어', () => {
    expect(pickBiography({ tmdbKo: '한국어 약력', wiki: '위키', tmdbEn: 'en' })).toEqual({
      text: '한국어 약력',
      source: 'tmdb',
    });
    expect(pickBiography({ tmdbKo: '', wiki: ' 봉준호는 영화 감독이다. ', tmdbEn: 'en' })).toEqual({
      text: '봉준호는 영화 감독이다.',
      source: 'wikipedia',
    });
    // ko-KR 이 영어를 돌려준 경우도 한국어로 보지 않음
    expect(pickBiography({ tmdbKo: 'English bio', wiki: '위키 요약' })?.source).toBe('wikipedia');
    expect(pickBiography({ tmdbKo: null, wiki: null, tmdbEn: 'Bong is a director.' })).toEqual({
      text: 'Bong is a director.',
      source: 'tmdb',
    });
    expect(pickBiography({ wiki: 'English only' })).toBeNull();
    expect(pickBiography({})).toBeNull();
  });

  it('출생지: TMDB 한국어 → 위키데이터 한국어 → TMDB 그대로', () => {
    expect(pickBirthplace('Daegu, South Korea', '대구광역시')).toEqual({
      text: '대구광역시',
      source: 'wikidata',
    });
    expect(pickBirthplace('대한민국 대구', '대구광역시')).toEqual({
      text: '대한민국 대구',
      source: 'tmdb',
    });
    expect(pickBirthplace('Daegu, South Korea', null)).toEqual({
      text: 'Daegu, South Korea',
      source: 'tmdb',
    });
    expect(pickBirthplace(null, 'Daegu')).toBeNull();
  });

  it('위키데이터 id · 위키백과 주소', () => {
    expect(wikidataIdFromUri('http://www.wikidata.org/entity/Q5646626')).toBe('Q5646626');
    expect(wikidataIdFromUri('https://www.wikidata.org/wiki/Q495980')).toBe('Q495980');
    expect(wikidataIdFromUri('http://dbpedia.org/resource/Han_Kang')).toBeNull();
    expect(isWikidataId('Q1')).toBe(true);
    expect(isWikidataId('Q0')).toBe(false);
  });

  it('출처: 실제로 쓴 것만, 위키백과는 문서 링크', () => {
    const wiki = 'https://ko.wikipedia.org/wiki/%EB%B4%89%EC%A4%80%ED%98%B8';
    expect(infoSources(['TMDB'], {})).toEqual([{ label: 'TMDB', url: null }]);
    expect(
      infoSources(['TMDB'], {
        biographySource: 'wikipedia',
        wikiUrl: wiki,
        birthplaceSource: 'wikidata',
        wikidataId: 'Q495980',
      }),
    ).toEqual([
      { label: 'TMDB', url: null },
      { label: '위키백과', url: wiki },
      { label: '위키데이터', url: 'https://www.wikidata.org/wiki/Q495980' },
    ]);
    // 위키백과 주소가 아니면 위키백과를 출처로 내세우지 않음(약력도 쓰지 않는 경우)
    expect(
      infoSources(['TMDB'], { biographySource: 'wikipedia', wikiUrl: 'https://evil.example/x' }),
    ).toEqual([{ label: 'TMDB', url: null }]);
  });

  it('캐시 버전이 낮으면 날짜와 상관없이 다시 받음', () => {
    const now = new Date('2026-12-08T00:00:00Z');
    expect(isPersonStale('2026-12-07T00:00:00Z', now, 1)).toBe(true);
    expect(isPersonStale('2026-12-07T00:00:00Z', now, null)).toBe(true);
    expect(isPersonStale('2026-12-07T00:00:00Z', now, PERSON_CACHE_VERSION)).toBe(false);
    expect(isPersonStale('2026-12-07T00:00:00Z', now)).toBe(false);
  });
});
