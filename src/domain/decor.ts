/**
 * 21 서재 꾸미기 — 포스터 벽(10 · W4)과 책장(11 · W5) · 쌓아보기(12)의 벽지 · 액자 · 책장 재질.
 * profiles.settings jsonb 의 `libraryDecor` 키에 저장(기기끼리 같게). 모르는 값은 기본값으로.
 * 색·질감은 theme/tokens 의 decor 팔레트가 맡고, 여기는 선택지 · 기본값 · 읽고 쓰기만.
 *
 * PLANNING §4.5 · §4.6 의 P2 — 배치(정렬 그리드 · 살롱 스타일), 평점 높은 작품 큰 액자,
 * 책장 소품(북엔드 · 화분 · 조명). 배치 계산은 wallLayout.ts, 소품 자리는 shelf.ts.
 */

/** none: 벽지 없이 화면 바탕 그대로 · photo: 내가 올린 사진 (WallDecor.photo) */
export const WALL_PAPERS = [
  'concrete',
  'gallery',
  'brick',
  'wood',
  'cinema',
  'none',
  'photo',
] as const;
export type WallPaper = (typeof WALL_PAPERS)[number];

/** 흰 액자(지금까지의 기본)에 SCREENS 21 의 블랙 · 우드 · 메탈 · 없음을 더함 */
export const FRAME_STYLES = ['white', 'black', 'wood', 'metal', 'none'] as const;
export type FrameStyle = (typeof FRAME_STYLES)[number];

/** 벽지 사진 업로드 크기 — 화면을 채울 만큼, 버킷 한도(1MB) 안에서 */
export const WALL_PHOTO_MAX_SIDE = 2000;
export const WALL_PHOTO_MAX_BYTES = 1024 * 1024;

/**
 * 벽지 사진에서 보여 줄 자리 — x · y 는 남는 폭 · 높이 중 어디를 볼지(%, CSS object-position 과 같음),
 * zoom 은 화면을 꽉 채운 크기의 몇 배인지. 비율이라 폰 · 넓은 화면에서 같은 값을 씀.
 */
export type PhotoPos = { x: number; y: number; zoom: number };
export const PHOTO_ZOOM_MAX = 3;
export const PHOTO_ZOOM_STEP = 0.25;
export const DEFAULT_PHOTO_POS: PhotoPos = { x: 50, y: 50, zoom: 1 };

type Size = { width: number; height: number };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** 화면을 채운 사진 크기 (cover × zoom) */
function photoSize(zoom: number, box: Size, image: Size): Size {
  const scale = Math.max(box.width / image.width, box.height / image.height) * zoom;
  return { width: image.width * scale, height: image.height * scale };
}

/** 사진을 끈 만큼 옮긴 자리 — 빈 곳이 드러나지 않게 가장자리에서 멈춤. 남는 폭이 없는 쪽은 그대로 */
export function movePhoto(pos: PhotoPos, dx: number, dy: number, box: Size, image: Size): PhotoPos {
  const size = photoSize(pos.zoom, box, image);
  const axis = (at: number, d: number, room: number) =>
    room < 1 ? at : clamp(at - (d / room) * 100, 0, 100);
  return {
    ...pos,
    x: axis(pos.x, dx, size.width - box.width),
    y: axis(pos.y, dy, size.height - box.height),
  };
}

/** 크기 바꾸기 — 지금 가운데 보이는 곳이 그대로 가운데 남게 */
export function zoomPhoto(pos: PhotoPos, zoom: number, box: Size, image: Size): PhotoPos {
  const next = clamp(zoom, 1, PHOTO_ZOOM_MAX);
  const before = photoSize(pos.zoom, box, image);
  const after = photoSize(next, box, image);
  const axis = (at: number, view: number, from: number, to: number) => {
    if (to - view < 1) return at;
    const center = ((from - view) * (at / 100) + view / 2) / from;
    return clamp(((center * to - view / 2) / (to - view)) * 100, 0, 100);
  };
  return {
    x: axis(pos.x, box.width, before.width, after.width),
    y: axis(pos.y, box.height, before.height, after.height),
    zoom: next,
  };
}

export const samePhotoPos = (a: PhotoPos, b: PhotoPos) =>
  a.x === b.x && a.y === b.y && a.zoom === b.zoom;

export const WALL_LAYOUTS = ['grid', 'salon'] as const;
export type WallLayout = (typeof WALL_LAYOUTS)[number];

