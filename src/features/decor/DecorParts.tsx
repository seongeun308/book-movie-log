import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  effectiveWallDecor,
  FRAME_BORDER,
  FRAME_STYLE_LABEL,
  FRAME_STYLES,
  SHELF_MATERIAL_LABEL,
  SHELF_MATERIALS,
  SHELF_PAPER_LABEL,
  SHELF_PAPERS,
  SHELF_PROPS_COMING,
  WALL_LAYOUT_LABEL,
  WALL_PAPER_LABEL,
  WALL_PAPERS,
  type DecorTab,
  type LibraryDecor,
  type ShelfDecor,
  type WallDecor,
} from '@/domain/decor';
import { cellWidth, frameSize } from '@/domain/posterWall';
import { SHELF_SCALE_MOBILE, splitShelves, toShelfBook } from '@/domain/shelf';
import { MOBILE_DIMS } from '@/features/library/shelf/Bookshelf';
import { ShelfRowView, type Book } from '@/features/library/shelf/ShelfRowView';
import { WallRowView } from '@/features/library/wall/WallRowView';
import { WallBackdrop } from '@/features/library/WallBackdrop';
import type { WebPressState } from '@/lib/responsive';
import {
  frameSwatch,
  materialSwatch,
  shelfPalette,
  shelfSwatch,
  wallPalette,
  wallSwatch,
} from '@/theme/decor';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import type { PreviewSamples } from './samples';

export const DECOR_TABS = [
  { value: 'wall', label: '영화 벽' },
  { value: 'shelf', label: '책장' },
] as const satisfies readonly { value: DecorTab; label: string }[];

const noop = () => {};
const PAD = spacing.lg;

// ───────────────────────── 미리보기 ─────────────────────────

/**
 * 실시간 미리보기 — 서재와 같은 부품(WallRowView · PosterFrame · ShelfRowView · Spine)에
 * 고친 값을 그대로 넣어 그림. 눌러도 아무 일 없음(스크린 리더에는 요약 한 줄).
 */
