/**
 * 21 서재 꾸미기 — 포스터 벽(10 · W4)과 책장(11 · W5) · 쌓아보기(12)의 벽지 · 액자 · 책장 재질.
 * profiles.settings jsonb 의 `libraryDecor` 키에 저장(기기끼리 같게). 모르는 값은 기본값으로.
 * 색·질감은 theme/tokens 의 decor 팔레트가 맡고, 여기는 선택지 · 기본값 · 읽고 쓰기만.
 *
 * PLANNING §4.5 · §4.6 의 P2 — 배치(정렬 그리드 · 살롱 스타일), 평점 높은 작품 큰 액자,
 * 책장 소품(북엔드 · 화분 · 조명). 배치 계산은 wallLayout.ts, 소품 자리는 shelf.ts.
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
  material: ShelfMaterial;
  props: ShelfProps;
};

export type LibraryDecor = { wall: WallDecor; shelf: ShelfDecor };

export const DEFAULT_WALL_DECOR: WallDecor = {
  wallpaper: 'gallery',
  frame: 'white',
  layout: 'grid',
  bigFrames: false,
};

/** 북엔드는 지금까지 늘 있던 모습이라 켜 둠, 화분 · 조명은 고르면 */
export const DEFAULT_SHELF_PROPS: ShelfProps = { bookend: true, plant: false, lamp: false };

export const DEFAULT_SHELF_DECOR: ShelfDecor = {
  wallpaper: 'light',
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

/** settings.libraryDecor 읽기 — 키가 없거나 모르는 값이면 항목마다 기본값 */
export function parseLibraryDecor(raw: unknown): LibraryDecor {
  const o = record(raw);
  const w = record(o.wall);
  const s = record(o.shelf);
  const p = record(s.props);
  return {
    wall: {
      wallpaper: pick(WALL_PAPERS, w.wallpaper, DEFAULT_WALL_DECOR.wallpaper),
      frame: pick(FRAME_STYLES, w.frame, DEFAULT_WALL_DECOR.frame),
      layout: pick(WALL_LAYOUTS, w.layout, DEFAULT_WALL_DECOR.layout),
      bigFrames: bool(w.bigFrames, DEFAULT_WALL_DECOR.bigFrames),
    },
    shelf: {
      wallpaper: pick(SHELF_PAPERS, s.wallpaper, DEFAULT_SHELF_DECOR.wallpaper),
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
    a.wall.frame !== b.wall.frame ||
    a.wall.layout !== b.wall.layout ||
    a.wall.bigFrames !== b.wall.bigFrames ||
    a.shelf.wallpaper !== b.shelf.wallpaper ||
    a.shelf.material !== b.shelf.material ||
    SHELF_PROPS.some((p) => a.shelf.props[p] !== b.shelf.props[p])
  );
}

/** 꾸미기 화면 탭 */
export type DecorTab = 'wall' | 'shelf';
export const parseDecorTab = (v: unknown): DecorTab => (v === 'shelf' ? 'shelf' : 'wall');
