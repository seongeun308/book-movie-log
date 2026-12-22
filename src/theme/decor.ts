/**
 * 서재 꾸미기(21) 팔레트 — 포스터 벽(10 · W4)의 벽지 · 액자, 책장(11 · W5) · 쌓아보기(12)의 벽지 · 재질.
 * 실사 질감 이미지 대신 CSS 그라데이션(backgroundImage · backgroundSize, RN 0.8x 와 웹 공통)으로 그림.
 * 벽돌만은 줄 단위 View(WallBackdrop) — 줄마다 어긋난 이음매는 그라데이션 한 겹으로 못 그려서.
 *
 * 다크 모드: 벽지마다 어두운 변형을 둠. 글자 대비(보조 글자/벽, 명패 글자/명패)는 4.5 이상으로 맞춤.
 * 어두운 벽지(시네마 · 차콜)는 라이트 모드에서도 어두우므로 글자를 밝게.
 */
import type { FrameStyle, ShelfMaterial, ShelfPaper, WallPaper } from '@/domain/decor';

import { palettes, type ColorScheme } from './tokens';

/** 벽 질감 한 겹 — CSS backgroundImage 한 개와 그 크기 · 위치 */
export type BackdropLayer = { image: string; size?: string; position?: string };

export type Backdrop = {
  color: string;
  layers: readonly BackdropLayer[];
  /** 벽돌 — 줄마다 반 장씩 어긋난 이음매 (WallBackdrop 이 줄 View 로 그림) */
  bricks?: { mortar: string; width: number; height: number; joint: number };
};

// ───────────────────────── 포스터 벽 ─────────────────────────

export type WallPalette = {
  /** 벽 바탕색 — 아래 가장자리 흐림 · 다른 면과 이어지는 색 */
  wall: string;
  backdrop: Backdrop;
  /** 위쪽 조명 — 줄마다 액자 위로 번지는 빛 (투명도 포함) */
  light: string;
  frame: string;
  /** 액자 면 질감 (나뭇결 · 금속 광) — 없으면 단색 */
  frameImage: string | null;
  /** 액자 테두리 가는 선 */
  frameEdge: string;
  /** 액자 그림자 */
  shadow: string;
  plaque: string;
  onPlaque: string;
  sticker: string;
  onSticker: string;
  /** 벽 위 보조 글자 (편수 · 끝 문구) */
  muted: string;
  /** 벽 위 글자 뒤 바탕 — 어떤 사진 위에서도 읽히게 (내 사진 벽지만) */
  labelBack?: string;
};

type WallBase = Omit<WallPalette, 'frame' | 'frameImage' | 'frameEdge' | 'sticker' | 'onSticker'>;
type FrameLook = Pick<WallPalette, 'frame' | 'frameImage' | 'frameEdge'>;

const concreteLayers = (seam: string, hole: string, lightSpot: string, darkSpot: string) => [
  // 거푸집 자국 — 가로 · 세로 이음선과 모서리 구멍
  { image: `linear-gradient(to bottom, transparent 98.6%, ${seam} 98.6%)`, size: '280px 140px' },
  { image: `linear-gradient(to right, transparent 99.4%, ${seam} 99.4%)`, size: '280px 140px' },
  {
    image: `radial-gradient(circle at 8% 14%, ${hole} 0px, ${hole} 2.5px, transparent 3.5px)`,
    size: '140px 140px',
  },
  // 얼룩 — 크기가 다른 두 겹이라 반복이 덜 보임
  {
    image: `radial-gradient(ellipse at 30% 40%, ${lightSpot}, transparent 60%)`,
    size: '340px 260px',
  },
  {
    image: `radial-gradient(ellipse at 70% 60%, ${darkSpot}, transparent 55%)`,
    size: '230px 190px',
  },
];

