/**
 * 21 서재 꾸미기 — 포스터 벽(10 · W4)과 책장(11 · W5) · 쌓아보기(12)의 벽지 · 액자 · 책장 재질.
 * profiles.settings jsonb 의 `libraryDecor` 키에 저장(기기끼리 같게). 모르는 값은 기본값으로.
 * 색·질감은 theme/tokens 의 decor 팔레트가 맡고, 여기는 선택지 · 기본값 · 읽고 쓰기만.
 *
 * PLANNING §4.5 에서 P2 인 배치(살롱 스타일) · 평점 높은 작품 큰 액자는 아직 "준비 중" —
 * 값 자리는 두되 화면에서는 고를 수 없고, 저장된 값이 있어도 그리기는 기본(정렬 그리드)으로.
 * 책장 소품(북엔드 · 화분 · 조명)도 준비 중이라 값 자체가 없음.
 */

export const WALL_PAPERS = ['concrete', 'gallery', 'brick', 'wood', 'cinema'] as const;
export type WallPaper = (typeof WALL_PAPERS)[number];

/** 흰 액자(지금까지의 기본)에 SCREENS 21 의 블랙 · 우드 · 메탈 · 없음을 더함 */
export const FRAME_STYLES = ['white', 'black', 'wood', 'metal', 'none'] as const;
export type FrameStyle = (typeof FRAME_STYLES)[number];

export const WALL_LAYOUTS = ['grid', 'salon'] as const;
export type WallLayout = (typeof WALL_LAYOUTS)[number];

export const SHELF_PAPERS = ['light', 'white', 'sage', 'charcoal', 'linen'] as const;
export type ShelfPaper = (typeof SHELF_PAPERS)[number];

export const SHELF_MATERIALS = ['oak', 'white', 'steel'] as const;
export type ShelfMaterial = (typeof SHELF_MATERIALS)[number];

export type WallDecor = {
  wallpaper: WallPaper;
  frame: FrameStyle;
  /** P2 — 준비 중 (그리기는 언제나 정렬 그리드) */
  layout: WallLayout;
  /** P2 — 준비 중 */
  bigFrames: boolean;
};

export type ShelfDecor = {
  wallpaper: ShelfPaper;
  material: ShelfMaterial;
};

export type LibraryDecor = { wall: WallDecor; shelf: ShelfDecor };

export const DEFAULT_WALL_DECOR: WallDecor = {
  wallpaper: 'gallery',
  frame: 'white',
  layout: 'grid',
  bigFrames: false,
};

export const DEFAULT_SHELF_DECOR: ShelfDecor = { wallpaper: 'light', material: 'oak' };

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

/** 아직 고를 수 없는 선택지 — 화면에 "준비 중"으로만 보임 */
export const COMING_WALL_LAYOUTS: readonly WallLayout[] = ['salon'];
export const SHELF_PROPS_COMING = ['북엔드', '화분', '조명'] as const;

const pick = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback;

const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** settings.libraryDecor 읽기 — 키가 없거나 모르는 값이면 항목마다 기본값 */
export function parseLibraryDecor(raw: unknown): LibraryDecor {
  const o = record(raw);
  const w = record(o.wall);
  const s = record(o.shelf);
  return {
    wall: {
      wallpaper: pick(WALL_PAPERS, w.wallpaper, DEFAULT_WALL_DECOR.wallpaper),
      frame: pick(FRAME_STYLES, w.frame, DEFAULT_WALL_DECOR.frame),
      layout: pick(WALL_LAYOUTS, w.layout, DEFAULT_WALL_DECOR.layout),
      bigFrames: typeof w.bigFrames === 'boolean' ? w.bigFrames : DEFAULT_WALL_DECOR.bigFrames,
    },
    shelf: {
      wallpaper: pick(SHELF_PAPERS, s.wallpaper, DEFAULT_SHELF_DECOR.wallpaper),
      material: pick(SHELF_MATERIALS, s.material, DEFAULT_SHELF_DECOR.material),
    },
  };
}

/**
 * 실제로 그릴 벽 꾸미기 — 준비 중인 배치·큰 액자는 기본으로 되돌림.
 * (다른 기기의 새 버전이 저장한 값이 있어도 이 버전은 정렬 그리드로 그림)
 */
export function effectiveWallDecor(decor: WallDecor): WallDecor {
  return {
    ...decor,
    layout: COMING_WALL_LAYOUTS.includes(decor.layout) ? DEFAULT_WALL_DECOR.layout : decor.layout,
    bigFrames: false,
  };
}

/** 꾸미기 화면의 고친 값이 저장된 값과 다른지 — "적용" 버튼 강조 · 닫을 때 확인 */
export function decorChanged(a: LibraryDecor, b: LibraryDecor): boolean {
  return (
    a.wall.wallpaper !== b.wall.wallpaper ||
    a.wall.frame !== b.wall.frame ||
    a.wall.layout !== b.wall.layout ||
    a.wall.bigFrames !== b.wall.bigFrames ||
    a.shelf.wallpaper !== b.shelf.wallpaper ||
    a.shelf.material !== b.shelf.material
  );
}

/** 꾸미기 화면 탭 */
export type DecorTab = 'wall' | 'shelf';
export const parseDecorTab = (v: unknown): DecorTab => (v === 'shelf' ? 'shelf' : 'wall');
