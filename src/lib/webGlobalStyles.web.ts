/**
 * 웹 키보드·마우스 기본 (WM0): 키보드로 옮겨 간 포커스에만 링, 누를 수 있는 것에 손가락 커서.
 * 한글 줄바꿈: 단어 중간에서 끊지 않음(keep-all, 상속됨). 한 단어가 칸보다 길 때만 그 안에서 끊음.
 * 링 색 --focus-ring 은 ThemeProvider 가 앱에서 고른 테마(colors.accent)로 채움 — OS 설정과 달라도 맞게.
 * react-native-web 은 :focus-visible 같은 의사 클래스를 스타일로 줄 수 없어 전역 CSS 로 한 번만 넣음.
 */
const CSS = `
body { word-break: keep-all; overflow-wrap: break-word; }
:focus { outline: none; }
:focus-visible { outline: 2px solid var(--focus-ring, #3E6B4A); outline-offset: 2px; border-radius: 6px; }
[role="button"], [role="link"], [role="tab"], a[href] { cursor: pointer; }
[aria-disabled="true"] { cursor: default; }
input:focus-visible, textarea:focus-visible { outline-offset: 0; }
/* 검색창은 회색 알약 전체가 입력칸이라 안쪽 링이 검은 상자로 보임 → 끔 */
input[enterkeyhint="search"]:focus-visible { outline: none; }
`;

if (typeof document !== 'undefined' && !document.getElementById('bml-global')) {
  const style = document.createElement('style');
  style.id = 'bml-global';
  style.textContent = CSS;
  document.head.appendChild(style);
}

export {};
