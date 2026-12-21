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
  onOverlay: '#FFFFFF', // overlay · 어두운 장면(랜딩 히어로) 위 글자 · 로딩 표시
  onOverlaySoft: 'rgba(255,255,255,0.78)', // 같은 자리의 보조 글자
  scrim: 'rgba(250,250,250,0.8)', // 흐린 표지 히어로 위에 덮는 배경색 면 — 글자가 표지에 묻히지 않게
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
  onOverlay: '#FFFFFF',
  onOverlaySoft: 'rgba(255,255,255,0.78)',
  scrim: 'rgba(18,18,20,0.78)',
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
  plaque: 2, // 서재 연도 명패 · 개수처럼 벽에 붙은 작은 판
  pill: 999,
} as const;

/** 색이 제각각인 면(문장 카드 테마 등) 위에서도 같은 세기로 보이는 hover 바탕 */
export const tint = { hover: 'rgba(127,127,127,0.18)' } as const;

/** 본문 위로 뜨는 면(검색 미리보기 패널 등)의 그림자 — 라이트 전용, 다크는 면 · 선으로 높이를 표현 */
export const shadow = { popover: '0 12px 32px rgba(0,0,0,0.14)' } as const;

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
  /** 홈 오늘의 문장 띠처럼 화면 폭을 다 쓰는 큰 문장 */
  quoteLarge: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 44 },
  /** 웹 페이지 제목 · 작품/작가/인물 상세 제목 */
  pageTitle: { fontFamily: fonts.sansBold, fontSize: 28, lineHeight: 36 },
  /** 통계 요약처럼 숫자 하나가 주인공인 자리 */
  figure: { fontFamily: fonts.sansBold, fontSize: 32, lineHeight: 40 },
  /** 랜딩처럼 화면에서 가장 먼저 읽히는 큰 명조 한 줄 — 좁은 화면 */
  display: { fontFamily: fonts.serifBold, fontSize: 34, lineHeight: 46, letterSpacing: -0.6 },
  /** 같은 자리, 넓은 화면 */
  displayWide: { fontFamily: fonts.serifBold, fontSize: 52, lineHeight: 66, letterSpacing: -1 },
} as const;

export type TypographyVariant = keyof typeof typography;

/** 날짜 · 개수 · 평점처럼 위아래로 줄을 맞춰 읽는 숫자 — 자릿수 폭을 같게 */
export const numeric = { fontVariant: ['tabular-nums'] } as const;

/**
 * 입력 칸 글자. text 16 은 iOS 웹이 입력 칸을 누를 때 화면을 확대하지 않는 최소 크기.
 * 한 줄 입력은 행간을 두지 않음(네이티브 TextInput 에서 글자가 어긋남) — 여러 줄 입력만 22 를 더함.
 */
export const field = {
  text: { fontFamily: fonts.sans, fontSize: 16 },
  /** 리뷰 · 문장 편집 본문 — 오래 읽고 쓰는 긴 글 */
  editor: { fontFamily: fonts.serif, fontSize: 18, lineHeight: 30 },
  /** 목표 · 진행처럼 숫자 하나를 적는 칸 */
  number: { fontFamily: fonts.sansMedium, fontSize: 20 },
} as const;
