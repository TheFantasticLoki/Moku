// Fork only: the words a chapter row and grid tile show besides the chapter's own name, so ChapterList only gains a few calls.
import type { ContentType } from "#lib/server-adapters/types.ts";
export { unitProgress } from "#lib/core/chapterProgress.ts";
import type { Chapter } from "#lib/types/index.ts";
import type { Settings } from "#lib/types/settings.ts";
import { clock, type UnitProgress } from "#lib/core/chapterProgress.ts";
import { t } from "#lib/i18n/index.svelte.ts";
import { shortDate } from "#lib/core/util.ts";
import { currentLocale } from "#lib/i18n/index.svelte.ts";

export function progressLabel(p: UnitProgress | null): string {
  if (!p) return "";
  if (p.kind === "page") return t("series.chapterList.pageShort", { page: p.page });
  if (p.kind === "time") return t("series.chapterList.timeLeft", { time: clock(p.secondsLeft) });
  return t("series.chapterList.percentRead", { percent: Math.max(1, Math.round(p.fraction * 100)) });
}

// A chapter without a name of its own shows its number, such as "Ch.12" or "Ep.12".
export function chapterName(ch: Chapter, type: ContentType | null | undefined): string {
  const own = ch.name?.trim();
  if (own) return own;
  const n = ch.chapterNumber < 0 ? "–" : ch.chapterNumber % 1 === 0 ? ch.chapterNumber.toFixed(0) : String(ch.chapterNumber);
  return t(type === "ANIME" ? "series.header.episodeRef" : "series.header.chapterRef", { number: n });
}

export type ChapterDateStyle = Settings["chapterDateStyle"];

// auto leaves the year out for this year's dates, full always shows it, relative says how long ago.
export function chapterDate(v: string | null | undefined, style: ChapterDateStyle | undefined): string {
  if (!v) return "";
  if (style === "relative") {
    const at = new Date(v).getTime();
    return Number.isNaN(at) ? "" : relative(at);
  }
  if (style === "full") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(currentLocale(), { year: "numeric", month: "short", day: "numeric" });
  }
  return shortDate(v);
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [["year", 365 * 86400], ["month", 30 * 86400], ["week", 7 * 86400], ["day", 86400], ["hour", 3600], ["minute", 60]];

// "3 weeks ago", "last month", in the interface language, however long ago it was.
export function relative(at: number, now = Date.now()): string {
  const secs = (at - now) / 1000;
  const fmt = new Intl.RelativeTimeFormat(currentLocale(), { numeric: "auto" });
  for (const [unit, size] of UNITS) if (Math.abs(secs) >= size) return fmt.format(Math.round(secs / size), unit);
  return fmt.format(0, "minute");
}
