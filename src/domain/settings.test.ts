import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS, parseSettings } from './settings';

describe('parseSettings', () => {
  it('비었거나 잘못된 값은 기본값', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ progressBar: 'yes' })).toEqual(DEFAULT_SETTINGS);
  });

  it('저장된 값을 읽음', () => {
    expect(parseSettings({ progressBar: true, other: 1 })).toEqual({ progressBar: true });
  });
});