export function DecorPreview({
  tab,
  decor,
  samples,
  width,
}: {
  tab: DecorTab;
  decor: LibraryDecor;
  samples: PreviewSamples;
  width: number;
}) {
  const label =
    tab === 'wall'
      ? `미리보기: ${WALL_PAPER_LABEL[decor.wall.wallpaper]} 벽, 액자 ${FRAME_STYLE_LABEL[decor.wall.frame]}`
      : `미리보기: ${SHELF_PAPER_LABEL[decor.shelf.wallpaper]} 벽, ${SHELF_MATERIAL_LABEL[decor.shelf.material]} 책장`;
  return (
    <View accessible accessibilityLabel={label} style={[styles.preview, { width }]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {tab === 'wall' ? (
          <WallPreview decor={decor.wall} movies={samples.movies} width={width} />
        ) : (
          <ShelfPreview decor={decor.shelf} books={samples.books} width={width} />
        )}
      </View>
    </View>
  );
}

function WallPreview({
  decor,
  movies,
  width,
}: {
  decor: WallDecor;
  movies: PreviewSamples['movies'];
  width: number;
}) {
  const { scheme } = useTheme();
  const { wallpaper, frame } = effectiveWallDecor(decor);
  const wall = wallPalette(wallpaper, frame, scheme);
  const columns = width >= 520 ? 4 : 3;
  const gap = spacing.lg;
  const border = FRAME_BORDER[frame];
  const size = frameSize(cellWidth(width - PAD * 2, columns, gap), border.ratio, border.min);
  const items = movies.slice(0, columns);
  return (
    <View style={[styles.stage, { backgroundColor: wall.wall }]}>
      <WallBackdrop backdrop={wall.backdrop} />
      <WallRowView
        row={{ kind: 'head', key: 'h', label: String(new Date().getFullYear()), count: items.length }}
        size={size}
        gap={gap}
        wall={wall}
        onPress={noop}
      />
      <WallRowView
        row={{ kind: 'cells', key: 'c', items }}
        size={size}
        gap={gap}
        wall={wall}
        onPress={noop}
      />
    </View>
  );
}

function ShelfPreview({
  decor,
  books,
  width,
}: {
  decor: ShelfDecor;
  books: PreviewSamples['books'];
  width: number;
}) {
  const { scheme } = useTheme();
  const shelf = shelfPalette(decor.wallpaper, decor.material, scheme);
  const inner = width - PAD * 2;
  const row = useMemo<Book[]>(() => {
    const all = books.map((b) => toShelfBook(b, SHELF_SCALE_MOBILE));
    return (
      splitShelves(all, {
        width: inner - MOBILE_DIMS.inset * 2,
        gap: MOBILE_DIMS.gap,
        bookendWidth: MOBILE_DIMS.bookendWidth,
      })[0] ?? []
    );
  }, [books, inner]);
  // 첫 칸이 꽉 차면 북엔드 자리가 없을 수 있어 하나 덜어 냄
  const fits =
    row.reduce((s, b) => s + b.width + MOBILE_DIMS.gap, 0) + MOBILE_DIMS.bookendWidth <=
    inner - MOBILE_DIMS.inset * 2;
  const shown = fits ? row : row.slice(0, -1);
  return (
    <View style={[styles.stage, { backgroundColor: shelf.wall }]}>
      <WallBackdrop backdrop={shelf.backdrop} />
      <ShelfRowView
        row={{
          kind: 'plaque',
          key: 'p',
          label: String(new Date().getFullYear()),
          count: shown.length,
        }}
        shelf={shelf}
        dims={MOBILE_DIMS}
        onPress={noop}
      />
      <ShelfRowView
        row={{ kind: 'shelf', key: 's', books: shown, bookend: true }}
        shelf={shelf}
        dims={MOBILE_DIMS}
        onPress={noop}
      />
    </View>
  );
}

// ───────────────────────── 선택지 ─────────────────────────

/** 한 줄에 놓는 견본 칸 폭 — 다섯 개가 한 줄에 들어가게, 너무 크지 않게 */
const tileWidth = (width: number, n: number) =>
  Math.min(76, Math.floor((width - spacing.md * (n - 1)) / n));

export function DecorOptions({
  tab,
  decor,
  width,
  setWall,
  setShelf,
}: {
  tab: DecorTab;
  decor: LibraryDecor;
  width: number;
  setWall: (patch: Partial<WallDecor>) => void;
  setShelf: (patch: Partial<ShelfDecor>) => void;
}) {
  const { scheme } = useTheme();
  const tile = tileWidth(width, 5);

  if (tab === 'wall') {
    return (
      <View style={styles.options}>
        <Section title="벽지">
          {WALL_PAPERS.map((w) => (
            <Tile
              key={w}
              label={WALL_PAPER_LABEL[w]}
              width={tile}
              selected={decor.wall.wallpaper === w}
              onPress={() => setWall({ wallpaper: w })}>
              <WallBackdrop backdrop={wallSwatch(w, scheme)} scale={0.45} />
            </Tile>
          ))}
        </Section>
        <Section title="액자">
          {FRAME_STYLES.map((f) => {
            const look = frameSwatch(f, scheme);
            return (
              <Tile
                key={f}
                label={FRAME_STYLE_LABEL[f]}
                width={tile}
                selected={decor.wall.frame === f}
                onPress={() => setWall({ frame: f })}>
                <View style={[styles.frameStage, { backgroundColor: wallSwatch('gallery', scheme).color }]}>
                  <View
                    style={[
                      styles.frameSample,
                      {
                        padding: f === 'none' ? 0 : f === 'metal' ? 2 : f === 'wood' ? 5 : 4,
                        backgroundColor: look.frame,
                        backgroundImage: look.frameImage ?? undefined,
                        borderColor: look.frameEdge,
                      },
                    ]}>
                    <View style={styles.posterSample} />
                  </View>
                </View>
              </Tile>
            );
          })}
        </Section>
        <Coming title="배치" value={`${WALL_LAYOUT_LABEL.grid} · ${WALL_LAYOUT_LABEL.salon}`} />
        <Coming title="평점 높은 작품 큰 액자" />
      </View>
    );
  }

  return (
    <View style={styles.options}>
      <Section title="벽지">
        {SHELF_PAPERS.map((w) => (
          <Tile
            key={w}
            label={SHELF_PAPER_LABEL[w]}
            width={tile}
            selected={decor.shelf.wallpaper === w}
            onPress={() => setShelf({ wallpaper: w })}>
            <WallBackdrop backdrop={shelfSwatch(w, scheme)} scale={0.45} />
          </Tile>
        ))}
      </Section>
      <Section title="책장 재질">
        {SHELF_MATERIALS.map((m) => {
          const look = materialSwatch(m, scheme);
          return (
            <Tile
              key={m}
              label={SHELF_MATERIAL_LABEL[m]}
              width={tile}
              selected={decor.shelf.material === m}
              onPress={() => setShelf({ material: m })}>
              <View style={[styles.boardStage, { backgroundColor: shelfSwatch(decor.shelf.wallpaper, scheme).color }]}>
                <View style={[styles.boardTop, { backgroundColor: look.boardTop, backgroundImage: look.boardImage ?? undefined }]} />
                <View style={[styles.boardFront, { backgroundColor: look.boardFront, backgroundImage: look.boardImage ?? undefined }]} />
              </View>
            </Tile>
          );
        })}
      </Section>
      <Coming title="소품" value={SHELF_PROPS_COMING.join(' · ')} />
      <Text variant="caption" color="textSecondary">
        벽지와 책장 재질은 쌓아보기의 벽 · 바닥에도 같이 쓰여요.
      </Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="bodyMedium" accessibilityRole="header">
        {title}
      </Text>
      <View accessibilityRole="radiogroup" style={styles.tiles}>
        {children}
      </View>
    </View>
  );
}

function Tile({
  label,
  width,
  selected,
  onPress,
  children,
}: {
  label: string;
  width: number;
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={(s: WebPressState) => [
        styles.tile,
        { width, opacity: s.pressed ? 0.8 : 1 },
      ]}>
      {(s: WebPressState) => (
        <>
          <View
            style={[
              styles.swatch,
              {
                width,
                height: width,
                borderColor: selected ? colors.text : s.hovered ? colors.borderStrong : colors.border,
                borderWidth: selected ? 2 : 1,
              },
            ]}>
            <View style={styles.swatchInner}>{children}</View>
            {selected ? (
              <View style={[styles.check, { backgroundColor: colors.text }]}>
                <SymbolView name="checkmark" tintColor={colors.background} size={10} />
              </View>
            ) : null}
          </View>
          <Text
            variant="small"
            color={selected ? 'text' : 'textSecondary'}
            numberOfLines={1}
            style={styles.tileLabel}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/** P2 · 준비 중 — 고를 수 없는 줄 */
function Coming({ title, value }: { title: string; value?: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${title}${value ? `, ${value}` : ''}, 준비 중`}
      style={[styles.coming, { borderColor: colors.border }]}>
      <View style={styles.flex}>
        <Text color="textSecondary">{title}</Text>
        {value ? (
          <Text variant="caption" color="textSecondary">
            {value}
          </Text>
        ) : null}
      </View>
      <View style={[styles.pill, { backgroundColor: colors.surface }]}>
        <Text variant="small" color="textSecondary">
          준비 중
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { borderRadius: radius.card, overflow: 'hidden' },
  stage: { paddingHorizontal: PAD, paddingBottom: spacing.md, overflow: 'hidden' },
  options: { gap: spacing.xl },
  section: { gap: spacing.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { alignItems: 'center', gap: spacing.xs },
  tileLabel: { textAlign: 'center' },
  swatch: { borderRadius: radius.button, overflow: 'hidden' },
  swatchInner: { flex: 1, borderRadius: radius.button - 2, overflow: 'hidden' },
  check: {
    position: 'absolute',
    right: 4,
    top: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameStage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frameSample: { borderWidth: StyleSheet.hairlineWidth, boxShadow: '0 2px 4px rgba(0,0,0,0.25)' },
  posterSample: { width: 22, height: 32, backgroundColor: '#6F8296' },
  boardStage: { flex: 1, justifyContent: 'center', paddingHorizontal: 6 },
  boardTop: { height: 6, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  boardFront: { height: 14 },
  coming: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1 },
  pill: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill },
});
