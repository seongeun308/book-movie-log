import { describe, expect, it } from 'vitest';

import { DEFAULT_LIBRARY_DECOR } from './decor';
import { DEFAULT_SETTINGS, parseSettings, startTabRedirect } from './settings';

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
      startTab: 'home',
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
      startTab: 'home',
    });
  });

  it('시작 화면 — 아는 탭만, 모르면 홈', () => {
    expect(parseSettings({ startTab: 'library' }).startTab).toBe('library');
    expect(parseSettings({ startTab: 'my' }).startTab).toBe('home');
    expect(parseSettings({ startTab: 3 }).startTab).toBe('home');
  });

  it('서재 꾸미기를 같이 읽음', () => {
    const s = parseSettings({ libraryDecor: { wall: { wallpaper: 'brick' } } });
    expect(s.libraryDecor.wall.wallpaper).toBe('brick');
    expect(s.libraryDecor.shelf).toEqual(DEFAULT_LIBRARY_DECOR.shelf);
  });
});

describe('startTabRedirect', () => {
  it('홈으로 열렸고 다른 탭을 골랐으면 그 탭으로', () => {
    expect(startTabRedirect('records', '/', false)).toBe('/records');
    expect(startTabRedirect('stats', '', false)).toBe('/stats');
  });

  it('홈을 골랐으면 옮기지 않음', () => {
    expect(startTabRedirect('home', '/', false)).toBeNull();
  });

  it('딥링크로 다른 화면이 열렸으면 그대로', () => {
    expect(startTabRedirect('library', '/work/abc', false)).toBeNull();
  });

  it('알림을 눌러 열었으면 그대로', () => {
    expect(startTabRedirect('library', '/', true)).toBeNull();
  });
});
