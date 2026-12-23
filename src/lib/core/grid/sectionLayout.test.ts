import { test } from "node:test";
import assert from "node:assert/strict";
import { anchorAt, columnsFor, computeLayout, indexRange, itemTop, moveFocus, moveForKey, moveIndex, rowOfItem, rowsPerPage, visibleRows } from "#lib/core/grid/sectionLayout.ts";

const one = (count: number) => [{ key: "all", count, header: false }];

test("columns fit like CSS auto-fill with a minimum width", () => {
  assert.equal(columnsFor(1000, 145, 16), 6);
  assert.equal(columnsFor(145, 145, 16), 1);
  assert.equal(columnsFor(100, 145, 16), 1);
  assert.equal(columnsFor(306, 145, 16), 2);
  assert.equal(columnsFor(0, 145, 16), 1);
});

test("items wrap into rows separated by the gap", () => {
  const l = computeLayout({ width: 1000, gap: 16, itemHeight: 250, headerHeight: 30, minItemWidth: 145, segments: one(13) });
  assert.equal(l.columns, 6);
  assert.equal(l.itemWidth, (1000 - 16 * 5) / 6);
  assert.equal(l.rows.length, 3);
  assert.deepEqual(l.rows.map(r => r.top), [0, 266, 532]);
  assert.equal(l.height, 782);
  const last = l.rows[2];
  assert.equal(last.kind === "items" && [last.start, last.end].join(), "12,13");
});

test("a list is one column", () => {
  const l = computeLayout({ width: 800, gap: 8, itemHeight: 70, headerHeight: 0, columns: 1, segments: one(3) });
  assert.equal(l.columns, 1);
  assert.equal(l.itemWidth, 800);
  assert.equal(l.height, 70 * 3 + 8 * 2);
});

test("each section gets a header row and starts on a new row", () => {
  const l = computeLayout({
    width: 1000, gap: 10, itemHeight: 100, headerHeight: 20, minItemWidth: 145,
    segments: [{ key: "a", count: 7, header: true }, { key: "b", count: 2, header: true }],
  });
  assert.deepEqual(l.rows.map(r => r.kind), ["header", "items", "items", "header", "items"]);
  const b = l.rows[4];
  assert.ok(b.kind === "items");
  assert.equal(b.start, 7);
  assert.equal(b.end, 9);
  assert.equal(rowOfItem(l, 6), 2);
  assert.equal(rowOfItem(l, 7), 4);
  assert.equal(rowOfItem(l, 9), -1);
});

test("visible rows cover the viewport plus overscan", () => {
  const l = computeLayout({ width: 1000, gap: 0, itemHeight: 100, headerHeight: 0, minItemWidth: 145, segments: one(6 * 50) });
  assert.deepEqual(visibleRows(l, 0, 250), { first: 0, last: 2 });
  assert.deepEqual(visibleRows(l, 1000, 250), { first: 10, last: 12 });
  assert.deepEqual(visibleRows(l, 1000, 250, 200), { first: 8, last: 14 });
  assert.deepEqual(visibleRows(l, 99999, 250), { first: 0, last: -1 });
  assert.deepEqual(visibleRows(computeLayout({ width: 1000, gap: 0, itemHeight: 100, headerHeight: 0, segments: [] }), 0, 500), { first: 0, last: -1 });
  // A row ending above the top edge, or starting at the bottom edge, is out of view.
  const gapped = computeLayout({ width: 1000, gap: 20, itemHeight: 100, headerHeight: 0, minItemWidth: 145, segments: one(60) });
  assert.deepEqual(visibleRows(gapped, 120, 100), { first: 1, last: 1 });
});

test("an anchor finds the item at the top and where its row sits", () => {
  const l = computeLayout({ width: 1000, gap: 20, itemHeight: 100, headerHeight: 0, minItemWidth: 145, segments: one(60) });
  assert.deepEqual(anchorAt(l, 0), { index: 0, offset: 0 });
  assert.deepEqual(anchorAt(l, 130), { index: 6, offset: -10 });
  assert.deepEqual(anchorAt(l, 115), { index: 6, offset: 5 });
  // A row mostly scrolled past doesn't count as the top one.
  assert.deepEqual(anchorAt(l, 60), { index: 6, offset: 60 });
  assert.equal(anchorAt(l, 99999), null);
  assert.equal(itemTop(l, 13), 240);
  assert.equal(itemTop(l, 60), null);
});