export const SHELF_PAPERS = [
  'light',
  'white',
  'sage',
  'charcoal',
  'linen',
  'none',
  'photo',
] as const;
export type ShelfPaper = (typeof SHELF_PAPERS)[number];

export const SHELF_MATERIALS = ['oak', 'white', 'steel'] as const;
export type ShelfMaterial = (typeof SHELF_MATERIALS)[number];

export type WallDecor = {
  wallpaper: WallPaper;
  /** 올린 벽지 사진 경로(covers/{user_id}/…). 다른 벽지로 바꿔도 남겨 두어 다시 고를 수 있음 */
  photo: string | null;
  photoPos: PhotoPos;
  frame: FrameStyle;
  /** 정렬 그리드 · 살롱 스타일(크기 · 높이가 섞인 벽, wallLayout.ts) */
  layout: WallLayout;
  /** 평점 높은 작품은 큰 액자로 (기준은 wallLayout.ts isBigFrame) */
  bigFrames: boolean;
};

/** 책장 소품 — 켜고 끄는 세 가지 (SCREENS 21). 놓는 자리는 shelf.ts shelfPropsFor */
export const SHELF_PROPS = ['bookend', 'plant', 'lamp'] as const;
export type ShelfProp = (typeof SHELF_PROPS)[number];
export type ShelfProps = Record<ShelfProp, boolean>;

export type ShelfDecor = {
  wallpaper: ShelfPaper;
  photo: string | null;
  photoPos: PhotoPos;
  material: ShelfMaterial;
  props: ShelfProps;
};

export type LibraryDecor = { wall: WallDecor; shelf: ShelfDecor };

export const DEFAULT_WALL_DECOR: WallDecor = {
  wallpaper: 'gallery',
  photo: null,
  photoPos: DEFAULT_PHOTO_POS,
  frame: 'white',
  layout: 'grid',
  bigFrames: false,
};

/** 북엔드는 지금까지 늘 있던 모습이라 켜 둠, 화분 · 조명은 고르면 */
export const DEFAULT_SHELF_PROPS: ShelfProps = { bookend: true, plant: false, lamp: false };

export const DEFAULT_SHELF_DECOR: ShelfDecor = {
  wallpaper: 'light',
  photo: null,
  photoPos: DEFAULT_PHOTO_POS,
  material: 'oak',
  props: DEFAULT_SHELF_PROPS,
};

export const DEFAULT_LIBRARY_DECOR: LibraryDecor = {
  wall: DEFAULT_WALL_DECOR,
  shelf: DEFAULT_SHELF_DECOR,
};

export const WALL_PAPER_LABEL: Record<WallPaper, string> = {
  concrete: '콘크리트',
  gallery: '갤러리',
  brick: '벽돌',
  wood: '우드',
  cinema: '시네마',
  none: '없음',
  photo: '내 사진',
};

export const FRAME_STYLE_LABEL: Record<FrameStyle, string> = {
  white: '화이트',
  black: '블랙',
  wood: '우드',
  metal: '메탈',
  none: '없음',
};

export const WALL_LAYOUT_LABEL: Record<WallLayout, string> = {
  grid: '정렬 그리드',
  salon: '살롱 스타일',
};

export const SHELF_PAPER_LABEL: Record<ShelfPaper, string> = {
  light: '라이트',
  white: '화이트',
  sage: '세이지',
  charcoal: '차콜',
  linen: '린넨',
  none: '없음',
  photo: '내 사진',
};

export const SHELF_PROP_LABEL: Record<ShelfProp, string> = {
  bookend: '북엔드',
  plant: '화분',
  lamp: '조명',
};

export const SHELF_MATERIAL_LABEL: Record<ShelfMaterial, string> = {
  oak: '원목',
  white: '화이트',
  steel: '블랙 철제',
};

/**
 * 액자 테두리 두께 — 칸 폭에 대한 비율과 최소 px (posterWall.frameSize 인자).
 * 흰 액자는 지금까지와 같고, 메탈은 얇게, 우드는 두껍게, 없음은 포스터만.
 */
export const FRAME_BORDER: Record<FrameStyle, { ratio: number; min: number }> = {
  white: { ratio: 0.06, min: 4 },
  black: { ratio: 0.05, min: 4 },
  wood: { ratio: 0.075, min: 5 },
  metal: { ratio: 0.03, min: 3 },
  none: { ratio: 0, min: 0 },
};

const pick = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback;

const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** 지금 벽에 걸 사진 — '내 사진'을 골랐을 때만 */
export const wallPhoto = (d: WallDecor | ShelfDecor): string | null =>
  d.wallpaper === 'photo' ? d.photo : null;

