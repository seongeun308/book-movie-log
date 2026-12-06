import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS, parseSettings } from './settings';

describe('parseSettings', () => {
  it('비었거나 잘못된 값은 기본값', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ progressBar: 'yes', defaultDate: 'yesterday' })).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it('기본값: 기간 막대 끔, 기본 날짜 오늘', () => {
    expect(DEFAULT_SETTINGS).toEqual({ progressBar: false, defaultDate: 'today' });
  });

  it('저장된 값을 읽음', () => {
    expect(parseSettings({ progressBar: true, defaultDate: 'none', other: 1 })).toEqual({
      progressBar: true,
      defaultDate: 'none',
    });
  });
});