const woodLayers = (line: string, hi: string, lo: string) => [
  // 세로 판재 이음 · 판마다 다른 결 · 판 세 장마다 다른 톤
  {
    image: `linear-gradient(to right, ${line} 0%, ${line} 1.5%, transparent 1.5%)`,
    size: '72px 100%',
  },
  {
    image: `linear-gradient(to right, ${hi} 0%, ${lo} 23%, ${hi} 47%, ${lo} 71%, ${hi} 100%)`,
    size: '72px 100%',
  },
  {
    image: `linear-gradient(to right, ${lo} 0%, ${lo} 33.3%, transparent 33.3%, transparent 66.6%, ${hi} 66.6%, ${hi} 100%)`,
    size: '216px 100%',
  },
];

const curtainLayers = (fold: string, sheen: string, top: string) => [
  // 벨벳 주름 + 위쪽 어둠
  {
    image: `linear-gradient(to right, ${fold} 0%, ${sheen} 45%, ${fold} 100%)`,
    size: '44px 100%',
  },
  { image: `linear-gradient(to bottom, ${top} 0%, transparent 35%)` },
];

/** 벽지 없음 — 화면 바탕 · 글자색 그대로 (포스터 벽 · 책장 공통). 그림자만 흰 바탕에 맞춰 옅게 */
const bareWall = (scheme: ColorScheme) => {
  const c = palettes[scheme];
  return {
    wall: c.background,
    backdrop: { color: c.background, layers: [] },
    shadow: scheme === 'light' ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.6)',
    plaque: c.text,
    onPlaque: c.background,
    muted: c.textSecondary,
  };
};

/** 내 사진 — 사진을 못 받아도 화면 바탕으로 보이게, 글자는 진하게 + 바탕을 깔아 사진 밝기와 상관없이 읽힘 */
const photoWall = (scheme: ColorScheme) => {
  const c = palettes[scheme];
  return {
    ...bareWall(scheme),
    shadow: scheme === 'light' ? 'rgba(0,0,0,0.32)' : 'rgba(0,0,0,0.6)',
    muted: c.text,
    labelBack: `${c.background}E6`,
  };
};

/** 벽 위 보조 글자 — 색과, 사진 벽지면 뒤에 까는 바탕 */
export const wallLabel = (p: { muted: string; labelBack?: string }) => ({
  color: p.muted,
  ...(p.labelBack
    ? {
        backgroundColor: p.labelBack,
        paddingHorizontal: 8,
        borderRadius: 4,
        overflow: 'hidden' as const,
      }
    : null),
});

