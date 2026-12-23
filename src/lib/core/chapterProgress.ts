// Fork only: how far into a chapter or episode the user is, in the unit each content type reads in. No i18n, so it can be tested.
import type { ContentType } from "#lib/server-adapters/types.ts";
import type { Chapter } from "#lib/types/index.ts";

// How far into an unfinished chapter or episode the user is: a page for manga, time left for anime, a percentage for novels and for manga whose page count isn't known yet.
export type UnitProgress =
  | { kind: "page"; page: number }
  | { kind: "time"; secondsLeft: number }
  | { kind: "percent"; fraction: number };

export function unitProgress(ch: Chapter, type: ContentType | null | undefined): UnitProgress | null {
  if (ch.read) return null;
  const saved = ch.saved;
  if (type === "ANIME") {
    const pos = saved?.positionSeconds ?? 0, dur = saved?.durationSeconds ?? 0;
    if (pos > 0 && dur > 0) return { kind: "time", secondsLeft: Math.max(0, dur - pos) };
  }
  const page = ch.lastPageRead ?? 0;
  if (type !== "ANIME" && type !== "NOVEL" && page > 0) return { kind: "page", page };
  const f = saved?.fraction ?? 0;
  if (f > 0 && f < 1) return { kind: "percent", fraction: f };
  return null;
}

// 1:05:09, 8:31
export function clock(seconds: number): string {
  const s = Math.round(seconds), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return `${h > 0 ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(r).padStart(2, "0")}`;
}
