/**
 * 디자인 토큰 — SCREENS.md §1 기준.
 * 라이트·다크 모두 2026-12-04 디자인 검토(WCAG 대비 계산) 반영본. 괄호 안 숫자는 대비비.
 */

export type ColorScheme = 'light' | 'dark';

const light = {
  background: '#FAFAFA',
  card: '#FFFFFF',
  surface: '#F0F1F3', // 보조 면
  elevated: '#FFFFFF', // 보조 면 위에 올라오는 면 (Segmented 선택 칸 등)
  border: '#E6E7EA', // 장식용 구분선
  borderStrong: '#8E9096', // 정보를 전달하는 선: 빈 날짜 원·오늘 링·입력창 (배경 3.19)
  text: '#1A1A1A',
  textSecondary: '#5F5F5F', // 흰 배경 대비 4.5:1 이상
  textDisabled: '#707278', // card 4.81 / background 4.61 (기존 2.46)

  movie: '#4A5A6E', // 슬레이트
  onMovie: '#FFFFFF',
  book: '#B49B7E', // 샌드
  bookText: '#7A6450', // 책 색을 글자로 쓸 때
  onBook: '#1A1A1A',

  primary: '#1A1A1A',
  onPrimary: '#FFFFFF',
  danger: '#C0392B',
  onDanger: '#FFFFFF',
  star: '#BF8412', // card 3.22 — 채운 별도 그래픽 3:1 (기존 #E3A93B 2.10)
  starEmpty: '#B8BABF', // card 1.94, star 와 1.66 + 색상 차 (기존 1.40)
  overlay: 'rgba(0,0,0,0.6)', // 흰 표지 최악 경우 흰 글자 5.74, 85% 흰 글자 4.69 (기존 0.45 → 3.36)
} as const;

export type Palette = { [K in keyof typeof light]: string };

/**
 * 다크: 순검정 대신 #121214(살짝 차가운 중립 회색, iOS 시스템 다크와 같은 결).
 * 영화·책 색은 밝기 차(1.85)를 남겨 색약 사용자도 구분되게 함. 위에 올리는 글자는 둘 다 어두운 색.
 * 다크에서는 그림자 대신 elevated 면·선으로 높이를 표현.
 */
const dark: Palette = {
  background: '#121214',
  card: '#1C1C1F',
  surface: '#2A2B30', // card 대비 1.20
  elevated: '#333439', // surface 대비 1.20 — 선택 칸이 트랙보다 밝아야 떠 보임
  border: '#38393F', // card 대비 1.48
  borderStrong: '#5E6168', // background 대비 3.02
  text: '#ECECEE',
  textSecondary: '#A6A8AE',
  textDisabled: '#7A7D84', // card 4.12 / background 4.54

  movie: '#7A8CA3', // onMovie 5.44, card 위 4.94
  onMovie: '#121214',
  book: '#D2BB9C', // onBook 10.09
  bookText: '#D8C2A5',
  onBook: '#121214',

  primary: '#ECECEE',
  onPrimary: '#121214',
  danger: '#E5675A',
  onDanger: '#121214', // 흰 글자는 3.27로 미달
  star: '#E8B455',
  starEmpty: '#55575E', // card 2.36, star 와 3.81
  overlay: 'rgba(0,0,0,0.55)', // 0.55가 textSecondary 4.5 를 지키는 하한
};

export const palettes: Record<ColorScheme, Palette> = { light, dark };

/** 공통 장르 12개 (IMPLEMENTATION §1 #7) — 라이트 기준 */
export const genreColors = {
  drama: '#B88A78',
  romance: '#C793A2',
  mystery: '#706893',
  thriller: '#5A4752',
  sf: '#528F99',
  animation: '#C2A667',
  action: '#AD6963',
  essay: '#8BA185',
  novel: '#7891B6',
  humanities: '#A28B63',
  history: '#8E7565',
  etc: '#C9CBD0',
} as const;

export type GenreId = keyof typeof genreColors;

/** 다크에서 덮어쓰는 장르색 — 나머지 9색은 다크 카드 위 4.0~7.2라 공용 */
export const genreColorsDark: Record<GenreId, string> = {
  ...genreColors,
  thriller: '#84637A', // card 3.28 (공용 1.99)
  mystery: '#8379A8', // card 4.26 (공용 3.31)
  etc: '#80838A', // card 4.48 (공용 10.47 — 너무 튀어서 낮춤)
};

export const genrePalettes: Record<ColorScheme, Record<GenreId, string>> = {
  light: genreColors,
  dark: genreColorsDark,
};

/**
 * 책장 (11 · W5) — 벽 · 선반 · 명패 · 북엔드. 책등 색은 책마다(domain/shelf).
 * 라이트 벽은 SCREENS W5 #EFEAE2. 다크는 같은 결의 어두운 벽 + 어두운 원목.
 * 글자 대비: 라이트 textSecondary(#5F5F5F)/벽 5.3, 다크 textSecondary(#A6A8AE)/벽 7.2, 명패 글자/명패 10 이상.
 */