const wallBases: Record<WallPaper, Record<ColorScheme, WallBase>> = {
  gallery: {
    light: {
      wall: '#D6D3CE',
      backdrop: {
        color: '#D6D3CE',
        layers: [
          { image: 'linear-gradient(to bottom, rgba(255,255,255,0.18) 0%, transparent 40%)' },
        ],
      },
      light: 'rgba(255,248,232,0.75)',
      shadow: 'rgba(30,25,20,0.28)',
      plaque: '#2E2A26',
      onPlaque: '#EFE9DF',
      muted: '#4A4743', // 벽 6.2
    },
    dark: {
      wall: '#1E1D1B',
      backdrop: { color: '#1E1D1B', layers: [] },
      light: 'rgba(255,236,200,0.10)',
      shadow: 'rgba(0,0,0,0.6)',
      plaque: '#E6DED0',
      onPlaque: '#1E1D1B',
      muted: '#A6A8AE', // 벽 7.1
    },
  },
  concrete: {
    light: {
      wall: '#B7B4AF',
      backdrop: {
        color: '#B7B4AF',
        layers: concreteLayers(
          'rgba(0,0,0,0.10)',
          'rgba(0,0,0,0.22)',
          'rgba(255,255,255,0.12)',
          'rgba(0,0,0,0.06)',
        ),
      },
      light: 'rgba(255,250,240,0.55)',
      shadow: 'rgba(20,20,20,0.32)',
      plaque: '#2B2B2B',
      onPlaque: '#E9E7E3',
      muted: '#333230', // 벽 6.6
    },
    dark: {
      wall: '#2A2A29',
      backdrop: {
        color: '#2A2A29',
        layers: concreteLayers(
          'rgba(0,0,0,0.35)',
          'rgba(0,0,0,0.5)',
          'rgba(255,255,255,0.04)',
          'rgba(0,0,0,0.18)',
        ),
      },
      light: 'rgba(255,240,215,0.08)',
      shadow: 'rgba(0,0,0,0.6)',
      plaque: '#DAD7D1',
      onPlaque: '#232322',
      muted: '#AEB0B4', // 벽 6.9
    },
  },
  brick: {
    light: {
      wall: '#96523B',
      backdrop: {
        color: '#96523B',
        layers: [],
        bricks: { mortar: '#CDBFB0', width: 52, height: 20, joint: 2 },
      },
      light: 'rgba(255,236,210,0.35)',
      shadow: 'rgba(30,10,5,0.45)',
      plaque: '#2A1F1A',
      onPlaque: '#F2E6DA',
      muted: '#F6ECE3', // 벽 4.8
    },
    dark: {
      wall: '#3D241D',
      backdrop: {
        color: '#3D241D',
        layers: [],
        bricks: { mortar: '#24201E', width: 52, height: 20, joint: 2 },
      },
      light: 'rgba(255,220,180,0.08)',
      shadow: 'rgba(0,0,0,0.65)',
      plaque: '#E6D8C8',
      onPlaque: '#2A1A15',
      muted: '#D6C3B6', // 벽 8.6
    },
  },
  wood: {
    light: {
      wall: '#B38A63',
      backdrop: {
        color: '#B38A63',
        layers: woodLayers('rgba(50,30,12,0.30)', 'rgba(255,255,255,0.06)', 'rgba(0,0,0,0.06)'),
      },
      light: 'rgba(255,240,210,0.5)',
      shadow: 'rgba(40,20,5,0.4)',
      plaque: '#2A1E14',
      onPlaque: '#F1E5D3',
      muted: '#1F1712', // 벽 5.7
    },
    dark: {
      wall: '#3A2A1E',
      backdrop: {
        color: '#3A2A1E',
        layers: woodLayers('rgba(0,0,0,0.4)', 'rgba(255,255,255,0.03)', 'rgba(0,0,0,0.12)'),
      },
      light: 'rgba(255,225,180,0.08)',
      shadow: 'rgba(0,0,0,0.6)',
      plaque: '#E8DAC5',
      onPlaque: '#2A1E14',
      muted: '#D9C9B5', // 벽 8.7
    },
  },
  cinema: {
    light: {
      wall: '#3A1B1F',
      backdrop: {
        color: '#3A1B1F',
        layers: curtainLayers('rgba(0,0,0,0.32)', 'rgba(255,255,255,0.06)', 'rgba(0,0,0,0.35)'),
      },
      // 스포트라이트 — 어두운 벽이라 더 진하게
      light: 'rgba(255,214,160,0.28)',
      shadow: 'rgba(0,0,0,0.6)',
      plaque: '#C9A45C',
      onPlaque: '#22100F',
      muted: '#E7D3CF', // 벽 11
    },
    dark: {
      wall: '#22100F',
      backdrop: {
        color: '#22100F',
        layers: curtainLayers('rgba(0,0,0,0.4)', 'rgba(255,255,255,0.04)', 'rgba(0,0,0,0.4)'),
      },
      light: 'rgba(255,214,160,0.16)',
      shadow: 'rgba(0,0,0,0.7)',
      plaque: '#C9A45C',
      onPlaque: '#22100F',
      muted: '#D8C4C0', // 벽 11
    },
  },
  none: {
    light: { ...bareWall('light'), light: 'transparent' },
    dark: { ...bareWall('dark'), light: 'transparent' },
  },
  photo: {
    light: { ...photoWall('light'), light: 'transparent' },
    dark: { ...photoWall('dark'), light: 'transparent' },
  },
};

