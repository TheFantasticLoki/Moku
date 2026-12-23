// What a title's hover strip and preview panel say, worked out as data so both say the same thing. Pure, so it runs in node:test.
import type { Manga } from "#lib/types/index.ts";
import type { LibrarySortOption } from "#lib/core/librarySort.ts";

export interface Progress { read: number; total: number; unread: number }

export function progressOf(m: Pick<Manga, "unreadCount" | "chapters">): Progress | null {
  const total = m.chapters?.totalCount ?? 0;
  if (!total) return null;
  const unread = Math.min(m.unreadCount ?? 0, total);
  return { read: total - unread, total, unread };
}

export type SortFactKind = "read" | "added" | "fetched" | "uploaded";

// The value the library is sorted by, when the card doesn't already show it, so every sort is visibly doing something.
export function sortFact(m: Manga, mode: LibrarySortOption | undefined): { kind: SortFactKind; at: number } | null {
  const at = (kind: SortFactKind, v: number | undefined) => (v ? { kind, at: v } : null);
  switch (mode) {
    case "lastRead":       return at("read", m.lastReadAt);
    case "dateAdded":      return at("added", m.addedAt);
    case "latestFetched":  return at("fetched", m.latestChapterSeenAt);
    case "latestUploaded": return at("uploaded", Number(m.latestUploadedChapter?.uploadDate ?? 0) || undefined);
    default:               return null;
  }
}

export type ResumeKind = "start" | "continue" | "reread";

export function resumeKind(p: Progress | null): ResumeKind {
  if (!p || p.read === 0) return "start";
  return p.unread === 0 ? "reread" : "continue";
}