export type ShelfPalette = {
  wall: string;
  /** 선반 윗면 */
  boardTop: string;
  /** 선반 앞면 */
  boardFront: string;
  /** 책 아래 그림자 · 선반 밑 그림자 */
  shadow: string;
  plaque: string;
  onPlaque: string;
  bookend: string;
  /** 읽는 중 책갈피 */
  ribbon: string;
  /** 벽 위 보조 글자 (권수 · 끝 문구) */
  muted: string;
};

export const shelfPalettes: Record<ColorScheme, ShelfPalette> = {
  light: {
    wall: '#EFEAE2',
    boardTop: '#C9A378',
    boardFront: '#A47B52',
    shadow: 'rgba(60,40,20,0.18)',
    plaque: '#3B332C',
    onPlaque: '#F1E7D6',
    bookend: '#5E6168',
    ribbon: '#C0392B',
    muted: '#5F5F5F',
  },
  dark: {
    wall: '#24211E',
    boardTop: '#7A5C40',
    boardFront: '#5C4430',
    shadow: 'rgba(0,0,0,0.45)',
    plaque: '#EDE3D2',
    onPlaque: '#24211E',
    bookend: '#A6A8AE',
    ribbon: '#E5675A',
    muted: '#A6A8AE',
  },
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  card: 12,
  button: 10,
  sheet: 16,
  cover: 4,
  pill: 999,
} as const;

/** 최소 터치 영역 */
export const hitSize = 44;

export const fonts = {
  sans: 'NotoSansKR_400Regular',
  sansMedium: 'NotoSansKR_500Medium',
  sansBold: 'NotoSansKR_700Bold',
  serif: 'NotoSerifKR_400Regular',
  serifBold: 'NotoSerifKR_700Bold',
} as const;

export const typography = {
  title: { fontFamily: fonts.sansBold, fontSize: 22, lineHeight: 30 },
  heading: { fontFamily: fonts.sansBold, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18 },
  small: { fontFamily: fonts.sansMedium, fontSize: 11, lineHeight: 14 },
  quote: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 28 },
} as const;

export type TypographyVariant = keyof typeof typography;

/**
 * 포스터 벽 (10 · W4) — 벽 · 조명 · 흰 액자 · 명패 · 스티커.
 * 벽 꾸미기(21: 콘크리트·갤러리·벽돌·우드·시네마)는 다음 단계 — 테마를 여기에 더하고
 * 화면은 `wallPalette(theme, scheme)` 로만 고르므로 화면 코드는 그대로 둠.
 * 라이트 벽은 SCREENS W4 #D6D3CE.
 * 글자 대비: 라이트 muted(#4A4743)/벽 6.2, 다크 muted(#A6A8AE)/벽 7.1, 명패 글자/명패 10 이상,
 * 스티커 글자(#1A1A1A)/스티커(#F2C94C) 11.
 */
export type WallPalette = {
  wall: string;
  /** 벽 질감 — 벽 위에 덧그리는 CSS 그라데이션(backgroundImage). 없으면 민무늬 */
  texture: string | null;
  /** 위쪽 조명 — 줄마다 액자 위로 번지는 빛 (투명도 포함) */
  light: string;
  frame: string;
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
};

/** 지금은 기본 벽 하나 — 21 꾸미기에서 'concrete' | 'brick' | 'wood' | 'cinema' 를 더함 */
export type WallTheme = 'gallery';

export const DEFAULT_WALL_THEME: WallTheme = 'gallery';

export const posterWallPalettes: Record<WallTheme, Record<ColorScheme, WallPalette>> = {
  gallery: {
    light: {
      wall: '#D6D3CE',
      texture: null,
      light: 'rgba(255,248,232,0.75)',
      frame: '#FFFFFF',
      frameEdge: 'rgba(0,0,0,0.08)',
      shadow: 'rgba(30,25,20,0.28)',
      plaque: '#2E2A26',
      onPlaque: '#EFE9DF',
      sticker: '#F2C94C',
      onSticker: '#1A1A1A',
      muted: '#4A4743',
    },
    dark: {
      wall: '#1E1D1B',
      texture: null,
      light: 'rgba(255,236,200,0.10)',
      frame: '#ECE8E1',
      frameEdge: 'rgba(255,255,255,0.06)',
      shadow: 'rgba(0,0,0,0.6)',
      plaque: '#E6DED0',
      onPlaque: '#1E1D1B',
      sticker: '#E8C25A',
      onSticker: '#1A1A1A',
      muted: '#A6A8AE',
    },
  },
};

export const wallPalette = (theme: WallTheme, scheme: ColorScheme): WallPalette =>
  posterWallPalettes[theme][scheme];
