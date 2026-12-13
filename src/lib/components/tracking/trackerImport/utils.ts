import type { LibraryEntry } from "#lib/server-adapters/types.ts";
import type { TrackerLibraryEntry } from "#lib/server-adapters/types.ts";
import type { ImportLedger } from "./types";
import {
  MATCH_THRESHOLD,
  LIBRARY_MATCH_HIGH,
  LIBRARY_MATCH_MEDIUM,
  LIBRARY_MATCH_LOW,
  type LibraryMatchConfidence,
} from "./types";

export function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/** Tokens that describe a volume / chapter / level / part of a work rather than
 * the work's identity. These must not drive a title match on their own, otherwise
 * a short alias like "Lv. 1" / "Level 1" / "Vol 1" can wrongly match a longer
 * title that merely happens to contain those tokens (e.g. "Level 1 Player"). */
const LEVEL_TOKENS = new Set([
  // Release / volume / chapter markers (identify a release, not the story).
  "lv",
  "lvl",
  "level",
  "vol",
  "volume",
  "ch",
  "chapter",
  "ep",
  "episode",
  "part",
  "pt",
  "no",
  "num",
  "number",
  "tomo",
  "cap",
  "capitulo",
  "chap",
  // Medium / format descriptors — these do not identify a work on their own, so
  // a title that is only a medium marker (e.g. "... @COMIC") must not match
  // another title that merely happens to contain the same token.
  "comic",
  "comics",
  "manga",
  "manhwa",
  "manhua",
  "webtoon",
  "webcomic",
  "novel",
  "ln",
  "light-novel",
  "lightnovel",
  "oneshot",
  "one-shot",
  "doujinshi",
  "anthology",
  "omnibus",
]);

const norm = (s: string): string[] =>
  s.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(Boolean);

/** Content tokens of a title: level/volume/chapter/episode markers and standalone
 * numbers are dropped because they identify a release, not the story itself. */
function contentTokens(s: string): Set<string> {
  const out = new Set<string>();
  for (const t of norm(s)) {
    if (LEVEL_TOKENS.has(t)) continue;
    if (/^\d+$/.test(t)) continue;
    out.add(t);
  }
  return out;
}

// TODO: titleSimilarity (Jaccard over content words) is duplicated elsewhere:
//   src/lib/core/cover/autoLinkWorker.ts          (threshold 0.65)
//   src/lib/components/shared/manga/SeriesLinkPanel.svelte
//   src/lib/components/shared/manga/MigrateModal.svelte
//   src/lib/components/extensions/panels/SourceMigrateModal.svelte
// Those copies share the same false-match risk with level/volume/chapter tokens
// (e.g. "Level 1" matching "Level 1 Player"). Consider extracting a shared
// content-token helper and applying the same filter across all of them.
/** Title similarity based on shared content words (Jaccard over content tokens).
 * Level/volume/chapter markers and standalone numbers are ignored so that short
 * release designators (e.g. "Lv. 1", "Level 1", "Vol 1") cannot by themselves
 * produce a false match against a longer title that contains them. Returns 0 when
 * either side has no meaningful content tokens or they share none.
 *
 * Short-title guard: very short titles/aliases (fewer than 3 content tokens) must
 * match exactly — they can't be a subset of a longer title.
 *
 * Disparity guard: when the shorter title is fully contained in the longer one but
 * represents less than ~75% of the longer title's tokens, the longer title has lots
 * of distinctive text the shorter one lacks (e.g. a "SSS Rank" alias vs a full
 * 20-token title). Returns 0 — they're likely different stories.
 */
export function titleSimilarity(a: string, b: string): number {
  const wordsA = contentTokens(a);
  const wordsB = contentTokens(b);
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  const intersection = [...wordsA].filter(w => wordsB.has(w)).length;
  if (intersection === 0) return 0;

  const minSize = Math.min(wordsA.size, wordsB.size);
  const maxSize = Math.max(wordsA.size, wordsB.size);

  // Short-title guard: very short titles/aliases must match exactly — they
  // can't be a subset of a longer title.
  if (minSize < 3) {
    return minSize === maxSize && intersection === minSize ? 1 : 0;
  }

  // Disparity guard: when the shorter title is fully contained in the longer
  // one but represents less than ~75% of the longer title's tokens, the
  // longer title has lots of distinctive text the shorter one lacks (e.g. a
  // "SSS Rank" alias vs a full 20-token title). Don't match — they're likely
  // different stories.
  if (maxSize > minSize && intersection === minSize && minSize / maxSize < 0.75) {
    return 0;
  }

  return intersection / new Set([...wordsA, ...wordsB]).size;
}

