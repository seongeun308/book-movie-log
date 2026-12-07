import { describe, expect, it } from 'vitest';

import {
  canAttachEdition,
  normalizeTitle,
  pickIsbn13,
  splitEditionLabel,
  toIsbn13,
  workGroupKey,
} from './edition';

describe('판본 라벨 추출 (§4.1)', () => {
  it.each([
    ['데미안 (100쇄 기념 리커버)', '데미안', '100쇄 기념 리커버'],
    ['어린 왕자 [양장]', '어린 왕자', '양장'],
    ['코스모스 - 특별판', '코스모스', '특별판'],
    ['채식주의자 (10주년 기념 리커버 에디션)', '채식주의자', '10주년 기념 리커버 에디션'],
    [
      '데미안(초판본)(1919년 오리지널 초판본 표지 디자인)',
      '데미안',
      '초판본 · 1919년 오리지널 초판본 표지 디자인',
    ],
    [
      '해리 포터와 마법사의 돌 (미나리마 에디션) [양장]',
      '해리 포터와 마법사의 돌',
      '미나리마 에디션 · 양장',
    ],
  ])('%s', (raw, title, label) => {
    expect(splitEditionLabel(raw)).toEqual({ title, editionLabel: label });
  });

  it('판본이 아닌 괄호(부제·시리즈)는 제목에 남김', () => {
    expect(splitEditionLabel('데미안 (민음사 세계문학전집 44)')).toEqual({
      title: '데미안 (민음사 세계문학전집 44)',
      editionLabel: null,
    });
    expect(splitEditionLabel('사피엔스 - 유인원에서 사이보그까지').editionLabel).toBeNull();
  });
});

describe('같은 작품 묶기 키', () => {
  it('판본·부제·공백·대소문자가 달라도 같은 키', () => {
    const a = workGroupKey('데미안 (100쇄 기념 리커버)', ['헤르만 헤세']);
    const b = workGroupKey('데미안 [양장]', ['헤르만헤세 (지은이)']);
    const c = workGroupKey('데미안 (민음사 세계문학전집 44)', ['헤르만 헤세']);
    expect(a).toBe(b);
    expect(a).toBe(c);
  });

  it('저자가 다르면 다른 키', () => {
    expect(workGroupKey('데미안', ['헤르만 헤세'])).not.toBe(workGroupKey('데미안', ['다른 사람']));
  });

  it('영문 제목 정규화', () => {
    expect(normalizeTitle('The Great Gatsby: Special Edition')).toBe(
      normalizeTitle('the great gatsby'),
    );
  });
});

describe('다른 판본으로 붙이기', () => {
  const key = workGroupKey('데미안 (100쇄 기념 리커버)', ['헤르만 헤세']);
  const shared = {
    type: 'book',
    createdBy: null,
    normalizedKey: workGroupKey('데미안', ['헤르만 헤세']),
  };

  it('같은 작품(묶기 키 같음)의 공유 작품이면 붙임', () => {
    expect(canAttachEdition(shared, key)).toBe(true);
  });

  it('다른 책에는 붙이지 않음', () => {
    expect(canAttachEdition(shared, workGroupKey('1984', ['조지 오웰']))).toBe(false);
  });

  it('직접 등록 작품에는 붙이지 않음 — 공유 판본이 남의 비공개 작품을 가리키게 됨', () => {
    expect(canAttachEdition({ ...shared, createdBy: 'u1' }, key)).toBe(false);
  });

  it('영화나 묶기 키 없는 작품에는 붙이지 않음', () => {
    expect(canAttachEdition({ ...shared, type: 'movie' }, key)).toBe(false);
    expect(canAttachEdition({ ...shared, normalizedKey: null }, key)).toBe(false);
  });
});

describe('ISBN', () => {
  it('ISBN10 → ISBN13', () => {
    expect(toIsbn13('89-374-6044-9')).toBe('9788937460449');
  });
  it('잘못된 체크 숫자는 null', () => {
    expect(toIsbn13('9788937460440')).toBeNull();
  });
  it('카카오 "ISBN10 ISBN13" 필드에서 13자리 고르기', () => {
    expect(pickIsbn13('8937460440 9788937460449')).toBe('9788937460449');
    expect(pickIsbn13(' 9788937460449')).toBe('9788937460449');
    expect(pickIsbn13('8937460449')).toBe('9788937460449');
    expect(pickIsbn13('')).toBeNull();
  });
});
