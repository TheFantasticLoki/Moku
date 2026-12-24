<script lang="ts" generics="T">
  // VirtualGrid for items split into sections, each under a header row. It's its own component so the plain VirtualGrid stays as it is.
  import { tick, untrack, type Snippet } from 'svelte'
  import type { HTMLAttributes } from 'svelte/elements'
  import { anchorAt, columnsFor, computeLayout, itemTop, moveFocus, moveForKey, rowsPerPage, visibleRows, type GridFocus, type Segment } from '#lib/core/grid/sectionLayout.ts'
  import { matchesItemKeybind } from '#lib/core/keybinds/keybindEngine.ts'
  import { DEFAULT_KEYBINDS } from '#lib/core/keybinds/defaultBinds.ts'
  import { settingsState } from '#lib/state/settings.svelte.ts'

  interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
    // Every section's items in order, leaving out those of collapsed sections, which have a count of 0.
    items:          T[]
    key:            (item: T) => string
    segments:       Segment[]
    // Given the item, its index, its tabindex (the grid is one tab stop) and its width.
    item:           Snippet<[T, number, number, number]>
    // Given the segment and its index. Headers are reached with the arrow keys and aren't tab stops.
    header:         Snippet<[Segment, number]>
    minItemWidth?:  number
    columns?:       number
    estimateHeight: (itemWidth: number) => number
    headerHeight?:  number
    // Space under a header; defaults to the gap between rows.
    headerGap?:     number
    overscan?:      number
    resetKey?:      unknown
    label?:         string
    isSelected?:    (item: T) => boolean
    // Shift with a move key: the page selects the range between two item keys, in shown order.
    onExtend?:      (order: string[], from: string, to: string) => void
  }

  let {
    items, key, segments, item, header, minItemWidth, columns, estimateHeight,
    headerHeight = 38, headerGap, overscan = 600, resetKey, label, isSelected, onExtend,
    onscroll: onUserScroll, class: className = '', ...rest
  }: Props = $props()

  let root: HTMLDivElement | undefined = $state()
  const menuBind = $derived(settingsState.settings.keybinds?.libraryMenu ?? DEFAULT_KEYBINDS.libraryMenu)
  let canvas: HTMLDivElement | undefined = $state()
  let width       = $state(0)
  let viewport    = $state(0)
  let gap         = $state(0)
  let scrollTop   = $state(0)
  let measured    = $state<number | null>(null)
  let scrolling   = $state(false)
  let active      = $state(0)
  let focusWithin = $state(false)
  // The segment whose header has focus, if one does.
  let focusedHeader = $state<number | null>(null)
  // The column focus was last in, so moving through a header lands back in it.
  let column = 0

  let anchor: { key: string; offset: number } | null = null

  const cols = $derived(columns ?? columnsFor(width, minItemWidth ?? 0, gap))
  const layout = $derived(computeLayout({
    width, gap, headerHeight, headerGap, segments, columns: cols,
    itemHeight: measured ?? estimateHeight(Math.max(0, (width - gap * (cols - 1)) / cols)),
  }))
  const indexByKey = $derived(new Map(items.map((it, i) => [key(it), i])))

  const range = $derived(visibleRows(layout, scrollTop, viewport, overscan))
  const inView = $derived(visibleRows(layout, scrollTop, viewport))
  const activeIndex = $derived(Math.min(active, items.length - 1))
  const firstInView = $derived.by(() => {
    for (let r = inView.first; r <= inView.last; r++) {
      const row = layout.rows[r]
      if (row.kind === 'items') return row.start
    }
    return 0
  })
  const activeRow = $derived(layout.rows.findIndex(r => r.kind === 'items' && activeIndex >= r.start && activeIndex < r.end))
  const tabStop = $derived(focusWithin || (activeRow >= inView.first && activeRow <= inView.last) ? activeIndex : firstInView)

  const rendered = $derived.by(() => {
    const out: number[] = []
    if (width === 0) return out
    for (let r = range.first; r <= range.last; r++) out.push(r)
    // What has focus stays mounted while it's scrolled away, so focus isn't lost.
    if (focusWithin && activeRow >= 0 && (activeRow < range.first || activeRow > range.last)) out.push(activeRow)
    const head = focusWithin && focusedHeader != null ? layout.rows.findIndex(r => r.kind === 'header' && r.segment === focusedHeader) : -1
    if (head >= 0 && (head < range.first || head > range.last) && head !== activeRow) out.push(head)
    // In row order, so a kept row that comes back into view isn't moved in the DOM, which would drop its focus.
    return out.sort((a, b) => a - b)
  })

  function offsetTop(): number {
    return canvas?.offsetTop ?? 0
  }

  let scrollTimer: ReturnType<typeof setTimeout> | undefined
  $effect(() => () => clearTimeout(scrollTimer))

  function onScroll(e: UIEvent & { currentTarget: EventTarget & HTMLDivElement }) {
    onUserScroll?.(e)
    if (!root) return
    scrolling = true
    clearTimeout(scrollTimer)
    scrollTimer = setTimeout(() => scrolling = false, 150)
    scrollTop = root.scrollTop - offsetTop()
    const a = scrollTop > 0 ? anchorAt(layout, scrollTop) : null
    anchor = a && items[a.index] ? { key: key(items[a.index]), offset: a.offset } : null
  }

  function revealRow(r: number) {
    const row = layout.rows[r]
    if (!row || !root) return
    const y = row.top + offsetTop()
    if (y < root.scrollTop) root.scrollTop = y
    else if (y + row.height > root.scrollTop + root.clientHeight) root.scrollTop = y + row.height - root.clientHeight
    scrollTop = root.scrollTop - offsetTop()
  }

  async function focusIndex(i: number) {
    const top = itemTop(layout, i)
    if (top == null || !root) return
    active = i
    revealRow(layout.rows.findIndex(r => r.kind === 'items' && i >= r.start && i < r.end))
    await tick()
    const cell = root.querySelector(`[data-vg-index="${i}"]`)
    ;(cell?.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true })
  }

  async function focusHeader(segment: number) {
    if (!root) return
    focusedHeader = segment
    revealRow(layout.rows.findIndex(r => r.kind === 'header' && r.segment === segment))
    await tick()
    const cell = root.querySelector(`[data-vg-header="${segment}"]`)
    ;(cell?.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true })
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.defaultPrevented) return
    const target = e.target as HTMLElement
    const cell = target.closest<HTMLElement>('[data-vg-index]')
    const head = target.closest<HTMLElement>('[data-vg-header]')
    if (!cell && !head) return
    if (cell && (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey) || matchesItemKeybind(e, menuBind))) {
      e.preventDefault()
      const r = target.getBoundingClientRect()
      target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + Math.min(r.height / 2, 48) }))
      return
    }
    if (e.shiftKey && !onExtend) return
    const move = moveForKey(e)
    if (!move) return
    const from: GridFocus = cell ? { kind: 'item', index: Number(cell.dataset.vgIndex) } : { kind: 'header', segment: Number(head!.dataset.vgHeader) }
    if (from.kind === 'item') {
      const row = layout.rows.find(r => r.kind === 'items' && from.index >= r.start && from.index < r.end)
      if (row?.kind === 'items') column = from.index - row.start
    }
    const to = moveFocus(layout, from, move, rowsPerPage(layout, viewport), column)
    if (!to) return
    e.preventDefault()
    // A range skips the headers between sections; a header reached with Shift only takes focus.
    if (e.shiftKey && from.kind === 'item' && to.kind === 'item') onExtend?.(items.map(key), key(items[from.index]), key(items[to.index]))
    if (to.kind === 'item') void focusIndex(to.index)
    else void focusHeader(to.segment)
  }

  // With nothing focused, an arrow key starts keyboard navigation in the grid on screen.
  function onWindowKeydown(e: KeyboardEvent) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    if (!e.key.startsWith('Arrow') || !root || items.length === 0) return
    if (document.activeElement && document.activeElement !== document.body) return
    const r = root.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) return
    if (!root.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) return
    e.preventDefault()
    void focusIndex(tabStop)
  }

  function onFocusIn(e: FocusEvent) {
    focusWithin = true
    const target = e.target as HTMLElement
    const cell = target.closest<HTMLElement>('[data-vg-index]')
    const head = target.closest<HTMLElement>('[data-vg-header]')
    if (cell) { active = Number(cell.dataset.vgIndex); focusedHeader = null }
    else if (head) focusedHeader = Number(head.dataset.vgHeader)
  }

  function onFocusOut(e: FocusEvent) {
    if (!root?.contains(e.relatedTarget as Node | null)) { focusWithin = false; focusedHeader = null }
  }

  $effect(() => {
    if (!root || !canvas) return
    const r = root, c = canvas
    const ro = new ResizeObserver(() => {
      viewport = r.clientHeight
      width = c.clientWidth
      gap = parseFloat(getComputedStyle(c).rowGap) || 0
    })
    ro.observe(r)
    ro.observe(c)
    return () => ro.disconnect()
  })

  $effect(() => {
    className
    columns
    if (canvas) gap = parseFloat(getComputedStyle(canvas).rowGap) || 0
  })

  // One mounted item row is measured and the rest laid out to match.
  let measuredRow: HTMLElement | null = null
  const rowObserver = new ResizeObserver(() => {
    if (measuredRow && measuredRow.offsetHeight > 0) measured = measuredRow.offsetHeight
  })
  $effect(() => {
    rendered
    if (!canvas || measuredRow?.isConnected) return
    if (measuredRow) rowObserver.unobserve(measuredRow)
    measuredRow = canvas.querySelector<HTMLElement>(':scope > .vg-items')
    if (measuredRow) rowObserver.observe(measuredRow)
  })
  $effect(() => () => rowObserver.disconnect())

  $effect(() => {
    resetKey
    untrack(() => {
      anchor = null
      active = 0
      if (root) root.scrollTop = 0
      scrollTop = 0
    })
  })

  $effect(() => {
    const l = layout
    const idx = indexByKey
    untrack(() => {
      if (!root || !anchor) return
      const i = idx.get(anchor.key)
      const top = i == null ? null : itemTop(l, i)
      if (top == null) return
      const target = top - anchor.offset + offsetTop()
      if (Math.abs(root.scrollTop - target) > 1) root.scrollTop = target
      scrollTop = root.scrollTop - offsetTop()
    })
  })
