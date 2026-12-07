import { SymbolView as BaseSymbolView, type SymbolViewProps } from 'expo-symbols';

export type { SFSymbol, SymbolViewProps } from 'expo-symbols';

type WebSymbol = NonNullable<Extract<SymbolViewProps['name'], object>['web']>;

/**
 * expo-symbols 웹 구현은 SF Symbol 문자열 이름을 그리지 못함(빈 칸) →
 * 앱에서 쓰는 이름만 Material Symbols 로 옮겨 둠. 새 아이콘을 쓰면 여기에도 추가.
 */
const WEB_NAMES: Record<string, WebSymbol> = {
  'books.vertical': 'shelves',
  'books.vertical.fill': 'shelves',
  camera: 'photo_camera',
  'barcode.viewfinder': 'barcode_scanner',
  'text.viewfinder': 'document_scanner',
  'photo.on.rectangle': 'photo_library',
  'arrow.counterclockwise': 'refresh',
  'keyboard': 'keyboard',
  'chart.bar': 'bar_chart',
  'chart.bar.fill': 'bar_chart',
  checkmark: 'check',
  'checkmark.circle.fill': 'check_circle',
  'checkmark.square.fill': 'check_box',
  circle: 'radio_button_unchecked',
  square: 'check_box_outline_blank',
  'chevron.down': 'expand_more',
  'chevron.up': 'expand_less',
  'chevron.left': 'chevron_left',
  'chevron.right': 'chevron_right',
  ellipsis: 'more_horiz',
  'exclamationmark.circle.fill': 'error',
  'exclamationmark.triangle.fill': 'warning',
  gearshape: 'settings',
  house: 'home',
  'house.fill': 'home',
  'line.3.horizontal.decrease': 'filter_list',
  'list.bullet': 'view_list',
  magnifyingglass: 'search',
  paintbrush: 'brush',
  person: 'person',
  'person.fill': 'person',
  plus: 'add',
  'rectangle.on.rectangle': 'filter_none',
  shuffle: 'shuffle',
  'square.and.arrow.down': 'download',
  'square.and.arrow.up': 'ios_share',
  'square.grid.2x2': 'grid_view',
  'square.grid.3x3': 'grid_on',
  'star.fill': 'star',
  'star.leadinghalf.filled': 'star_half',
  target: 'track_changes',
  'text.quote': 'format_quote',
  xmark: 'close',
  'xmark.circle.fill': 'cancel',
  'eye.slash': 'visibility_off',
};

export function SymbolView({ name, ...props }: SymbolViewProps) {
  const resolved =
    typeof name === 'string' ? (WEB_NAMES[name] ? { web: WEB_NAMES[name] } : name) : name;
  return <BaseSymbolView name={resolved} {...props} />;
}
