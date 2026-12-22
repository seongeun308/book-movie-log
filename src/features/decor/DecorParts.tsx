import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Toggle as Switch } from '@/components/Toggle';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  FRAME_BORDER,
  FRAME_STYLE_LABEL,
  FRAME_STYLES,
  SHELF_MATERIAL_LABEL,
  SHELF_MATERIALS,
  SHELF_PAPER_LABEL,
  SHELF_PAPERS,
  SHELF_PROP_LABEL,
  SHELF_PROPS,
  WALL_LAYOUT_LABEL,
  WALL_LAYOUTS,
  WALL_PAPER_LABEL,
  WALL_PAPERS,
  wallPhoto,
  type ShelfProp as ShelfPropName,
  type WallLayout,
  type DecorTab,
  type LibraryDecor,
  type ShelfDecor,
  type WallDecor,
} from '@/domain/decor';
import { cellWidth, wallRows, type WallRow } from '@/domain/posterWall';
import { SHELF_SCALE_MOBILE, shelfRows, toShelfBook, type ShelfRow } from '@/domain/shelf';
import { BIG_FRAME_MIN_RATING, type BandMetrics } from '@/domain/wallLayout';
import { MOBILE_DIMS } from '@/features/library/shelf/Bookshelf';
import { ShelfProp } from '@/features/library/shelf/ShelfProp';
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
  const props = SHELF_PROPS.filter((p) => decor.shelf.props[p]).map((p) => SHELF_PROP_LABEL[p]);
  const label =
    tab === 'wall'
      ? `미리보기: ${wallName(WALL_PAPER_LABEL, decor.wall.wallpaper)}, 액자 ${FRAME_STYLE_LABEL[decor.wall.frame]}, ${WALL_LAYOUT_LABEL[decor.wall.layout]}${decor.wall.bigFrames ? ', 큰 액자' : ''}`
      : `미리보기: ${wallName(SHELF_PAPER_LABEL, decor.shelf.wallpaper)}, ${SHELF_MATERIAL_LABEL[decor.shelf.material]} 책장${props.length ? `, 소품 ${props.join(' · ')}` : ''}`;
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
  const { wallpaper, frame, layout, bigFrames } = decor;
  const wall = wallPalette(wallpaper, frame, scheme);
  // 넓은 모달(웹)은 6열 — 두 줄이어도 선택지가 가려지지 않게
  const columns = width >= 520 ? 6 : 3;
  const gap = spacing.lg;
  const border = FRAME_BORDER[frame];
  const metrics = useMemo<BandMetrics>(
    () => ({ cell: cellWidth(width - PAD * 2, columns, gap), gap, border, layout }),
    [width, columns, gap, border, layout],
  );
  // 앞 두 줄까지(큰 액자 띠는 그것만으로 두 줄) — 살롱 · 큰 액자가 어떻게 섞이는지 보이게
  const rows = useMemo(() => {
    const picked: WallRow<PreviewSamples['movies'][number]>[] = [];
    let units = 0;
    for (const r of wallRows(movies.slice(0, columns * 2), 'title', columns, { bigFrames })) {
      if (r.kind !== 'cells' || units + r.units > 2) continue;
      units += r.units;
      picked.push(r);
    }
    return picked;
  }, [movies, columns, bigFrames]);
  const count = rows.reduce((n, r) => n + (r.kind === 'cells' ? r.items.length : 0), 0);
  return (
    <View style={[styles.stage, { backgroundColor: wall.wall }]}>
      <WallBackdrop backdrop={wall.backdrop} photo={wallPhoto(decor)} photoPos={decor.photoPos} />
      <WallRowView
        row={{ kind: 'head', key: 'h', label: String(new Date().getFullYear()), count }}
        metrics={metrics}
        wall={wall}
        onPress={noop}
      />
      {rows.map((r) => (
        <WallRowView key={r.key} row={r} metrics={metrics} wall={wall} onPress={noop} />
      ))}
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
  const inner = width - PAD * 2 - MOBILE_DIMS.inset * 2;
  // 서재와 같은 규칙(shelfRows)으로 앞 두 칸까지. 미리보기라 켠 소품은 꼭 보이게 —
  // 놓일 칸이 안 보이면 보이는 칸에 놓고(칸이 하나면 둘로 나눔), 북엔드는 보이는 마지막 칸 끝에
  const rows = useMemo<ShelfRow<Book>[]>(() => {
    const m = {
      width: inner,
      gap: MOBILE_DIMS.gap,
      bookendWidth: MOBILE_DIMS.bookendWidth,
      propWidth: MOBILE_DIMS.propWidth,
    };
    let shown = shelfRows(
      [{ key: 'all', label: '', items: [...books] }],
      (b) => toShelfBook(b, SHELF_SCALE_MOBILE),
      m,
      { ...decor.props, bookend: false },
    )
      .filter((r): r is Extract<ShelfRow<Book>, { kind: 'shelf' }> => r.kind === 'shelf')
      .slice(0, 2);
    const kinds = (['plant', 'lamp'] as const).filter((k) => decor.props[k]);
    const missing = kinds.filter((k) => !shown.some((r) => r.prop === k));
    if (missing.length && shown.length === 1 && kinds.length === 2) {
      const half = Math.ceil(shown[0].books.length / 2);
      shown = [
        { ...shown[0], books: shown[0].books.slice(0, half), prop: null },
        { ...shown[0], key: 's2', books: shown[0].books.slice(half), prop: null },
      ];
    }
    for (const k of kinds.filter((k) => !shown.some((r) => r.prop === k))) {
      const free = [...shown].reverse().find((r) => !r.prop);
      if (free) free.prop = k;
    }
    return shown.map((r, i) => {
      const bookend = decor.props.bookend && i === shown.length - 1;
      const room =
        inner - (r.prop ? m.propWidth + m.gap : 0) - (bookend ? m.bookendWidth + m.gap : 0);
      const fit: Book[] = [];
      let used = 0;
      for (const b of r.books) {
        const add = (fit.length ? m.gap : 0) + b.width;
        if (used + add > room) break;
        used += add;
        fit.push(b);
      }
      return { ...r, books: fit, bookend };
    });
  }, [books, inner, decor.props]);
  const count = rows.reduce((n, r) => n + (r.kind === 'shelf' ? r.books.length : 0), 0);
  return (
    <View style={[styles.stage, { backgroundColor: shelf.wall }]}>
      <WallBackdrop backdrop={shelf.backdrop} photo={wallPhoto(decor)} photoPos={decor.photoPos} />
      <ShelfRowView
        row={{ kind: 'plaque', key: 'p', label: String(new Date().getFullYear()), count }}
        shelf={shelf}
        dims={MOBILE_DIMS}
        onPress={noop}
      />
      {rows.map((r) => (
        <ShelfRowView key={r.key} row={r} shelf={shelf} dims={MOBILE_DIMS} onPress={noop} />
      ))}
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
  pickPhoto,
  clearPhoto,
}: {
  tab: DecorTab;
  decor: LibraryDecor;
  width: number;
  setWall: (patch: Partial<WallDecor>) => void;
  setShelf: (patch: Partial<ShelfDecor>) => void;
  pickPhoto: (tab: DecorTab) => void;
  clearPhoto: (tab: DecorTab) => void;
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
              onPress={() =>
                w === 'photo' && !decor.wall.photo ? pickPhoto('wall') : setWall({ wallpaper: w })
              }>
              {w === 'none' ? (
                <NoneSample />
              ) : w === 'photo' ? (
                <PhotoSample photo={decor.wall.photo} />
              ) : (
                <WallBackdrop backdrop={wallSwatch(w, scheme)} scale={0.45} />
              )}
            </Tile>
          ))}
        </Section>
        {decor.wall.wallpaper === 'photo' ? (
          <PhotoActions onChange={() => pickPhoto('wall')} onClear={() => clearPhoto('wall')} />
        ) : null}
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
                <View
                  style={[
                    styles.frameStage,
                    { backgroundColor: wallSwatch('gallery', scheme).color },
                  ]}>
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
        <Section title="배치">
          {WALL_LAYOUTS.map((l) => (
            <Tile
              key={l}
              label={WALL_LAYOUT_LABEL[l]}
              width={tile}
              selected={decor.wall.layout === l}
              onPress={() => setWall({ layout: l })}>
              <LayoutSample layout={l} />
            </Tile>
          ))}
        </Section>
        <Toggle
          label="평점 높은 작품 큰 액자"
          description={`별 ${BIG_FRAME_MIN_RATING} 이상인 작품을 두 칸 크기 액자로 걸어요.`}
          value={decor.wall.bigFrames}
          onChange={(bigFrames) => setWall({ bigFrames })}
        />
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
            onPress={() =>
              w === 'photo' && !decor.shelf.photo ? pickPhoto('shelf') : setShelf({ wallpaper: w })
            }>
            {w === 'none' ? (
              <NoneSample />
            ) : w === 'photo' ? (
              <PhotoSample photo={decor.shelf.photo} />
            ) : (
              <WallBackdrop backdrop={shelfSwatch(w, scheme)} scale={0.45} />
            )}
          </Tile>
        ))}
      </Section>
      {decor.shelf.wallpaper === 'photo' ? (
        <PhotoActions onChange={() => pickPhoto('shelf')} onClear={() => clearPhoto('shelf')} />
      ) : null}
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
              <View
                style={[
                  styles.boardStage,
                  { backgroundColor: shelfSwatch(decor.shelf.wallpaper, scheme).color },
                ]}>
                <View
                  style={[
                    styles.boardTop,
                    {
                      backgroundColor: look.boardTop,
                      backgroundImage: look.boardImage ?? undefined,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.boardFront,
                    {
                      backgroundColor: look.boardFront,
                      backgroundImage: look.boardImage ?? undefined,
                    },
                  ]}
                />
              </View>
            </Tile>
          );
        })}
      </Section>
      <Section title="소품" multiple>
        {SHELF_PROPS.map((p) => (
          <Tile
            key={p}
            label={SHELF_PROP_LABEL[p]}
            width={tile}
            role="checkbox"
            selected={decor.shelf.props[p]}
            onPress={() =>
              setShelf({ props: { ...decor.shelf.props, [p]: !decor.shelf.props[p] } })
            }>
            <PropSample prop={p} wallpaper={decor.shelf} />
          </Tile>
        ))}
      </Section>
      <Text variant="caption" color="textSecondary">
        소품은 여러 개 고를 수 있어요. 북엔드는 묶음 끝에, 화분 · 조명은 두 칸에 하나씩 놓여요.
        벽지와 책장 재질은 쌓아보기의 벽 · 바닥에도 같이 쓰여요.
      </Text>
    </View>
  );
}