const frameLooks: Record<FrameStyle, Record<ColorScheme, FrameLook>> = {
  white: {
    light: { frame: '#FFFFFF', frameImage: null, frameEdge: 'rgba(0,0,0,0.08)' },
    dark: { frame: '#ECE8E1', frameImage: null, frameEdge: 'rgba(255,255,255,0.06)' },
  },
  black: {
    light: {
      frame: '#1C1C1C',
      frameImage: 'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0) 40%)',
      frameEdge: 'rgba(0,0,0,0.4)',
    },
    dark: {
      frame: '#0E0E0E',
      frameImage: 'linear-gradient(135deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 40%)',
      frameEdge: 'rgba(255,255,255,0.14)',
    },
  },
  wood: {
    light: {
      frame: '#8A5A35',
      frameImage:
        'linear-gradient(90deg, rgba(255,255,255,0.10) 0%, rgba(0,0,0,0.12) 30%, rgba(255,255,255,0.06) 55%, rgba(0,0,0,0.10) 80%, rgba(255,255,255,0.08) 100%)',
      frameEdge: 'rgba(40,20,5,0.4)',
    },
    dark: {
      frame: '#6B4428',
      frameImage:
        'linear-gradient(90deg, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.14) 30%, rgba(255,255,255,0.04) 55%, rgba(0,0,0,0.12) 80%, rgba(255,255,255,0.05) 100%)',
      frameEdge: 'rgba(0,0,0,0.5)',
    },
  },
  metal: {
    light: {
      frame: '#A9ACB0',
      frameImage: 'linear-gradient(135deg, #E2E4E7 0%, #9EA1A6 35%, #E8EAEC 55%, #8E9196 100%)',
      frameEdge: 'rgba(0,0,0,0.25)',
    },
    dark: {
      frame: '#85888D',
      frameImage: 'linear-gradient(135deg, #B9BCC0 0%, #74777C 35%, #C2C5C9 55%, #66696E 100%)',
      frameEdge: 'rgba(0,0,0,0.5)',
    },
  },
  none: {
    light: { frame: 'transparent', frameImage: null, frameEdge: 'transparent' },
    dark: { frame: 'transparent', frameImage: null, frameEdge: 'transparent' },
  },
};

const stickers: Record<ColorScheme, Pick<WallPalette, 'sticker' | 'onSticker'>> = {
  light: { sticker: '#F2C94C', onSticker: '#1A1A1A' }, // 11
  dark: { sticker: '#E8C25A', onSticker: '#1A1A1A' },
};

export function wallPalette(
  wallpaper: WallPaper,
  frame: FrameStyle,
  scheme: ColorScheme,
): WallPalette {
  return { ...wallBases[wallpaper][scheme], ...frameLooks[frame][scheme], ...stickers[scheme] };
}

// ───────────────────────── 책장 · 쌓아보기 ─────────────────────────

export type ShelfPalette = {
  wall: string;
  backdrop: Backdrop;
  /** 선반 윗면 */
  boardTop: string;
  /** 선반 앞면 (쌓아보기 바닥 선도 이 색) */
  boardFront: string;
  /** 선반 면 질감 (나뭇결 · 철판 광) */
  boardImage: string | null;
  /** 책 아래 그림자 · 선반 밑 그림자 */
  shadow: string;
  plaque: string;
  onPlaque: string;
  bookend: string;
  /** 읽는 중 책갈피 */
  ribbon: string;
  /** 벽 위 보조 글자 (권수 · 끝 문구) */
  muted: string;
  labelBack?: string;
  /** 소품 — 화분 · 조명 (꾸미기 21) */
  prop: PropColors;
};

export type PropColors = {
  pot: string;
  potRim: string;
  leaf: string;
  leafDark: string;
  lampShade: string;
  lampMetal: string;
  /** 조명 아래로 번지는 빛 (투명도 포함) */
  lampGlow: string;
};

