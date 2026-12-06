import { useMutation, useQuery } from '@tanstack/react-query';

import {
  deleteQuote,
  fetchAllQuotes,
  fetchWorkQuotes,
  saveQuote,
  type SaveQuoteInput,
} from '@/repositories/quotes';
import {
  deleteReview,
  fetchAllReviews,
  fetchWorkReviews,
  saveReview,
  type SaveReviewInput,
} from '@/repositories/reviews';

import { queryClient } from './client';
import { queryKeys } from './keys';

export type { QuoteFeedItem } from '@/repositories/quotes';
export type { ReviewFeedItem } from '@/repositories/reviews';
export {
  clearReviewDraft,
  loadReviewDraft,
  reviewDraftKey,
  saveReviewDraft,
} from '@/repositories/drafts';

// ───────────────────────── 리뷰 ─────────────────────────

/** 04 · 04-1 · 06 */
export function useWorkReviews(workId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.reviews.byWork(workId ?? ''),
    queryFn: () => fetchWorkReviews(workId!),
    enabled: !!workId,
  });
}

/** 19 리뷰 모아보기 */
export function useAllReviews() {
  return useQuery({ queryKey: queryKeys.reviews.feed, queryFn: fetchAllReviews });
}

/** 리뷰·평점이 바뀌면 상세(회차 평점)·목록도 새로 받음 */
function invalidateReviews(workId: string) {
  queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.works.detail(workId) });
  queryClient.invalidateQueries({ queryKey: queryKeys.records.all });
}

export function useSaveReview(workId: string) {
  return useMutation({
    mutationFn: (input: SaveReviewInput) => saveReview(input),
    onSettled: () => invalidateReviews(workId),
  });
}

export function useDeleteReview(workId: string) {
  return useMutation({
    mutationFn: (reviewId: string) => deleteReview(reviewId),
    onSettled: () => invalidateReviews(workId),
  });
}

// ───────────────────────── 문장 카드 ─────────────────────────

/** 04 · 04-2 · 13 */
export function useWorkQuotes(workId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.quotes.byWork(workId ?? ''),
    queryFn: () => fetchWorkQuotes(workId!),
    enabled: !!workId,
  });
}

/** 20 문장 카드 모아보기 */
export function useAllQuotes() {
  return useQuery({ queryKey: queryKeys.quotes.feed, queryFn: fetchAllQuotes });
}

/** 카드가 바뀌면 리스트(08)의 문장 수·검색도 새로 받음 */
function invalidateQuotes() {
  queryClient.invalidateQueries({ queryKey: queryKeys.quotes.all });
  queryClient.invalidateQueries({ queryKey: queryKeys.records.list });
}

export function useSaveQuote(workId: string) {
  return useMutation({
    mutationFn: (input: Omit<SaveQuoteInput, 'workId'>) => saveQuote({ ...input, workId }),
    onSettled: invalidateQuotes,
  });
}

export function useDeleteQuote() {
  return useMutation({
    mutationFn: (quoteId: string) => deleteQuote(quoteId),
    onSettled: invalidateQuotes,
  });
}
