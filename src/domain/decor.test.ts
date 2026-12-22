import { describe, expect, it } from 'vitest';

import {
  decorChanged,
  DEFAULT_LIBRARY_DECOR,
  FRAME_BORDER,
  droppedPhotos,
  FRAME_STYLE_LABEL,
  FRAME_STYLES,
  parseDecorTab,
  parseLibraryDecor,
  SHELF_MATERIAL_LABEL,
  SHELF_MATERIALS,
  SHELF_PAPER_LABEL,
  SHELF_PAPERS,
  SHELF_PROP_LABEL,
  SHELF_PROPS,
  WALL_LAYOUT_LABEL,
  WALL_LAYOUTS,
  WALL_PAPER_LABEL,
  WALL_PAPERS,
} from './decor';
import { frameSize } from './posterWall';

describe('선택지', () => {
  it('SCREENS 21 — 벽지 5종 + 없음 · 내 사진 · 액자 · 배치 · 책장 벽지 5종 + 없음 · 재질 3종', () => {
    expect(WALL_PAPERS).toEqual([
      'concrete',
      'gallery',
      'brick',
      'wood',
      'cinema',
      'none',
      'photo',
    ]);
    expect(FRAME_STYLES).toEqual(['white', 'black', 'wood', 'metal', 'none']);
    expect(WALL_LAYOUTS).toEqual(['grid', 'salon']);
    expect(SHELF_PAPERS).toEqual(['light', 'white', 'sage', 'charcoal', 'linen', 'none', 'photo']);
    expect(SHELF_MATERIALS).toEqual(['oak', 'white', 'steel']);
  });

  it('모든 선택지에 이름이 있음', () => {
    for (const v of WALL_PAPERS) expect(WALL_PAPER_LABEL[v]).toBeTruthy();
    for (const v of FRAME_STYLES) expect(FRAME_STYLE_LABEL[v]).toBeTruthy();
    for (const v of WALL_LAYOUTS) expect(WALL_LAYOUT_LABEL[v]).toBeTruthy();
    for (const v of SHELF_PAPERS) expect(SHELF_PAPER_LABEL[v]).toBeTruthy();
    for (const v of SHELF_MATERIALS) expect(SHELF_MATERIAL_LABEL[v]).toBeTruthy();
    for (const v of SHELF_PROPS) expect(SHELF_PROP_LABEL[v]).toBeTruthy();
    expect(SHELF_MATERIAL_LABEL.steel).toBe('블랙 철제');
  });

  it('기본값은 지금까지의 모습 — 갤러리 벽 · 흰 액자 · 정렬 그리드 · 라이트 벽 · 원목 · 북엔드만', () => {
    expect(DEFAULT_LIBRARY_DECOR).toEqual({
      wall: { wallpaper: 'gallery', photo: null, frame: 'white', layout: 'grid', bigFrames: false },
      shelf: {
        wallpaper: 'light',
        photo: null,
        material: 'oak',
        props: { bookend: true, plant: false, lamp: false },
      },
    });
  });
});