/** 소품 색 — 벽지 · 재질과 상관없이 라이트/다크만 (테라코타 화분 · 세이지 잎 · 황동 조명) */
const propColors: Record<ColorScheme, PropColors> = {
  light: {
    pot: '#B5654A',
    potRim: '#C97B5F',
    leaf: '#6F8F5E',
    leafDark: '#4E6B43',
    lampShade: '#2F3A33',
    lampMetal: '#B08D57',
    lampGlow: 'rgba(255,214,140,0.55)',
  },
  dark: {
    pot: '#A35C44',
    potRim: '#B86F55',
    leaf: '#7FA06C',
    leafDark: '#5B7B4F',
    lampShade: '#4C5A50',
    lampMetal: '#C9A66B',
    lampGlow: 'rgba(255,200,110,0.35)',
  },
};

type ShelfWall = Pick<
  ShelfPalette,
  'wall' | 'backdrop' | 'shadow' | 'plaque' | 'onPlaque' | 'muted'
>;
type Material = Pick<ShelfPalette, 'boardTop' | 'boardFront' | 'boardImage' | 'bookend'>;

const plain = (color: string): Backdrop => ({ color, layers: [] });

const linenLayers = (thread: string) => [
  { image: `linear-gradient(to bottom, ${thread} 50%, transparent 50%)`, size: '100% 3px' },
  { image: `linear-gradient(to right, ${thread} 50%, transparent 50%)`, size: '3px 100%' },
];

const panelLayers = (line: string) => [
  {
    image: `linear-gradient(to right, ${line} 0%, ${line} 0.6%, transparent 0.6%)`,
    size: '160px 100%',
  },
];

const shelfWalls: Record<ShelfPaper, Record<ColorScheme, ShelfWall>> = {
  // SCREENS W5 #EFEAE2 — 지금까지의 책장 벽
  light: {
    light: {
      wall: '#EFEAE2',
      backdrop: plain('#EFEAE2'),
      shadow: 'rgba(60,40,20,0.18)',
      plaque: '#3B332C',
      onPlaque: '#F1E7D6',
      muted: '#5F5F5F', // 벽 5.3
    },
    dark: {
      wall: '#24211E',
      backdrop: plain('#24211E'),
      shadow: 'rgba(0,0,0,0.45)',
      plaque: '#EDE3D2',
      onPlaque: '#24211E',
      muted: '#A6A8AE', // 벽 7.2
    },
  },
  white: {
    light: {
      wall: '#F8F7F4',
      backdrop: { color: '#F8F7F4', layers: panelLayers('rgba(0,0,0,0.035)') },
      shadow: 'rgba(40,40,40,0.14)',
      plaque: '#2F2F2F',
      onPlaque: '#F4F2EE',
      muted: '#5F5F5F', // 벽 6.1
    },
    dark: {
      wall: '#2A2A2C',
      backdrop: { color: '#2A2A2C', layers: panelLayers('rgba(255,255,255,0.03)') },
      shadow: 'rgba(0,0,0,0.45)',
      plaque: '#ECECEE',
      onPlaque: '#2A2A2C',
      muted: '#B0B2B8', // 벽 6.9
    },
  },
  sage: {
    light: {
      wall: '#C8D0BE',
      backdrop: plain('#C8D0BE'),
      shadow: 'rgba(30,40,20,0.2)',
      plaque: '#2F362B',
      onPlaque: '#E9EEE3',
      muted: '#434B3E', // 벽 5.6
    },
    dark: {
      wall: '#262B24',
      backdrop: plain('#262B24'),
      shadow: 'rgba(0,0,0,0.5)',
      plaque: '#DCE3D3',
      onPlaque: '#262B24',
      muted: '#AEB8A6', // 벽 7.0
    },
  },
  charcoal: {
    light: {
      wall: '#3B3D40',
      backdrop: plain('#3B3D40'),
      shadow: 'rgba(0,0,0,0.4)',
      plaque: '#E9E4DA',
      onPlaque: '#2B2C2E',
      muted: '#C9CBCF', // 벽 6.6
    },
    dark: {
      wall: '#1B1C1E',
      backdrop: plain('#1B1C1E'),
      shadow: 'rgba(0,0,0,0.55)',
      plaque: '#E2DDD3',
      onPlaque: '#1B1C1E',
      muted: '#A6A8AE', // 벽 7.6
    },
  },
  linen: {
    light: {
      wall: '#E7DFD0',
      backdrop: { color: '#E7DFD0', layers: linenLayers('rgba(120,100,70,0.06)') },
      shadow: 'rgba(60,40,20,0.18)',
      plaque: '#3D352A',
      onPlaque: '#F2EBDF',
      muted: '#574F44', // 벽 6.1
    },
    dark: {
      wall: '#2B2722',
      backdrop: { color: '#2B2722', layers: linenLayers('rgba(255,255,255,0.025)') },
      shadow: 'rgba(0,0,0,0.5)',
      plaque: '#E8DFD0',
      onPlaque: '#2B2722',
      muted: '#B5AB9C', // 벽 6.9
    },
  },
  none: { light: bareWall('light'), dark: bareWall('dark') },
  photo: { light: photoWall('light'), dark: photoWall('dark') },
};

