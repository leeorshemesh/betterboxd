import { mediaService, rankAndDedupe } from '@/services/mediaService';
import type { DiaryEntry, MediaItem, MediaType, Review } from '@/types';

const HIGH_RATING = 4;
const FRIEND_RATING = 4.5;
const LIMIT = 16;
const SEEDS_PER_TYPE = 3;

export async function buildForYou(options: {
  diary: DiaryEntry[];
  friendReviews: Review[];
  listMediaIds: string[];
  /** When set, only recommend this media type and seed from matching diary entries. */
  mediaType?: MediaType;
}): Promise<MediaItem[]> {
  const loggedIds = new Set(options.diary.map((entry) => entry.media.id));
  const excluded = new Set([...loggedIds, ...options.listMediaIds]);
  const typeFilter = options.mediaType;

  const rated = options.diary
    .filter((entry) => (entry.rating ?? 0) >= HIGH_RATING)
    .filter((entry) => !typeFilter || entry.media.type === typeFilter)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));

  // Balance seeds across types so movies don't drown out books/music.
  const seeds: DiaryEntry[] = [];
  if (typeFilter) {
    seeds.push(...rated.slice(0, SEEDS_PER_TYPE));
  } else {
    const byType = new Map<MediaType, DiaryEntry[]>();
    for (const entry of rated) {
      const list = byType.get(entry.media.type) ?? [];
      if (list.length < SEEDS_PER_TYPE) {
        list.push(entry);
        byType.set(entry.media.type, list);
      }
    }
    for (const list of byType.values()) seeds.push(...list);
  }

  const similarBatches = await Promise.all(
    seeds.map(async (entry) => {
      try {
        return await mediaService.similar(entry.media.id);
      } catch {
        return [] as MediaItem[];
      }
    }),
  );

  const fromTaste = similarBatches
    .flat()
    .filter((item) => !excluded.has(item.id))
    .filter((item) => !typeFilter || item.type === typeFilter);

  const fromFriends: MediaItem[] = [];
  for (const review of options.friendReviews) {
    if (review.rating < FRIEND_RATING) continue;
    const media = review.media;
    if (!media || excluded.has(media.id)) continue;
    if (typeFilter && media.type !== typeFilter) continue;
    fromFriends.push(media);
  }

  // Prefer friend picks first (social signal), then taste-based similar.
  let items = rankAndDedupe([...fromFriends, ...fromTaste]).slice(0, LIMIT);

  // Sparse personal data: fill with popular browse for the requested type.
  if (items.length < 6) {
    try {
      const popular = await mediaService.search({ query: '', type: typeFilter });
      const seen = new Set(items.map((item) => item.id));
      for (const item of popular) {
        if (excluded.has(item.id) || seen.has(item.id)) continue;
        if (typeFilter && item.type !== typeFilter) continue;
        items.push(item);
        seen.add(item.id);
        if (items.length >= LIMIT) break;
      }
    } catch {
      // keep what we have
    }
  }

  return items.slice(0, LIMIT);
}
