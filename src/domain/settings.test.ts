import { describe, expect, it } from 'vitest';

import { DEFAULT_LIBRARY_DECOR } from './decor';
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
    expect(DEFAULT_SETTINGS).toEqual({
      progressBar: false,
      defaultDate: 'today',
      libraryDecor: DEFAULT_LIBRARY_DECOR,
      exportWatermark: true,
    });
  });

  it('저장된 값을 읽음', () => {
    expect(
      parseSettings({ progressBar: true, defaultDate: 'none', exportWatermark: false, other: 1 }),
    ).toEqual({
      progressBar: true,
      defaultDate: 'none',
      libraryDecor: DEFAULT_LIBRARY_DECOR,
      exportWatermark: false,
    });
  });

  it('서재 꾸미기를 같이 읽음', () => {
    const s = parseSettings({ libraryDecor: { wall: { wallpaper: 'brick' } } });
    expect(s.libraryDecor.wall.wallpaper).toBe('brick');
    expect(s.libraryDecor.shelf).toEqual(DEFAULT_LIBRARY_DECOR.shelf);
  });
});