const PHOTO_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/;

/** 저장된 벽지 사진 경로 — "{user_id}/{id}.jpg" 모양만 */
const photoPath = (v: unknown): string | null =>
  typeof v === 'string' && PHOTO_PATH.test(v) ? v : null;

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, max) : fallback;

/** 자리를 정하기 전에 저장한 사진은 가운데 · 원래 크기 */
const photoPos = (v: unknown): PhotoPos => {
  const o = record(v);
  return {
    x: num(o.x, 0, 100, DEFAULT_PHOTO_POS.x),
    y: num(o.y, 0, 100, DEFAULT_PHOTO_POS.y),
    zoom: num(o.zoom, 1, PHOTO_ZOOM_MAX, DEFAULT_PHOTO_POS.zoom),
  };
};

/** '내 사진'인데 사진이 없으면 기본 벽지 */
const paper = <T extends string>(
  list: readonly T[],
  v: unknown,
  photo: string | null,
  fallback: T,
): T => (v === 'photo' && !photo ? fallback : pick(list, v, fallback));

/** settings.libraryDecor 읽기 — 키가 없거나 모르는 값이면 항목마다 기본값 */
export function parseLibraryDecor(raw: unknown): LibraryDecor {
  const o = record(raw);
  const w = record(o.wall);
  const s = record(o.shelf);
  const p = record(s.props);
  const wallPhoto = photoPath(w.photo);
  const shelfPhoto = photoPath(s.photo);
  return {
    wall: {
      wallpaper: paper(WALL_PAPERS, w.wallpaper, wallPhoto, DEFAULT_WALL_DECOR.wallpaper),
      photo: wallPhoto,
      photoPos: photoPos(w.photoPos),
      frame: pick(FRAME_STYLES, w.frame, DEFAULT_WALL_DECOR.frame),
      layout: pick(WALL_LAYOUTS, w.layout, DEFAULT_WALL_DECOR.layout),
      bigFrames: bool(w.bigFrames, DEFAULT_WALL_DECOR.bigFrames),
    },
    shelf: {
      wallpaper: paper(SHELF_PAPERS, s.wallpaper, shelfPhoto, DEFAULT_SHELF_DECOR.wallpaper),
      photo: shelfPhoto,
      photoPos: photoPos(s.photoPos),
      material: pick(SHELF_MATERIALS, s.material, DEFAULT_SHELF_DECOR.material),
      // 소품 이전에 저장한 값(props 없음)은 기본 — 북엔드만
      props: {
        bookend: bool(p.bookend, DEFAULT_SHELF_PROPS.bookend),
        plant: bool(p.plant, DEFAULT_SHELF_PROPS.plant),
        lamp: bool(p.lamp, DEFAULT_SHELF_PROPS.lamp),
      },
    },
  };
}

/** 꾸미기 화면의 고친 값이 저장된 값과 다른지 — "적용" 버튼 강조 · 닫을 때 확인 */
export function decorChanged(a: LibraryDecor, b: LibraryDecor): boolean {
  return (
    a.wall.wallpaper !== b.wall.wallpaper ||
    a.wall.photo !== b.wall.photo ||
    !samePhotoPos(a.wall.photoPos, b.wall.photoPos) ||
    a.wall.frame !== b.wall.frame ||
    a.wall.layout !== b.wall.layout ||
    a.wall.bigFrames !== b.wall.bigFrames ||
    a.shelf.wallpaper !== b.shelf.wallpaper ||
    a.shelf.photo !== b.shelf.photo ||
    !samePhotoPos(a.shelf.photoPos, b.shelf.photoPos) ||
    a.shelf.material !== b.shelf.material ||
    SHELF_PROPS.some((p) => a.shelf.props[p] !== b.shelf.props[p])
  );
}

/** 새 값에서 더는 쓰지 않는 벽지 사진 — 저장한 뒤 지울 파일 */
export function droppedPhotos(before: LibraryDecor, after: LibraryDecor): string[] {
  const kept = [after.wall.photo, after.shelf.photo];
  return [...new Set([before.wall.photo, before.shelf.photo])].filter(
    (p): p is string => !!p && !kept.includes(p),
  );
}

/** 꾸미기 화면 탭 */
export type DecorTab = 'wall' | 'shelf';
export const parseDecorTab = (v: unknown): DecorTab => (v === 'shelf' ? 'shelf' : 'wall');
