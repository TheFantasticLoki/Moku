import type { Manga } from "#lib/types/index.ts";
import type { ContentType, LibraryEntry, TrackerLibraryEntry } from "#lib/server-adapters/types.ts";

export type Phase = "pick-target" | "matching" | "assign" | "importing" | "done";
export type BindMode = "auto" | "manual" | "exclude";
export type EntryStatus = "pending" | "searching" | "found" | "no-match" | "already" | "linked" | "skipped" | "imported" | "failed";

export interface EntryResult {
  remote: TrackerLibraryEntry;
  match: Manga | null;
  libraryMatch: LibraryEntry | null;
  libraryMatchConfidence: LibraryMatchConfidence | null;
  libraryMatchSimilarity: number;
  similarity: number;
  status: EntryStatus;
  sourceId: string | null;
  error?: string;
  fresh?: boolean;
}

export interface CachedMatch {
  title: string;
  thumbnailUrl: string;
  sourceEntryId: string;
  extensionId: string;
  inLibrary: boolean;
}

export interface CachePayload {
  v: number;
  trackerKey: string;
  contentType?: ContentType;
  sourceId: string;
  statuses: string[];
  entries: Array<{
    remote: TrackerLibraryEntry;
    match: CachedMatch | null;
    similarity: number;
    status: EntryStatus;
    sourceId: string | null;
    error?: string;
  }>;
  searchDone: number;
  searchTotal: number;
}

export interface ImportLedger {
  v: number;
  lastStatuses: string[];
  lastSeen: Record<string, string[]>;
  lastFetchedAt: number;
}

export const CACHE_VER = 1;
export const LEDGER_VER = 1;

export const EMPTY_LEDGER: ImportLedger = { v: LEDGER_VER, lastStatuses: [], lastSeen: {}, lastFetchedAt: 0 };

export const SEARCH_GAP_MS = 2000;
export const SEARCH_QUERY_GAP_MS = 500;
export const ANILIST_GAP_MS = 1200;
export const SNAPSHOT_TTL_MS = 15 * 60 * 1000;
/**
 * Minimum title similarity required to treat a remote entry as a match.
 *
 * Raised from 0.3 to 0.55: a 30% word overlap (e.g. a short "Level 1" / "Lv 1"
 * alias sharing tokens with a longer title) was being auto-linked to the wrong
 * story. With content-token filtering in titleSimilarity(), legitimate identity
 * matches score much higher (exact/same-work ≈ 1.0), so 0.55 is a safe floor
 * for auto-matching while still letting genuine matches through.
 *
 * Used as:
 *  - default threshold for matchLocalLibrary() (library-entry matching)
 *  - "found" vs "no-match" cutoff in matchOnSource() (source auto-import)
 */
export const MATCH_THRESHOLD = 0.55;

/**
 * Similarity at which the source search loop can stop early: a match this good
 * is unlikely to be improved by querying additional titles/aliases. Kept equal
 * to MATCH_THRESHOLD so the early-exit and the "found" cutoff are consistent.
 */
export const GOOD_ENOUGH = 0.55;

/** Confidence tiers for library title matching. */
export const LIBRARY_MATCH_HIGH = 0.8;   // auto-link / pre-confirm
export const LIBRARY_MATCH_MEDIUM = 0.55; // show for review
export const LIBRARY_MATCH_LOW = 0.3;    // below this: not a match

export type LibraryMatchConfidence = "high" | "medium" | "low";
