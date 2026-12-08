import { describe, expect, it } from 'vitest';

import {
  isKoreanMovie,
  isSameMovie,
  linkTmdbPeople,
  pickSameMovie,
  samePersonName,
  sameTitleAndYear,
  withKoreanCharacters,
  yearOf,
} from './movieMatch';

const BONG = { name: '봉준호', nameEn: 'BONG Joon-ho' };
const parasiteKobis = { titles: ['기생충', 'PARASITE'], year: 2019, directors: [BONG] };

describe('samePersonName', () => {
  it('한국어끼리 · 로마자끼리 (공백·하이픈·대소문자 무시)', () => {
    expect(samePersonName(BONG, { name: '봉준호' })).toBe(true);
    expect(samePersonName(BONG, { name: 'Bong Joon-ho' })).toBe(true);
    expect(samePersonName(BONG, { name: 'Bong Joonho' })).toBe(true);
    expect(samePersonName(BONG, { name: '박찬욱' })).toBe(false);
    expect(samePersonName({ name: '' }, { name: '' })).toBe(false);
  });
});

describe('yearOf', () => {
  it('여러 날짜 모양', () => {
    expect(yearOf('2019-05-30')).toBe(2019);
    expect(yearOf('20190530')).toBe(2019);
    expect(yearOf('')).toBeNull();
    expect(yearOf(null)).toBeNull();
  });
});

describe('isSameMovie · pickSameMovie', () => {
  it('제목 · 연도 ±1 · 감독이 모두 맞을 때만', () => {
    const tmdb = { titles: ['기생충', '기생충'], year: 2019, directors: [{ name: '봉준호' }] };
    expect(isSameMovie(parasiteKobis, tmdb)).toBe(true);
    expect(isSameMovie(parasiteKobis, { ...tmdb, year: 2020 })).toBe(true);
    expect(isSameMovie(parasiteKobis, { ...tmdb, year: 2021 })).toBe(false);
    expect(isSameMovie(parasiteKobis, { ...tmdb, year: null })).toBe(false);
    expect(isSameMovie(parasiteKobis, { ...tmdb, titles: ['마약 기생충'] })).toBe(false);
    expect(isSameMovie(parasiteKobis, { ...tmdb, directors: [{ name: '카키모토 켄사쿠' }] })).toBe(
      false,
    );
    // 감독을 모르면 짝짓지 않음
    expect(isSameMovie(parasiteKobis, { ...tmdb, directors: [] })).toBe(false);
    // 원제(영문)로도 제목이 맞음 · 감독은 로마자로
    expect(
      isSameMovie(parasiteKobis, {
        titles: ['Parasite'],
        year: 2019,
        directors: [{ name: 'Bong Joon Ho' }],
      }),
    ).toBe(true);
  });

  it('같은 영화 후보가 둘이면 모호해서 짝짓지 않음', () => {
    const a = { id: 1, titles: ['기생충'], year: 2019, directors: [{ name: '봉준호' }] };
    const b = { ...a, id: 2, year: 2020 };
    const other = { id: 3, titles: ['기생충'], year: 2019, directors: [{ name: '다른 감독' }] };
    expect(pickSameMovie(parasiteKobis, [a, other])?.id).toBe(1);
    expect(pickSameMovie(parasiteKobis, [a, b])).toBeNull();
    expect(pickSameMovie(parasiteKobis, [])).toBeNull();
  });

  it('sameTitleAndYear — 감독 보기 전 1차 거르기', () => {
    expect(sameTitleAndYear(parasiteKobis, { titles: ['기생충'], year: 2018 })).toBe(true);
    expect(sameTitleAndYear(parasiteKobis, { titles: ['기생충'], year: 2017 })).toBe(false);
  });
});

describe('isKoreanMovie', () => {
  it('원어 ko 또는 제작국 KR', () => {
    expect(isKoreanMovie({ originalLanguage: 'ko', countries: [] })).toBe(true);
    expect(isKoreanMovie({ originalLanguage: 'en', countries: ['US', 'KR'] })).toBe(true);
    expect(isKoreanMovie({ originalLanguage: 'en', countries: ['US'] })).toBe(false);
    expect(isKoreanMovie({})).toBe(false);
  });
});

describe('withKoreanCharacters', () => {
  const actors = [
    { peopleNm: '송강호', peopleNmEn: 'SONG Kang-ho', cast: '기택' },
    { peopleNm: '이선균', peopleNmEn: 'LEE Sun-kyun', cast: '동익' },
    { peopleNm: '최우식', peopleNmEn: 'CHOI Wooshik', cast: '' },
    { peopleNm: '동명', cast: '갑' },
    { peopleNm: '동명', cast: '을' },
  ];
  it('배역에 한글이 없는 출연자만 KOBIS 배역으로, 짝이 안 맞으면 그대로', () => {
    expect(
      withKoreanCharacters(
        [
          { name: '송강호', character: 'Kim Ki-taek', tmdbId: 20738 },
          { name: 'Lee Sun-kyun', character: 'Park Dong-ik', tmdbId: 115290 },
          { name: '조여정', character: '연교', tmdbId: 556435 },
          { name: '최우식', character: 'Ki-woo' },
          { name: '동명', character: 'X' },
          { name: '없는 사람', character: null },
        ],
        actors,
      ),
    ).toEqual([
      { name: '송강호', character: '기택', tmdbId: 20738 },
      { name: 'Lee Sun-kyun', character: '동익', tmdbId: 115290 },
      { name: '조여정', character: '연교', tmdbId: 556435 },
      { name: '최우식', character: 'Ki-woo' },
      { name: '동명', character: 'X' },
      { name: '없는 사람', character: null },
    ]);
  });
});

describe('linkTmdbPeople', () => {
  it('이름이 하나로 맞는 사람에게만 TMDB 인물 id, 이미 있으면 그대로', () => {
    const out = linkTmdbPeople(
      {
        creators: [
          { role: 'director', name: '봉준호' },
          { role: 'director', name: '공동감독' },
        ],
        cast: [
          { name: '송강호', character: '기택' },
          { name: '동명', character: '갑' },
          { name: '이선균', character: '동익', tmdbId: 7 },
        ],
      },
      {
        directors: [{ id: 21684, name: 'Bong Joon Ho' }],
        cast: [
          { id: 20738, name: '송강호' },
          { id: 20738, name: '송강호' },
          { id: 1, name: '동명' },
          { id: 2, name: '동명' },
          { id: 115290, name: '이선균' },
        ],
      },
      new Map([['봉준호', 'BONG Joon-ho']]),
    );
    expect(out.creators).toEqual([
      { role: 'director', name: '봉준호', tmdbId: 21684 },
      { role: 'director', name: '공동감독' },
    ]);
    expect(out.cast).toEqual([
      { name: '송강호', character: '기택', tmdbId: 20738 },
      { name: '동명', character: '갑' },
      { name: '이선균', character: '동익', tmdbId: 7 },
    ]);
  });
});