test("a header can sit closer to its items than rows sit to each other", () => {
  const l = computeLayout({
    width: 400, gap: 16, headerGap: 4, itemHeight: 100, headerHeight: 30, columns: 4,
    segments: [{ key: "a", count: 5, header: true }, { key: "b", count: 1, header: true }],
  });
  assert.deepEqual(l.rows.map(r => r.top), [0, 34, 150, 266, 300]);
  assert.equal(l.height, 400);
});


// 4 columns, 10 items: rows hold 0-3, 4-7 and 8-9.
const grid = computeLayout({ width: 400, gap: 0, itemHeight: 100, headerHeight: 20, columns: 4, segments: [{ key: "all", count: 10, header: false }] });

test("left and right run through the rows in reading order and stop at the ends", () => {
  assert.equal(moveIndex(grid, 3, "right"), 4);
  assert.equal(moveIndex(grid, 4, "left"), 3);
  assert.equal(moveIndex(grid, 0, "left"), 0);
  assert.equal(moveIndex(grid, 9, "right"), 9);
});

test("up and down keep the column, and a shorter last row takes its last item", () => {
  assert.equal(moveIndex(grid, 1, "down"), 5);
  assert.equal(moveIndex(grid, 5, "up"), 1);
  assert.equal(moveIndex(grid, 7, "down"), 9);
  assert.equal(moveIndex(grid, 9, "down"), 9);
  assert.equal(moveIndex(grid, 2, "up"), 2);
});

test("page moves go a viewport of rows at a time, and to the first or last item at the ends", () => {
  assert.equal(moveIndex(grid, 1, "pageDown", 2), 9);
  assert.equal(moveIndex(grid, 9, "pageUp", 2), 1);
  assert.equal(moveIndex(grid, 1, "pageUp", 2), 0);
  assert.equal(moveIndex(grid, 9, "pageDown", 2), 9);
  assert.equal(moveIndex(grid, 5, "home"), 0);
  assert.equal(moveIndex(grid, 5, "end"), 9);
});

test("moving between sections skips the header and keeps the column", () => {
  const l = computeLayout({
    width: 400, gap: 0, itemHeight: 100, headerHeight: 20, columns: 4,
    segments: [{ key: "a", count: 6, header: true }, { key: "b", count: 3, header: true }],
  });
  // Section a holds 0-3 and 4-5, section b holds 6-8 on its own row.
  assert.equal(moveIndex(l, 5, "down"), 7);
  assert.equal(moveIndex(l, 3, "down"), 5);
  assert.equal(moveIndex(l, 8, "up"), 5);
  assert.equal(moveIndex(l, 5, "right"), 6);
});

test("section moves go to the start of the next section, or back to this one's start and then the one before", () => {
  const l = computeLayout({
    width: 400, gap: 0, itemHeight: 100, headerHeight: 20, columns: 4,
    segments: [{ key: "a", count: 6, header: true }, { key: "empty", count: 0, header: true }, { key: "b", count: 3, header: true }],
  });
  assert.equal(moveIndex(l, 2, "sectionDown"), 6);
  assert.equal(moveIndex(l, 7, "sectionDown"), 7);
  assert.equal(moveIndex(l, 8, "sectionUp"), 6);
  assert.equal(moveIndex(l, 6, "sectionUp"), 0);
  assert.equal(moveIndex(l, 3, "sectionUp"), 0);
});

test("an empty grid has nowhere to go, and a lost index starts at the first item", () => {
  const empty = computeLayout({ width: 400, gap: 0, itemHeight: 100, headerHeight: 20, columns: 4, segments: [] });
  assert.equal(moveIndex(empty, 0, "down"), -1);
  assert.equal(moveIndex(grid, 42, "down"), 0);
});

