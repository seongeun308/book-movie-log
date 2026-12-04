/** 하단 탭 5개 (PLANNING §3.1) — 네이티브·웹 탭이 같은 목록을 씀 */
export const TABS = [
  { name: 'index', href: '/', label: '홈', sf: 'house', sfSelected: 'house.fill', md: 'home' },
  {
    name: 'records',
    href: '/records',
    label: '기록',
    sf: 'calendar',
    sfSelected: 'calendar',
    md: 'calendar_month',
  },
  {
    name: 'library',
    href: '/library',
    label: '서재',
    sf: 'books.vertical',
    sfSelected: 'books.vertical.fill',
    md: 'shelves',
  },
  {
    name: 'stats',
    href: '/stats',
    label: '통계',
    sf: 'chart.bar',
    sfSelected: 'chart.bar.fill',
    md: 'bar_chart',
  },
  { name: 'my', href: '/my', label: 'MY', sf: 'person', sfSelected: 'person.fill', md: 'person' },
] as const;
