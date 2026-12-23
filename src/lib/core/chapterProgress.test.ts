import { test } from "node:test";
import assert from "node:assert/strict";
import { clock, unitProgress } from "#lib/core/chapterProgress.ts";
import type { Chapter } from "#lib/types/index.ts";

const ch = (o: Partial<Chapter>): Chapter => ({ id: "1", name: "", chapterNumber: 1, sourceOrder: 1, read: false, downloaded: false, bookmarked: false, pageCount: 0, mangaId: "m", ...o });

test("progress is a page for manga, time left for anime, a percentage otherwise", () => {
  assert.deepEqual(unitProgress(ch({ lastPageRead: 12 }), "MANGA"), { kind: "page", page: 12 });
  assert.deepEqual(unitProgress(ch({ saved: { fraction: 0.5, positionSeconds: 600, durationSeconds: 1440 } }), "ANIME"), { kind: "time", secondsLeft: 840 });
  assert.deepEqual(unitProgress(ch({ saved: { fraction: 0.4, positionSeconds: null, durationSeconds: null } }), "NOVEL"), { kind: "percent", fraction: 0.4 });
  assert.equal(unitProgress(ch({ read: true, lastPageRead: 3 }), "MANGA"), null);
  assert.equal(unitProgress(ch({}), "MANGA"), null);
});

test("clock pads minutes only past an hour", () => {
  assert.equal(clock(511), "8:31");
  assert.equal(clock(3909), "1:05:09");
});