function Section({
  title,
  multiple = false,
  children,
}: {
  title: string;
  /** 여러 개 고르기(체크) — 아니면 하나만(라디오) */
  multiple?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text variant="bodyMedium" accessibilityRole="header">
        {title}
      </Text>
      <View accessibilityRole={multiple ? undefined : 'radiogroup'} style={styles.tiles}>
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
  role = 'radio',
  children,
}: {
  label: string;
  width: number;
  selected: boolean;
  onPress: () => void;
  role?: 'radio' | 'checkbox';
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={(s: WebPressState) => [styles.tile, { width, opacity: s.pressed ? 0.8 : 1 }]}>
      {(s: WebPressState) => (
        <>
          <View
            style={[
              styles.swatch,
              {
                width,
                height: width,
                borderColor: selected
                  ? colors.text
                  : s.hovered
                    ? colors.borderStrong
                    : colors.border,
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

/** 켜고 끄는 줄 — 큰 액자 */
function Toggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.toggle, { borderColor: colors.border }]}>
      <View style={styles.flex}>
        <Text>{label}</Text>
        <Text variant="caption" color="textSecondary">
          {description}
        </Text>
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} />
    </View>
  );
}

/** 배치 견본 — 정렬 그리드는 같은 크기 3×2, 살롱은 크기 · 높이가 섞인 액자 */
const LAYOUT_SAMPLES: Record<WallLayout, [number, number, number, number][]> = {
  // [left, top, width, height] (%)
  grid: [
    [10, 14, 22, 30],
    [39, 14, 22, 30],
    [68, 14, 22, 30],
    [10, 56, 22, 30],
    [39, 56, 22, 30],
    [68, 56, 22, 30],
  ],
  salon: [
    [8, 12, 30, 40],
    [44, 18, 18, 24],
    [68, 10, 24, 32],
    [12, 60, 20, 26],
    [40, 50, 26, 36],
    [72, 52, 18, 26],
  ],
};

function LayoutSample({ layout }: { layout: WallLayout }) {
  const { scheme } = useTheme();
  return (
    <View style={[styles.flex, { backgroundColor: wallSwatch('gallery', scheme).color }]}>
      {LAYOUT_SAMPLES[layout].map(([left, top, w, h], i) => (
        <View
          key={i}
          style={[
            styles.layoutFrame,
            { left: `${left}%`, top: `${top}%`, width: `${w}%`, height: `${h}%` },
          ]}
        />
      ))}
    </View>
  );
}

/** 미리보기 설명의 벽 이름 — "갤러리 벽" · "벽지 없음" */
function wallName<T extends string>(labels: Record<T | 'none', string>, paper: T | 'none') {
  if (paper === 'photo') return '내 사진 벽지';
  return paper === 'none' ? '벽지 없음' : `${labels[paper]} 벽`;
}

/** 벽지 없음 견본 — 화면 바탕에 빗금 하나 */
function NoneSample() {
  const { colors } = useTheme();
  const line = colors.borderStrong;
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: colors.background,
          backgroundImage: `linear-gradient(to top right, transparent 49.2%, ${line} 49.2%, ${line} 50.8%, transparent 50.8%)`,
        },
      ]}
    />
  );
}

