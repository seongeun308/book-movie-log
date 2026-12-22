import type { StyleProp, ViewStyle } from 'react-native';

import { HeartButton } from '@/components/HeartButton';
import type { WorkDetail } from '@/queries/records';

import { useToggleFavorite } from './useToggleFavorite';

type Props = {
  data: WorkDetail;
  /** 지금 보고 있는 판본 (책) — 찜한 작품 목록의 표지 */
  editionId: string | null;
  cover: { uri: string | null; cacheKey?: string };
  style?: StyleProp<ViewStyle>;
};

/** 04 · W3 작품 상세의 하트 — 기록이 있든 없든 보임 */
export function WorkFavoriteButton({ data, editionId, cover, style }: Props) {
  const { ready, isFavorite, set } = useToggleFavorite();
  const { work, editions } = data;
  const favorite = isFavorite(work.id);
  const edition = work.type === 'book' ? (editionId ?? editions[0]?.id ?? null) : null;
  return (
    <HeartButton
      title={work.title}
      favorite={favorite}
      disabled={!ready}
      style={style}
      onPress={() =>
        set({
          workId: work.id,
          editionId: edition,
          favorite: !favorite,
          preview: {
            editionId: edition,
            type: work.type,
            title: work.title,
            creators: work.creators.filter((c) => c.role !== 'translator').map((c) => c.name),
            coverUrl: cover.uri,
            coverCacheKey: cover.cacheKey,
            source: work.source,
            sourceId: work.sourceId,
            groupKey: null,
            isbns: editions.flatMap((e) => (e.isbn13 ? [e.isbn13] : [])),
          },
        })
      }
    />
  );
}
