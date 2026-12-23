import { test } from "node:test";
import assert from "node:assert/strict";
import { progressOf, resumeKind, sortFact } from "#lib/core/mediaFacts.ts";
import type { Manga } from "#lib/types/index.ts";

const m = (extra: Partial<Manga> = {}) => ({ id: "1", title: "t", ...extra }) as Manga;

test("progress counts read chapters and caps unread at the total", () => {
  assert.equal(progressOf(m()), null);
  assert.deepEqual(progressOf(m({ chapters: { totalCount: 10 }, unreadCount: 3 })), { read: 7, total: 10, unread: 3 });
  assert.deepEqual(progressOf(m({ chapters: { totalCount: 4 }, unreadCount: 9 })), { read: 0, total: 4, unread: 4 });
});

test("the resume button starts, continues or rereads", () => {
  assert.equal(resumeKind(null), "start");
  assert.equal(resumeKind({ read: 0, total: 5, unread: 5 }), "start");
  assert.equal(resumeKind({ read: 2, total: 5, unread: 3 }), "continue");
  assert.equal(resumeKind({ read: 5, total: 5, unread: 0 }), "reread");
});

test("the sort fact follows the sort, and is left out when the title has no value for it", () => {
  const item = m({ lastReadAt: 100, addedAt: 50, latestUploadedChapter: { uploadDate: "300" } as Manga["latestUploadedChapter"] });
  assert.deepEqual(sortFact(item, "lastRead"), { kind: "read", at: 100 });
  assert.deepEqual(sortFact(item, "dateAdded"), { kind: "added", at: 50 });
  assert.deepEqual(sortFact(item, "latestUploaded"), { kind: "uploaded", at: 300 });
  assert.equal(sortFact(item, "latestFetched"), null);
  assert.equal(sortFact(item, "az"), null);
});
