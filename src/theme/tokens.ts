/**
 * 디자인 토큰 — SCREENS.md §1 기준.
 * 2026-12-21 색표: 흰 바탕(리디처럼 순백, 카드는 선으로 나눔) + 자연 톤 포인트(숲 초록 · 청회색 영화 · 세이지 책 · 체리). 괄호 안 숫자는 WCAG 대비비.
 */

export type ColorScheme = 'light' | 'dark';

const light = {
  background: '#FFFFFF', // 순백 — 카드와 같은 색이라 카드 · 패널은 border 선으로 나눔
  page: '#FFFFFF', // 페이지 맨 밑 바탕 — background 와 같은 색. 웹에 눈이 오는 동안만 투명 (ThemeProvider)
  card: '#FFFFFF',
  surface: '#EFEFEC', // 보조 면 — 카드 안 회색 버튼 · 입력 칸
  tint: '#F6F6F3', // 테두리 없이 구역을 나누는 아주 옅은 면 — 위 글자 대비는 background 와 거의 같음
  elevated: '#FFFFFF', // 보조 면 위에 올라오는 면 (Segmented 선택 칸 등)
  border: '#E6E6E2', // 장식용 구분선 (hairline) — 면으로 나누고 선은 아낌
  borderStrong: '#808582', // 정보를 전달하는 선: 빈 날짜 원·오늘 링·입력창 (background 3.5)
  text: '#1B1D1C', // background 15.8
  textSecondary: '#5E6462', // background 5.63
  textDisabled: '#6A6F6D', // card 5.11 / background 4.77 / surface 4.44

  movie: '#3B5A6B', // 청회색 (라벤더 들판 그늘) — onMovie 7.34
  onMovie: '#FFFFFF',
  book: '#80A784', // 세이지 — 영화와 밝기 차 2.72로 색약에도 구분, 위 글자 먹 5.76
  bookText: '#4C6E4F', // 책 색을 글자로 쓸 때 (card 5.75)
  onBook: '#1B1D1C',
  /** 영화 · 책 개수 카드처럼 그 갈래 색으로 옅게 물들인 면과 그 위 글자 */
  movieSoft: '#E2E9EE',
  movieSoftText: '#233B48', // movieSoft 9.5
  bookSoft: '#E6EFE7',
  bookSoftText: '#21412C', // bookSoft 9.6
  /** 오늘의 문장처럼 한 화면에 하나뿐인 깊은 숲색 카드 */
  feature: '#2B3B33',
  onFeature: '#F2F6F3', // feature 10.8
  onFeatureSoft: '#B9CFC1', // feature 7.2

  primary: '#1B1D1C',
  onPrimary: '#FFFFFF',
  accent: '#3E6B4A', // 숲 초록 하나 — 갈래 이름 · 진행 · 지금 (card 6.16, background 5.88)
  onAccent: '#FFFFFF',
  onPick: '#FFFFFF', // 이달의 색(pick) 위 글자
  snow: '#A9C1E0', // 연말 눈(웹) — 흰 바탕에서도 보이는 옅은 하늘빛
  danger: '#C23B4A', // 체리 (card 5.23)
  onDanger: '#FFFFFF',
  star: '#B9850F', // card 3.27 — 채운 별도 그래픽 3:1
  starEmpty: '#BEC2BF', // card 1.8 + star 와 색상 차
  overlay: 'rgba(0,0,0,0.6)', // 흰 표지 최악 경우 흰 글자 5.74, 85% 흰 글자 4.69
  overlayDeep: 'rgba(0,0,0,0.72)', // 작은 보조 글자까지 올라가는 표지 바탕 — 흰 표지에서도 onOverlaySoft 6 이상
  onOverlay: '#FFFFFF', // overlay · 어두운 장면(랜딩 히어로) 위 글자 · 로딩 표시
  onOverlaySoft: 'rgba(255,255,255,0.78)', // 같은 자리의 보조 글자
  scrim: 'rgba(255,255,255,0.8)', // 흐린 표지 히어로 위에 덮는 배경색 면 — 글자가 표지에 묻히지 않게
} as const;

type BasePalette = { [K in keyof typeof light]: string };

/** pick = 이달의 색 — 달마다 바뀌어 ThemeProvider 가 채움 (theme/monthColors) */
export type Palette = BasePalette & { pick: string };

