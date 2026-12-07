import { useState } from 'react';

import { roundPeriod } from '@/domain/detail';
import {
  backgroundChoices,
  initialKind,
  makeBackground,
  quoteCardContent,
  recordCardContent,
  reviewCardContent,
  roundHasHiddenSpoiler,
  type BackgroundStyle,
  type CardContent,
  type ExportKind,
  type ExportRatio,
  type ExportWork,
} from '@/domain/exportCard';
import { quoteLocation, type QuoteItem } from '@/domain/quote';
import { visibleReviews, type ReviewItem } from '@/domain/review';
import { latestRound } from '@/domain/status';
import type { WorkDetail } from '@/queries/records';
import { useSettings } from '@/queries/settings';

export type ExportParams = {
  workId: string;
  kind?: string;
  /** 문장 카드 / 리뷰 / 회차 id — 그 항목부터 보여 줌 */
  quoteId?: string;
  reviewId?: string;
  recordId?: string;
};

/**
 * 14 · W19 내보내기 상태 — 무엇을(문장/기록/리뷰 중 하나), 어떤 비율·배경·표시 항목으로.
 * 데이터는 작품 상세·리뷰·문장 쿼리를 그대로 씀(새로 받지 않음).
 */
export function useExportModel(
  data: WorkDetail,
  allReviews: readonly ReviewItem[],
  quotes: readonly QuoteItem[],
  params: ExportParams,
) {
  const settings = useSettings();
  const { work, editions, records } = data;
  // 숨김 리뷰(완료가 아닌 회차)는 내보내지 않음. 리뷰·문장은 최신 등록순(쿼리 순서 그대로)
  const reviews = visibleReviews(allReviews).filter((r) =>
    records.some((x) => x.id === r.recordId),
  );
  const rounds = [...records].reverse(); // 최신 회차 먼저

  const available: Record<ExportKind, boolean> = {
    quote: quotes.length > 0,
    record: rounds.length > 0,
    review: reviews.length > 0,
  };
  const requested = (['quote', 'record', 'review'] as const).find((k) => k === params.kind);
  const [kind, setKind] = useState<ExportKind | null>(() => initialKind(requested, available));

  const startIndex = <T extends { id: string }>(list: readonly T[], id?: string) =>
    Math.max(0, id ? list.findIndex((x) => x.id === id) : 0);
  const [index, setIndex] = useState<Record<ExportKind, number>>(() => ({
    quote: startIndex(quotes, params.quoteId),
    review: startIndex(reviews, params.reviewId),
    record: startIndex(rounds, params.recordId ?? latestRound(records)?.id),
  }));

  const [ratio, setRatio] = useState<ExportRatio>('4:5');
  const [bgStyle, setBgStyle] = useState<BackgroundStyle>('gradient');
  const [colorIndex, setColorIndex] = useState(0);
  const [watermarkOverride, setWatermark] = useState<boolean | null>(null);
  const watermark = watermarkOverride ?? settings.exportWatermark;
  const [showSource, setShowSource] = useState(true);
  const [showRating, setShowRating] = useState(true);
  const [showOneLiner, setShowOneLiner] = useState(true);
  const [revealSpoiler, setRevealSpoiler] = useState(false);

  const people = peopleLine(work);
  const exportWork: ExportWork = { type: work.type, title: work.title, people };

  const count = kind
    ? { quote: quotes.length, record: rounds.length, review: reviews.length }[kind]
    : 0;
  const at = kind ? Math.min(index[kind], Math.max(0, count - 1)) : 0;
  const step = (delta: number) => {
    if (!kind || count < 2) return;
    setIndex((prev) => ({ ...prev, [kind]: (at + delta + count) % count }));
  };

  // 지금 항목의 회차 → 그 판본 대표색 (없으면 작품 대표색)
  let recordId: string | null = null;
  let content: CardContent | null = null;
  let spoilerToggle = false;
  if (kind === 'quote') {
    const q = quotes[at]!;
    recordId = q.recordId;
    content = quoteCardContent(
      exportWork,
      { text: q.text, location: quoteLocation(work.type, q) },
      ratio,
      showSource,
    );
  } else if (kind === 'record') {
    const r = rounds[at]!;
    recordId = r.id;
    const roundReviews = reviews.filter((x) => x.recordId === r.id);
    spoilerToggle = roundHasHiddenSpoiler(roundReviews);
    content = recordCardContent(
      exportWork,
      { round: r.round, rating: r.rating, period: roundPeriod(r) },
      roundReviews,
      { showRating, showOneLiner, revealSpoiler },
    );
  } else if (kind === 'review') {
    const r = reviews[at]!;
    recordId = r.recordId;
    spoilerToggle = r.hasSpoiler;
    content = reviewCardContent(exportWork, r, ratio, { showRating, revealSpoiler });
  }

  const record = records.find((r) => r.id === recordId);
  const edition = editions.find((e) => e.id === record?.editionId);
  const colors = backgroundChoices(edition?.palette ?? work.palette, work.type);
  const safeColor = colorIndex % colors.length;
  const background = makeBackground(colors, safeColor, bgStyle);

  return {
    work,
    available,
    kind,
    setKind,
    position: { at, count, step },
    ratio,
    setRatio,
    bgStyle,
    setBgStyle,
    colors,
    colorIndex: safeColor,
    setColorIndex,
    background,
    content,
    watermark,
    setWatermark,
    showSource,
    setShowSource,
    showRating,
    setShowRating,
    showOneLiner,
    setShowOneLiner,
    revealSpoiler,
    setRevealSpoiler,
    spoilerToggle,
  };
}

export type ExportModel = ReturnType<typeof useExportModel>;

/** 감독 / 저자 이름 (내보내기 카드 한 줄) */
function peopleLine(work: WorkDetail['work']): string | null {
  const role = work.type === 'movie' ? 'director' : 'author';
  const names = work.creators.filter((c) => c.role === role).map((c) => c.name);
  if (!names.length) return null;
  return work.type === 'movie' ? `감독 ${names.join(', ')}` : names.join(', ');
}