</script>

<svelte:window onkeydown={onWindowKeydown} />

<div
  bind:this={root}
  {...rest}
  class="vg {className}"
  class:vg-scrolling={scrolling}
  onscroll={onScroll}
  onkeydown={onKeydown}
  onfocusin={onFocusIn}
  onfocusout={onFocusOut}
>
  <div
    bind:this={canvas}
    class="vg-canvas"
    role="grid"
    aria-label={label}
    aria-rowcount={layout.rows.length}
    aria-colcount={cols}
    aria-multiselectable={isSelected ? true : undefined}
    style:height="{layout.height}px"
  >
    <!-- Keyed by row, so a header keeps its element, and its focus, when its section collapses. -->
    {#each rendered as r (layout.rows[r].key)}
      {@const row = layout.rows[r]}
      {#if row.kind === 'header'}
        <div class="vg-row vg-header" role="row" aria-rowindex={r + 1} style:transform="translateY({row.top}px)" style:height="{row.height}px">
          <div class="vg-header-cell" role="gridcell" aria-colspan={cols} data-vg-header={row.segment}>{@render header(segments[row.segment], row.segment)}</div>
        </div>
      {:else}
        <div
          class="vg-row vg-items"
          role="row"
          aria-rowindex={r + 1}
          style:transform="translateY({row.top}px)"
          style:grid-template-columns="repeat({cols}, minmax(0, 1fr))"
        >
          {#each items.slice(row.start, row.end) as it, j (key(it))}
            {@const i = row.start + j}
            <div class="vg-cell" role="gridcell" aria-colindex={j + 1} aria-selected={isSelected ? isSelected(it) : undefined} data-vg-index={i}>{@render item(it, i, i === tabStop ? 0 : -1, layout.itemWidth)}</div>
          {/each}
        </div>
      {/if}
    {/each}
  </div>
</div>

<style>
  .vg { overflow-y: auto; position: relative; }
  .vg-canvas { position: relative; row-gap: var(--vg-gap, 0px); }
  .vg-scrolling .vg-canvas { pointer-events: none; }
  .vg-row {
    position: absolute; top: 0; left: 0; right: 0;
    display: grid; column-gap: var(--vg-gap, 0px); align-items: start;
  }
  .vg-header { display: block; }
  .vg-header-cell { height: 100%; }
  /* A real box rather than display: contents, which drops the gridcell role in WebKit and Chromium. The item still fills it. */
  .vg-cell { display: grid; min-width: 0; }
</style>