/**
 * 다크: 순검정 대신 #121214(살짝 차가운 중립 회색, iOS 시스템 다크와 같은 결).
 * 영화·책 색은 밝기 차(1.85)를 남겨 색약 사용자도 구분되게 함. 위에 올리는 글자는 둘 다 어두운 색.
 * 다크에서는 그림자 대신 elevated 면·선으로 높이를 표현.
 */
const dark: BasePalette = {
  background: '#111212', // 순검정 대신 아주 옅게 밝힌 중성 먹
  page: '#111212', // 페이지 맨 밑 바탕 — background 와 같은 색. 웹에 눈이 오는 동안만 투명 (ThemeProvider)
  card: '#1C1D1D',
  surface: '#272929', // card 대비 1.15
  tint: '#1A1B1B', // background 보다 한 단 밝은 면
  elevated: '#313333', // surface 대비 1.15 — 선택 칸이 트랙보다 밝아야 떠 보임
  border: '#353737',
  borderStrong: '#686C6B', // background 3.53
  text: '#ECEDEC',
  textSecondary: '#A5AAA8', // card 7.17
  textDisabled: '#828785', // card 4.63 / background 5.14

  movie: '#86A8BA', // onMovie 7.25
  onMovie: '#111212',
  book: '#C3DCC0', // 영화와 밝기 차 1.72 · onBook 12.47
  bookText: '#C9DFC6',
  onBook: '#111212',
  movieSoft: '#1F2B33',
  movieSoftText: '#B5CCD8', // movieSoft 8.68
  bookSoft: '#22322A',
  bookSoftText: '#C3DCC0', // bookSoft 9.2
  feature: '#24332B',
  onFeature: '#E8EDEA', // feature 11.2
  onFeatureSoft: '#A9C2B4', // feature 7.0

  primary: '#ECEDEC',
  onPrimary: '#111212',
  accent: '#86C29A', // card 8.03, onAccent 8.88
  onAccent: '#111212',
  onPick: '#111212',
  snow: '#C9D6E6',
  danger: '#EE7480', // card 5.87
  onDanger: '#111212', // 흰 글자는 대비 미달
  star: '#E8B455',
  starEmpty: '#4E5753', // card 2.22 + star 와 색상 차
  overlay: 'rgba(0,0,0,0.55)', // 0.55가 textSecondary 4.5 를 지키는 하한
  overlayDeep: 'rgba(0,0,0,0.72)',
  onOverlay: '#FFFFFF',
  onOverlaySoft: 'rgba(255,255,255,0.78)',
  scrim: 'rgba(17,18,18,0.78)',
};

export const palettes: Record<ColorScheme, BasePalette> = { light, dark };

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
  pill: 999,
} as const;

/** 색이 제각각인 면(문장 카드 테마 등) 위에서도 같은 세기로 보이는 hover 바탕 */
export const tint = { hover: 'rgba(127,127,127,0.18)' } as const;

/**
 * 유리 느낌 — 테두리 상자 없이 빛 · 그림자만으로 면을 세움.
 * veilWhite: 흐린 표지 위 글자 대비를 지키는 반투명 막 · bevel: 판 가장자리 음각(위는 빛, 아래는 그늘) ·
 * inset: 접힌 줄의 눌린 홈 · fade: 아래로 갈수록 투명 · lift: 평평한 면 위 작은 조작 요소만 얕게 띄움
 */
export const glass = {
  light: {
    veilWhite: 'rgba(255,255,255,0.94)', // 흰 바탕에 거의 가깝게 — 어두운 포스터도 옅은 기운만
    bevel:
      'inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(0,0,0,0.05), inset 0 0 0 1px rgba(0,0,0,0.04), inset 0 2px 10px rgba(0,0,0,0.05), 0 10px 28px rgba(0,0,0,0.06)',
    // 접힌 줄 — 살짝 눌린 홈처럼 안쪽 위에 그늘, 아래에 빛
    inset:
      'inset 0 1px 3px rgba(0,0,0,0.09), inset 0 0 0 1px rgba(0,0,0,0.035), inset 0 -1px 0 rgba(255,255,255,0.9)',
    // 평평한 면 위 작은 조작 요소(고른 날)만 아주 얕게 띄움
    lift: '0 1px 2px rgba(0,0,0,0.10), 0 2px 6px rgba(0,0,0,0.06)',
    // 펼친 판을 아래로 갈수록 투명하게 — 홈 바탕에 스며듦
    fade: 'linear-gradient(to bottom, #000 0%, #000 45%, transparent 100%)',
  },
  dark: {
    veilWhite: 'rgba(20,21,21,0.84)',
    bevel:
      'inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -1px 0 rgba(0,0,0,0.4), inset 0 0 0 1px rgba(255,255,255,0.05), inset 0 2px 10px rgba(0,0,0,0.3), 0 10px 28px rgba(0,0,0,0.3)',
    inset:
      'inset 0 1px 3px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.04), inset 0 -1px 0 rgba(255,255,255,0.06)',
    lift: '0 1px 2px rgba(0,0,0,0.5), 0 2px 6px rgba(0,0,0,0.35)',
    fade: 'linear-gradient(to bottom, #000 0%, #000 45%, transparent 100%)',
  },
} as const;

