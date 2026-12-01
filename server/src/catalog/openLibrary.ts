import { artColorFromId } from './artColor.js';
import type { MediaItem } from './types.js';

type OlDoc = {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  subject?: string[];
  edition_count?: number;
  ratings_average?: number;
  ratings_count?: number;
  already_read_count?: number;
  want_to_read_count?: number;
};

const POPULAR_BROWSE_QUERY = 'subject:fiction language:eng';
let openLibraryHealthy = true;

export function isOpenLibraryHealthy(): boolean {
  return openLibraryHealthy;
}

function workIdFromKey(key?: string): string | null {
  if (!key) return null;
  const m = /\/works\/([^/]+)/.exec(key);
  return m?.[1] ?? key.replace(/\//g, '-');
}

function coverUrl(coverId?: number): string | undefined {
  if (!coverId) return undefined;
  return `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
}

function popularityFromDoc(doc: OlDoc): number {
  const ratings = typeof doc.ratings_count === 'number' ? doc.ratings_count : 0;
  const editions = typeof doc.edition_count === 'number' ? doc.edition_count : 0;
  const want = typeof doc.want_to_read_count === 'number' ? doc.want_to_read_count : 0;
  const read = typeof doc.already_read_count === 'number' ? doc.already_read_count : 0;
  // Scale into a TMDB-like range so rankAndDedupe can prefer known titles.
  return ratings * 2 + editions + want * 0.25 + read * 0.5;
}

function toMediaItem(doc: OlDoc): MediaItem | null {
  const workId = workIdFromKey(doc.key);
  if (!workId || !doc.title) return null;
  const id = `ol-book-${workId}`;
  return {
    id,
    type: 'book',
    title: doc.title,
    subtitle: doc.author_name?.[0],
    year: doc.first_publish_year,
    genres: (doc.subject ?? []).filter((s) => s.length < 40).slice(0, 5),
    artColor: artColorFromId(id),
    imageUrl: coverUrl(doc.cover_i),
    popularity: popularityFromDoc(doc),
  };
}

export function parseOpenLibraryId(id: string): string | null {
  const m = /^ol-book-(.+)$/.exec(id);
  return m?.[1] ?? null;
}

async function searchDocs(query: string, limit = 20): Promise<MediaItem[]> {
  const q = query.trim() || POPULAR_BROWSE_QUERY;
  const url = new URL('https://openlibrary.org/search.json');
  url.searchParams.set('q', q);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set(
    'fields',
    'key,title,author_name,first_publish_year,cover_i,subject,edition_count,ratings_average,ratings_count,already_read_count,want_to_read_count',
  );

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Open Library ${res.status}`);
  const data = (await res.json()) as { docs?: OlDoc[] };
  openLibraryHealthy = true;
  return (data.docs ?? []).map(toMediaItem).filter((x): x is MediaItem => Boolean(x));
}

export async function openLibrarySearch(query: string): Promise<MediaItem[]> {
  try {
    return await searchDocs(query, 20);
  } catch (error) {
    openLibraryHealthy = false;
    throw error;
  }
}

export async function openLibraryGetById(id: string): Promise<MediaItem | null> {
  const workId = parseOpenLibraryId(id);
  if (!workId) return null;

  try {
    const res = await fetch(`https://openlibrary.org/works/${workId}.json`);
    if (!res.ok) {
      openLibraryHealthy = false;
      return null;
    }
    const work = (await res.json()) as {
      title?: string;
      covers?: number[];
      subjects?: string[];
      authors?: Array<{ author?: { key?: string } }>;
    };

    let authorName: string | undefined;
    const authorKey = work.authors?.[0]?.author?.key;
    if (authorKey) {
      try {
        const authorRes = await fetch(`https://openlibrary.org${authorKey}.json`);
        if (authorRes.ok) {
          const author = (await authorRes.json()) as { name?: string };
          authorName = author.name;
        }
      } catch {
        // optional
      }
    }

    openLibraryHealthy = true;
    return {
      id,
      type: 'book',
      title: work.title ?? 'Untitled',
      subtitle: authorName,
      genres: (work.subjects ?? []).filter((s) => s.length < 40).slice(0, 6),
      artColor: artColorFromId(id),
      imageUrl: work.covers?.[0] ? coverUrl(work.covers[0]) : undefined,
    };
  } catch {
    openLibraryHealthy = false;
    return null;
  }
}

/** Author + subject based similar titles (Open Library has no /similar endpoint). */
export async function openLibrarySimilar(seed: MediaItem): Promise<MediaItem[]> {
  const queries: string[] = [];
  if (seed.subtitle?.trim()) {
    queries.push(`author:"${seed.subtitle.trim()}"`);
  }
  for (const subject of seed.genres.slice(0, 2)) {
    const cleaned = subject.trim();
    if (cleaned) queries.push(`subject:"${cleaned}"`);
  }
  if (queries.length === 0) {
    queries.push(seed.title);
  }

  const batches = await Promise.all(
    queries.map(async (q) => {
      try {
        return await searchDocs(q, 12);
      } catch {
        return [] as MediaItem[];
      }
    }),
  );

  const seen = new Set<string>([seed.id]);
  const out: MediaItem[] = [];
  for (const batch of batches) {
    for (const item of batch) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
      if (out.length >= 12) return out;
    }
  }
  return out;
}
