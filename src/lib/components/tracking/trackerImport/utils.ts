import type { LibraryEntry } from "#lib/server-adapters/types.ts";
import type { TrackerLibraryEntry } from "#lib/server-adapters/types.ts";
import type { ImportLedger } from "./types";
import { MATCH_THRESHOLD } from "./types";

export function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export function titleSimilarity(a: string, b: string): number {
  const norm = (s: string) =>
    s.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(Boolean);
  const wordsA = new Set(norm(a));
  const wordsB = new Set(norm(b));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  const intersection = [...wordsA].filter(w => wordsB.has(w)).length;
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
 * Returns the best matching local entry and its similarity score, or null if no
 * match exceeds the threshold. */
export function matchLocalLibrary(
  remote: TrackerLibraryEntry,
  local: LibraryEntry[],
  threshold: number = MATCH_THRESHOLD,
): { entry: LibraryEntry; similarity: number } | null {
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
  if (best && best.similarity >= threshold) return best;
  return null;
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