const OAK_GRAIN = (hi: string, lo: string) =>
  `linear-gradient(to right, ${hi} 0%, ${lo} 18%, ${hi} 41%, ${lo} 63%, ${hi} 82%, ${lo} 100%)`;

const materials: Record<ShelfMaterial, Record<ColorScheme, Material>> = {
  oak: {
    light: {
      boardTop: '#C9A378',
      boardFront: '#A47B52',
      boardImage: OAK_GRAIN('rgba(255,255,255,0.07)', 'rgba(0,0,0,0.07)'),
      bookend: '#5E6168',
    },
    dark: {
      boardTop: '#7A5C40',
      boardFront: '#5C4430',
      boardImage: OAK_GRAIN('rgba(255,255,255,0.04)', 'rgba(0,0,0,0.10)'),
      bookend: '#A6A8AE',
    },
  },
  white: {
    light: {
      boardTop: '#F4F2EE',
      boardFront: '#D9D4CA',
      boardImage: 'linear-gradient(to bottom, rgba(255,255,255,0.5) 0%, rgba(0,0,0,0.04) 100%)',
      bookend: '#8E9096',
    },
    dark: {
      boardTop: '#BEB9B0',
      boardFront: '#99948B',
      boardImage: 'linear-gradient(to bottom, rgba(255,255,255,0.2) 0%, rgba(0,0,0,0.06) 100%)',
      bookend: '#D6D7DB',
    },
  },
  steel: {
    light: {
      boardTop: '#4A4C50',
      boardFront: '#2C2D30',
      boardImage: 'linear-gradient(to bottom, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 35%)',
      // 차콜 벽에서도 보이게 선반보다 한 단계 밝게
      bookend: '#5A5D63',
    },
    dark: {
      boardTop: '#5A5C61',
      boardFront: '#3A3C40',
      boardImage: 'linear-gradient(to bottom, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 35%)',
      bookend: '#8E9096',
    },
  },
};

const ribbons: Record<ColorScheme, string> = { light: '#C0392B', dark: '#E5675A' };

export function shelfPalette(
  wallpaper: ShelfPaper,
  material: ShelfMaterial,
  scheme: ColorScheme,
): ShelfPalette {
  return {
    ...shelfWalls[wallpaper][scheme],
    ...materials[material][scheme],
    ribbon: ribbons[scheme],
    prop: propColors[scheme],
  };
}

/** 미리보기 칸 — 벽지 견본 색 (선택지 동그라미) */
export const wallSwatch = (w: WallPaper, scheme: ColorScheme): Backdrop =>
  wallBases[w][scheme].backdrop;
export const shelfSwatch = (w: ShelfPaper, scheme: ColorScheme): Backdrop =>
  shelfWalls[w][scheme].backdrop;
export const frameSwatch = (f: FrameStyle, scheme: ColorScheme): FrameLook => frameLooks[f][scheme];
export const materialSwatch = (m: ShelfMaterial, scheme: ColorScheme): Material =>
  materials[m][scheme];