test("rows per page counts the gap between rows", () => {
  const gapped = computeLayout({ width: 400, gap: 10, itemHeight: 90, headerHeight: 20, columns: 4, segments: [{ key: "all", count: 40, header: false }] });
  assert.equal(rowsPerPage(gapped, 450), 4);
  assert.equal(rowsPerPage(gapped, 50), 1);
});

test("keys map to moves, leaving Ctrl, Alt and Meta shortcuts alone", () => {
  assert.equal(moveForKey({ key: "ArrowDown" }), "down");
  assert.equal(moveForKey({ key: "PageUp" }), "pageUp");
  assert.equal(moveForKey({ key: "ArrowDown", ctrlKey: true }), "sectionDown");
  assert.equal(moveForKey({ key: "ArrowLeft", ctrlKey: true }), null);
  assert.equal(moveForKey({ key: "End", ctrlKey: true }), "end");
  assert.equal(moveForKey({ key: "ArrowLeft", altKey: true }), null);
  assert.equal(moveForKey({ key: "a" }), null);
});

test("a range covers both ends in either direction", () => {
  assert.deepEqual(indexRange(2, 5), [2, 3, 4, 5]);
  assert.deepEqual(indexRange(5, 2), [2, 3, 4, 5]);
  assert.deepEqual(indexRange(3, 3), [3]);
});

test("with headers as stops, up and down pass through each header and keep the column", () => {
  const l = computeLayout({
    width: 400, gap: 0, itemHeight: 100, headerHeight: 20, columns: 4,
    segments: [{ key: "a", count: 6, header: true }, { key: "shut", count: 0, header: true }, { key: "b", count: 3, header: true }],
  });
  // Rows: header a, items 0-3, items 4-5, header shut, header b, items 6-8.
  const item = (index: number) => ({ kind: "item", index }) as const;
  const head = (segment: number) => ({ kind: "header", segment }) as const;
  assert.deepEqual(moveFocus(l, item(1), "up"), head(0));
  assert.deepEqual(moveFocus(l, head(0), "down", 1, 1), item(1));
  assert.deepEqual(moveFocus(l, item(5), "down"), head(1));
  assert.deepEqual(moveFocus(l, head(1), "down", 1, 2), head(2));
  assert.deepEqual(moveFocus(l, head(2), "down", 1, 2), item(8));
  assert.deepEqual(moveFocus(l, head(2), "down", 1, 3), item(8));
  assert.deepEqual(moveFocus(l, head(0), "up"), head(0));
  assert.deepEqual(moveFocus(l, head(1), "left"), head(1));
  assert.deepEqual(moveFocus(l, item(3), "right"), item(4));
});

test("with headers as stops, section moves go to headers and Home and End to the first and last item", () => {
  const l = computeLayout({
    width: 400, gap: 0, itemHeight: 100, headerHeight: 20, columns: 4,
    segments: [{ key: "a", count: 6, header: true }, { key: "shut", count: 0, header: true }, { key: "b", count: 3, header: true }],
  });
  assert.deepEqual(moveFocus(l, { kind: "item", index: 5 }, "sectionUp"), { kind: "header", segment: 0 });
  assert.deepEqual(moveFocus(l, { kind: "item", index: 5 }, "sectionDown"), { kind: "header", segment: 1 });
  assert.deepEqual(moveFocus(l, { kind: "header", segment: 1 }, "sectionDown"), { kind: "header", segment: 2 });
  assert.deepEqual(moveFocus(l, { kind: "header", segment: 0 }, "sectionUp"), { kind: "header", segment: 0 });
  assert.deepEqual(moveFocus(l, { kind: "header", segment: 2 }, "home"), { kind: "item", index: 0 });
  assert.deepEqual(moveFocus(l, { kind: "header", segment: 0 }, "end"), { kind: "item", index: 8 });
  const allShut = computeLayout({ width: 400, gap: 0, itemHeight: 100, headerHeight: 20, columns: 4, segments: [{ key: "a", count: 0, header: true }, { key: "b", count: 0, header: true }] });
  assert.deepEqual(moveFocus(allShut, { kind: "header", segment: 0 }, "end"), { kind: "header", segment: 1 });
});
