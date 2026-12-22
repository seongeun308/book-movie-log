import { describe, expect, it } from 'vitest';

import {
  decorChanged,
  DEFAULT_LIBRARY_DECOR,
  FRAME_BORDER,
  DEFAULT_PHOTO_POS,
  droppedPhotos,
  movePhoto,
  zoomPhoto,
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
      wall: {
        wallpaper: 'gallery',
        photo: null,
        photoPos: DEFAULT_PHOTO_POS,
        frame: 'white',
        layout: 'grid',
        bigFrames: false,
      },
      shelf: {
        wallpaper: 'light',
        photo: null,
        photoPos: DEFAULT_PHOTO_POS,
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
        photoPos: DEFAULT_PHOTO_POS,
        frame: 'white',
        layout: 'salon',
        bigFrames: false,
      },
      shelf: {
        wallpaper: 'charcoal',
        photo: null,
        photoPos: DEFAULT_PHOTO_POS,
        material: 'oak',
        props: { bookend: true, plant: false, lamp: false },
      },
    });
  });

  it('소품 이전에 저장한 값(props 없음)은 북엔드만 — 하위 호환', () => {
    expect(parseLibraryDecor({ shelf: { wallpaper: 'sage', material: 'white' } }).shelf).toEqual({
      wallpaper: 'sage',
      photo: null,
      photoPos: DEFAULT_PHOTO_POS,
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
        photoPos: DEFAULT_PHOTO_POS,
        frame: 'none',
        layout: 'grid',
        bigFrames: true,
        x: 1,
      },
      shelf: { wallpaper: 'linen', material: 'steel', props: ['plant'] },
      extra: true,
    };
    expect(parseLibraryDecor(v)).toEqual({
      wall: {
        wallpaper: 'cinema',
        photo: null,
        photoPos: DEFAULT_PHOTO_POS,
        frame: 'none',
        layout: 'grid',
        bigFrames: true,
      },
      shelf: {
        wallpaper: 'linen',
        photo: null,
        photoPos: DEFAULT_PHOTO_POS,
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

describe('벽지 사진 자리', () => {
  // 가로로 긴 사진을 정사각형 칸에 — 채우면 200×100, 남는 폭 100
  const box = { width: 100, height: 100 };
  const image = { width: 400, height: 200 };

  it('끈 만큼 옮기고 가장자리에서 멈춤, 남는 높이가 없으면 위아래는 그대로', () => {
    expect(movePhoto(DEFAULT_PHOTO_POS, 25, 40, box, image)).toEqual({ x: 25, y: 50, zoom: 1 });
    expect(movePhoto(DEFAULT_PHOTO_POS, -999, 0, box, image).x).toBe(100);
  });

  it('키우면 위아래로도 움직일 수 있음', () => {
    const z = zoomPhoto(DEFAULT_PHOTO_POS, 2, box, image);
    expect(z).toEqual({ x: 50, y: 50, zoom: 2 });
    expect(movePhoto(z, 0, 50, box, image).y).toBe(0);
  });

  it('크기를 바꿔도 가운데 보이던 곳이 그대로', () => {
    // x 0 → 사진 폭의 1/4 지점이 가운데. 2배(폭 400)에서도 100px 지점이 가운데
    expect(zoomPhoto({ x: 0, y: 50, zoom: 1 }, 2, box, image).x).toBeCloseTo((50 / 300) * 100);
    expect(zoomPhoto(DEFAULT_PHOTO_POS, 9, box, image).zoom).toBe(3);
    expect(zoomPhoto(DEFAULT_PHOTO_POS, 0.2, box, image).zoom).toBe(1);
  });

  it('저장한 자리를 읽고 범위 밖 · 모르는 값은 바로잡음', () => {
    const read = (photoPos: unknown) => parseLibraryDecor({ wall: { photoPos } }).wall.photoPos;
    expect(read({ x: 10, y: 90, zoom: 1.5 })).toEqual({ x: 10, y: 90, zoom: 1.5 });
    expect(read({ x: -5, y: 'a', zoom: 99 })).toEqual({ x: 0, y: 50, zoom: 3 });
    expect(read(undefined)).toEqual(DEFAULT_PHOTO_POS);
  });

  it('자리만 바꿔도 바뀐 것', () => {
    const d = DEFAULT_LIBRARY_DECOR;
    const moved = { ...d, wall: { ...d.wall, photoPos: { x: 0, y: 50, zoom: 1 } } };
    expect(decorChanged(d, moved)).toBe(true);
  });
});