/** 내 사진 견본 — 올린 사진, 없으면 더하기 */
function PhotoSample({ photo }: { photo: string | null }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.photoSample, { backgroundColor: colors.surface }]}>
      {photo ? (
        <WallBackdrop backdrop={{ color: colors.surface, layers: [] }} photo={photo} />
      ) : (
        <SymbolView name="plus" tintColor={colors.textSecondary} size={22} />
      )}
    </View>
  );
}

/** 내 사진 벽지를 골랐을 때 — 다른 사진으로 · 지우기 (자리 맞추기는 미리보기 위 버튼) */
function PhotoActions({ onChange, onClear }: { onChange: () => void; onClear: () => void }) {
  return (
    <View style={styles.photoActions}>
      <Button label="사진 바꾸기" variant="secondary" onPress={onChange} />
      <Button label="사진 지우기" variant="secondary" onPress={onClear} />
    </View>
  );
}

/** 소품 견본 — 고른 벽지 위에 소품 하나 (북엔드는 책 한 권에 기대 선 모습) */
function PropSample({ prop, wallpaper }: { prop: ShelfPropName; wallpaper: ShelfDecor }) {
  const { scheme } = useTheme();
  const look = shelfPalette(wallpaper.wallpaper, wallpaper.material, scheme);
  return (
    <View style={[styles.propStage, { backgroundColor: look.wall }]}>
      <View style={styles.propRow}>
        {prop === 'bookend' ? (
          <>
            <View style={[styles.propBook, { backgroundColor: '#7891B6' }]} />
            <View style={styles.propBookend}>
              <View style={[styles.propBookendPlate, { backgroundColor: look.bookend }]} />
              <View style={[styles.propBookendBase, { backgroundColor: look.bookend }]} />
            </View>
          </>
        ) : (
          <ShelfProp kind={prop} width={prop === 'lamp' ? 22 : 26} colors={look.prop} />
        )}
      </View>
      <View style={[styles.propBoard, { backgroundColor: look.boardTop }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { borderRadius: radius.card, overflow: 'hidden' },
  stage: { paddingHorizontal: PAD, paddingBottom: spacing.md, overflow: 'hidden' },
  options: { gap: spacing.xl },
  section: { gap: spacing.md },
  photoSample: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  photoActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: -spacing.sm },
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
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameStage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frameSample: { borderWidth: StyleSheet.hairlineWidth, boxShadow: '0 2px 4px rgba(0,0,0,0.25)' },
  posterSample: { width: 22, height: 32, backgroundColor: '#6F8296' },
  boardStage: { flex: 1, justifyContent: 'center', paddingHorizontal: 6 },
  boardTop: { height: 6, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  boardFront: { height: 14 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1 },
  layoutFrame: {
    position: 'absolute',
    backgroundColor: '#6F8296',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    boxShadow: '0 1px 2px rgba(0,0,0,0.25)',
  },
  propStage: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 8, overflow: 'hidden' },
  propRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 1 },
  propBook: { width: 10, height: 38, borderTopLeftRadius: 1, borderTopRightRadius: 1 },
  propBookend: { width: 12, height: 26, justifyContent: 'flex-end' },
  propBookendPlate: { flex: 1, width: 3 },
  propBookendBase: { height: 2, width: '100%' },
  propBoard: { height: 6, marginHorizontal: -8, marginBottom: 8 },
});