/** 본문 위로 뜨는 면(검색 미리보기 패널 등)의 그림자 — 라이트 전용, 다크는 면 · 선으로 높이를 표현 */
export const shadow = {
  /** 테두리 없는 카드 (홈 목표 현황) — 바탕과 같은 흰색이라 옅은 그림자로만 나눔 */
  card: '0 2px 16px rgba(0,0,0,0.08)',
  popover: '0 12px 32px rgba(0,0,0,0.14)',
  /** 상자 없이 놓는 표지 — 바닥에 살짝 뜬 느낌 */
  cover: '0 6px 14px rgba(0,0,0,0.14)',
} as const;

/** 최소 터치 영역 */
export const hitSize = 44;

export const fonts = {
  // 기본 고딕 — 원티드 산스 (SIL OFL)
  sans: 'WantedSans_400Regular',
  sansMedium: 'WantedSans_500Medium',
  sansBold: 'WantedSans_700Bold',
  // 명조 — 부크크 명조(Light · Bold 두 굵기)
  serif: 'BookkMyungjo_Light',
  serifBold: 'BookkMyungjo_Bold',
  /** 홈 달 포인트 문구 하나에만 — 국민대 성곡 세리프(굵고 단정한 현대 명조) */
  display: 'KMU80SungkokSerif',
} as const;

export const typography = {
  title: { fontFamily: fonts.sansBold, fontSize: 22, lineHeight: 30 },
  heading: { fontFamily: fonts.sansBold, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18 },
  small: { fontFamily: fonts.sansMedium, fontSize: 11, lineHeight: 14 },
  /** 읽어야 하는 가장 작은 글자 — 웹 홈은 small(11) 대신 이것까지만 */
  label: { fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 16 },
  quote: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 28 },
  /** 웹 홈 달력 숫자 — 명조 Light 는 획이 가늘어 본문은 15 아래로 쓰지 않음 */
  serifBody: { fontFamily: fonts.serif, fontSize: 15, lineHeight: 20 },
  /** 웹 홈 상태 글씨("읽는 중") — 제목 · 저자보다 앞서지 않게 저자 글씨(13)와 같은 크기 */
  serifCaption: { fontFamily: fonts.serif, fontSize: 13, lineHeight: 18 },
  /** 서재 벽에 바로 적은 연도("2026년") */
  wallYear: { fontFamily: fonts.sansBold, fontSize: 20, lineHeight: 28, letterSpacing: -0.3 },
  /** 웹 홈 달 기록 머리("십이월.") — heroTitle(52)보다 작게 */
  monthName: { fontFamily: fonts.sansBold, fontSize: 34, lineHeight: 42, letterSpacing: -0.8 },
  /** 웹 홈 고른 날("21일") */
  dayFigure: { fontFamily: fonts.serifBold, fontSize: 28, lineHeight: 36 },
  /** 홈 오늘의 문장 띠처럼 화면 폭을 다 쓰는 큰 문장 */
  quoteLarge: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 44 },
  /** 웹 홈 머리의 달마다 다른 포인트 문구 — 화면에서 가장 큰 글자 (좁은 화면은 34/44 로 줄임) */
  heroTitle: { fontFamily: fonts.display, fontSize: 52, lineHeight: 64, letterSpacing: -1 },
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
  /** 문장 편집 본문 — 책에서 옮겨 적는 글 */
  editor: { fontFamily: fonts.serif, fontSize: 18, lineHeight: 30 },
  /** 웹 리뷰 쓰기 한 줄 기록 — 웹 홈이 한 줄 기록을 명조 인용구로 보여 줘서 맞춤 (iOS 쓰기 · 감상평은 고딕) */
  oneLiner: { fontFamily: fonts.serif, fontSize: 18 },
  /** 목표 · 진행처럼 숫자 하나를 적는 칸 */
  number: { fontFamily: fonts.sansMedium, fontSize: 20 },
} as const;