describe('parseLibraryDecor', () => {
  const photo = '11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.jpg';

  it('내 사진 벽지 — 경로 모양이 맞을 때만, 없으면 기본 벽지', () => {
    const d = parseLibraryDecor({ wall: { wallpaper: 'photo', photo }, shelf: { photo } });
    expect(d.wall).toMatchObject({ wallpaper: 'photo', photo });
    // 다른 벽지를 골라도 올린 사진은 남음
    expect(d.shelf).toMatchObject({ wallpaper: 'light', photo });
    for (const bad of [undefined, 'https://evil.example/x.jpg', '../x.jpg']) {
      const b = parseLibraryDecor({ wall: { wallpaper: 'photo', photo: bad } });
      expect(b.wall).toMatchObject({ wallpaper: 'gallery', photo: null });
    }
  });

  it('바꾸거나 지운 사진만 정리 대상 — 다른 쪽에서 쓰면 남김', () => {
    const both = parseLibraryDecor({ wall: { photo }, shelf: { photo } });
    const one = { ...both, wall: { ...both.wall, photo: null } };
    expect(decorChanged(both, one)).toBe(true);
    expect(droppedPhotos(both, one)).toEqual([]);
    expect(droppedPhotos(both, DEFAULT_LIBRARY_DECOR)).toEqual([photo]);
  });

  it('벽지 없음을 저장하고 그대로 읽음', () => {
    const d = parseLibraryDecor({ wall: { wallpaper: 'none' }, shelf: { wallpaper: 'none' } });
    expect(d.wall.wallpaper).toBe('none');
    expect(d.shelf.wallpaper).toBe('none');
    expect(decorChanged(d, DEFAULT_LIBRARY_DECOR)).toBe(true);
  });

  it('없거나 모양이 틀리면 기본값', () => {
    expect(parseLibraryDecor(undefined)).toEqual(DEFAULT_LIBRARY_DECOR);
    expect(parseLibraryDecor(null)).toEqual(DEFAULT_LIBRARY_DECOR);
    expect(parseLibraryDecor('brick')).toEqual(DEFAULT_LIBRARY_DECOR);
    expect(parseLibraryDecor([1, 2])).toEqual(DEFAULT_LIBRARY_DECOR);
    expect(parseLibraryDecor({ wall: 'brick', shelf: [] })).toEqual(DEFAULT_LIBRARY_DECOR);
  });

  it('모르는 값은 그 항목만 기본값', () => {
    expect(
      parseLibraryDecor({
        wall: { wallpaper: 'marble', frame: 'gold', layout: 'salon', bigFrames: 'yes' },
        shelf: { wallpaper: 'charcoal', material: 'glass' },
      }),
    ).toEqual({
      wall: {
        wallpaper: 'gallery',
        photo: null,
        frame: 'white',
        layout: 'salon',
        bigFrames: false,
      },
      shelf: {
        wallpaper: 'charcoal',
        photo: null,
        material: 'oak',
        props: { bookend: true, plant: false, lamp: false },
      },
    });
  });

  it('소품 이전에 저장한 값(props 없음)은 북엔드만 — 하위 호환', () => {
    expect(parseLibraryDecor({ shelf: { wallpaper: 'sage', material: 'white' } }).shelf).toEqual({
      wallpaper: 'sage',
      photo: null,
      material: 'white',
      props: { bookend: true, plant: false, lamp: false },
    });
  });

  it('소품은 항목마다 — 불린이 아니면 그 항목만 기본값', () => {
    expect(
      parseLibraryDecor({ shelf: { props: { bookend: false, plant: true, lamp: 'on' } } }).shelf
        .props,
    ).toEqual({ bookend: false, plant: true, lamp: false });
  });

  it('저장된 값을 그대로 읽고 모르는 키는 버림', () => {
    const v = {
      wall: {
        wallpaper: 'cinema',
        photo: null,
        frame: 'none',
        layout: 'grid',
        bigFrames: true,
        x: 1,
      },
      shelf: { wallpaper: 'linen', material: 'steel', props: ['plant'] },
      extra: true,
    };
    expect(parseLibraryDecor(v)).toEqual({
      wall: { wallpaper: 'cinema', photo: null, frame: 'none', layout: 'grid', bigFrames: true },
      shelf: {
        wallpaper: 'linen',
        photo: null,
        material: 'steel',
        props: { bookend: true, plant: false, lamp: false },
      },
    });
  });
});

describe('decorChanged', () => {
  it('한 항목이라도 다르면 바뀜', () => {
    const d = DEFAULT_LIBRARY_DECOR;
    expect(decorChanged(d, parseLibraryDecor({}))).toBe(false);
    expect(decorChanged(d, { ...d, wall: { ...d.wall, frame: 'metal' } })).toBe(true);
    expect(decorChanged(d, { ...d, shelf: { ...d.shelf, material: 'white' } })).toBe(true);
    expect(decorChanged(d, { ...d, wall: { ...d.wall, layout: 'salon' } })).toBe(true);
    expect(decorChanged(d, { ...d, wall: { ...d.wall, bigFrames: true } })).toBe(true);
    expect(
      decorChanged(d, { ...d, shelf: { ...d.shelf, props: { ...d.shelf.props, lamp: true } } }),
    ).toBe(true);
  });
});

describe('parseDecorTab', () => {
  it('shelf 가 아니면 영화 벽', () => {
    expect(parseDecorTab('shelf')).toBe('shelf');
    expect(parseDecorTab('wall')).toBe('wall');
    expect(parseDecorTab(undefined)).toBe('wall');
    expect(parseDecorTab('x')).toBe('wall');
  });
});

describe('FRAME_BORDER', () => {
  it('흰 액자는 지금까지 치수 그대로, 없음은 테두리 0 — 포스터가 칸을 꽉 채움', () => {
    expect(frameSize(120, FRAME_BORDER.white.ratio, FRAME_BORDER.white.min)).toEqual(
      frameSize(120),
    );
    const none = frameSize(120, FRAME_BORDER.none.ratio, FRAME_BORDER.none.min);
    expect(none.border).toBe(0);
    expect(none.posterWidth).toBe(120);
  });

  it('메탈 < 블랙 < 화이트 < 우드 순으로 두꺼움', () => {
    const b = (f: keyof typeof FRAME_BORDER) =>
      frameSize(200, FRAME_BORDER[f].ratio, FRAME_BORDER[f].min).border;
    expect(b('metal')).toBeLessThan(b('black'));
    expect(b('black')).toBeLessThan(b('white'));
    expect(b('white')).toBeLessThan(b('wood'));
  });
});
