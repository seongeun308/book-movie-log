import { describe, expect, it } from 'vitest';

import {
  AUTH_AUDIT_LOG_RETENTION_DAYS,
  PURGE_LOG_RETENTION_DAYS,
  SOFT_DELETE_RETENTION_DAYS,
} from '@/domain/retention';
import { fillLegal, hasUnfilled, LEGAL_PLACEHOLDERS } from '@/lib/legal';

import { PRIVACY_POLICY } from './privacy';
import { TERMS_OF_SERVICE } from './terms';
import type { LegalBlock, LegalDocument } from './types';

function blockTexts(b: LegalBlock): string[] {
  switch (b.type) {
    case 'p':
    case 'note':
      return [b.text];
    case 'list':
    case 'ol':
      return b.items;
    case 'table':
      return [...b.head, ...b.rows.flat()];
  }
}

function allTexts(doc: LegalDocument): string[] {
  return [
    doc.title,
    ...doc.intro.flatMap(blockTexts),
    ...doc.sections.flatMap((s) => [s.heading, ...s.blocks.flatMap(blockTexts)]),
  ];
}

describe.each([
  ['개인정보 처리방침', PRIVACY_POLICY],
  ['이용약관', TERMS_OF_SERVICE],
])('%s', (_name, doc) => {
  it('자리 표시는 src/lib/legal.ts 에 있는 것만 씀', () => {
    const keys = allTexts(doc).flatMap((t) => [...t.matchAll(/\{\{([^}]+)\}\}/g)].map((m) => m[1]));
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(Object.keys(LEGAL_PLACEHOLDERS)).toContain(k);
  });

  it('섹션 id 는 겹치지 않고 비어 있는 섹션이 없음', () => {
    const ids = doc.sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of doc.sections) expect(s.blocks.length).toBeGreaterThan(0);
  });

  it('표의 행은 머리와 칸 수가 같음', () => {
    for (const s of doc.sections)
      for (const b of s.blocks)
        if (b.type === 'table') for (const r of b.rows) expect(r.length).toBe(b.head.length);
  });

  it('값을 채우면 자리 표시가 남지 않음', () => {
    const values = { 운영자: '홍길동', '문의 이메일': 'help@example.com', 시행일: '2027-01-01' };
    for (const t of allTexts(doc)) expect(hasUnfilled(fillLegal(t, values))).toBe(false);
  });
});

describe('개인정보 처리방침 필수 기재 사항 (개인정보 보호법 제30조)', () => {
  const headings = PRIVACY_POLICY.sections.map((s) => s.heading).join('\n');
  it.each([
    '처리 목적',
    '항목',
    '보유 기간',
    '파기',
    '제3자 제공',
    '위탁',
    '국외 이전',
    '권리',
    '안전성 확보',
    '쿠키',
    '보호책임자',
    '구제',
    '변경',
    '14세',
  ])('"%s" 섹션이 있음', (word) => {
    expect(headings).toContain(word);
  });
});

describe('개인정보 처리방침 보유 기간 · 파기 (domain/retention · delete-account 와 같은 내용)', () => {
  const section = (id: string) =>
    PRIVACY_POLICY.sections
      .find((s) => s.id === id)!
      .blocks.flatMap(blockTexts)
      .join('\n');

  it('보유 기간 절이 domain 상수의 숫자를 씀', () => {
    const text = section('retention');
    expect(text).toContain(`${SOFT_DELETE_RETENTION_DAYS}일 남았다가`);
    expect(text).toContain(`${PURGE_LOG_RETENTION_DAYS}일 보관`);
    expect(text).toContain(`${AUTH_AUDIT_LOG_RETENTION_DAYS}일 뒤 매일 자동 삭제`);
    expect(text).toContain('서버로 보내지 않고 저장하지 않음');
  });

  it('파기 절에 로그인 연동 해지(Apple · 카카오)와 자동 삭제', () => {
    const text = section('destruction');
    expect(text).toMatch(/Apple에 발급된 토큰을 해지/);
    expect(text).toMatch(/카카오 계정과 서비스의 연결을 끊/);
    expect(text).toContain(`하나씩 지운 기록(${SOFT_DELETE_RETENTION_DAYS}일)`);
    expect(text).toContain(`푼 찜(${SOFT_DELETE_RETENTION_DAYS}일)`);
  });
});

describe('fillLegal', () => {
  it('아는 자리 표시만 바꾸고 모르는 건 그대로', () => {
    expect(fillLegal('{{운영자}} / {{모름}}', { 운영자: 'A' })).toBe('A / {{모름}}');
  });
});