export function statusToTrack(statusMap: { remoteKey: string; value: number }[], s: string): number {
  const normalized = s.trim();
  for (const m of statusMap) {
    if (m.remoteKey.toLowerCase() === normalized.toLowerCase()) return m.value;
  }
  return 2;
}

export function searchQueries(remote: TrackerLibraryEntry): string[] {
  const out: string[] = [];
  for (const t of [remote.titleEnglish, remote.titleRomaji, remote.titleNative, remote.title, ...(remote.aliases ?? [])]) {
    const s = (t ?? "").trim();
    if (s && !out.includes(s)) out.push(s);
  }
  return out;
}

export function displayTitle(remote: TrackerLibraryEntry): string {
  return (remote.titleEnglish || remote.title || remote.titleRomaji || "Untitled").trim();
}

export function displaySub(remote: TrackerLibraryEntry): string | null {
  const primary = displayTitle(remote);
  const romaji = (remote.titleRomaji ?? "").trim();
  if (romaji && romaji !== primary) return romaji;
  const native = (remote.titleNative ?? "").trim();
  if (native && native !== primary) return native;
  for (const alias of remote.aliases ?? []) {
    const a = alias.trim();
    if (a && a !== primary) return a;
  }
  return null;
}

/** Returns the remote status text only when there is no alternate title to show.
 * Used as a fallback so the entry row isn't blank, but never as a substitute for
 * an actual alternate title. */
export function displaySubFallback(remote: TrackerLibraryEntry, progressWord: string): string | null {
  if (displaySub(remote)) return null;
  const status = (remote.status ?? "").trim();
  if (!status) return null;
  return `${status} · ${progressWord} ${remote.progress}`;
}

export function scoreHit(remote: TrackerLibraryEntry, resultTitle: string): number {
  let best = 0;
  for (const q of searchQueries(remote)) {
    const s = titleSimilarity(q, resultTitle);
    if (s > best) best = s;
  }
  return best;
}

export function previouslySeenIds(ledger: ImportLedger): Set<string> {
  return new Set(Object.values(ledger.lastSeen).flat());
}

/** Match a remote tracker entry against local library entries by title similarity.
 * Returns the best matching local entry, its similarity score, and a confidence tier,
 * or null if no match exceeds the low threshold. */
export function matchLocalLibrary(
  remote: TrackerLibraryEntry,
  local: LibraryEntry[],
  threshold: number = MATCH_THRESHOLD,
): { entry: LibraryEntry; similarity: number; confidence: LibraryMatchConfidence } | null {
  let best: { entry: LibraryEntry; similarity: number } | null = null;
  for (const m of local) {
    const candidates = [m.title, ...(m.names ?? []).map(n => n.name), ...(m.sources ?? []).map(s => s.title)];
    for (const c of candidates) {
      const s = scoreHit(remote, c);
      if (s > (best?.similarity ?? 0)) {
        best = { entry: m, similarity: s };
      }
      if (s >= 1.0) break;
    }
    if (best && best.similarity >= 1.0) break;
  }
  if (!best || best.similarity < threshold) return null;
  const confidence: LibraryMatchConfidence =
    best.similarity >= LIBRARY_MATCH_HIGH ? "high"
    : best.similarity >= LIBRARY_MATCH_MEDIUM ? "medium"
    : "low";
  return { entry: best.entry, similarity: best.similarity, confidence };
}

/** Count how many remote entries match local library entries by title similarity
 * (even without a track link). Returns { matched, unmatched }. */
export function countLocalMatches(
  remote: TrackerLibraryEntry[],
  local: LibraryEntry[],
  threshold: number = MATCH_THRESHOLD,
): { matched: number; unmatched: number } {
  let matched = 0;
  for (const r of remote) {
    if (matchLocalLibrary(r, local, threshold)) matched++;
  }
  return { matched, unmatched: remote.length - matched };
}
