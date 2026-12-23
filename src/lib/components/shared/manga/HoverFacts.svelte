<script lang="ts">
  import { DEFAULT_SETTINGS } from '#lib/types/settings.ts'
  // What a library title shows besides its cover: across the bottom of a card's cover on hover or focus, or as a row's second line.
  // Progress, the tracker's status and the value the library is sorted by, with Continue reading in the corner.
  import { Play, ArrowCounterClockwise } from 'phosphor-svelte'
  import TrackerLogo from '#lib/components/tracking/TrackerLogo.svelte'
  import { progressOf, resumeKind, sortFact } from '#lib/core/mediaFacts.ts'
  import { progressText, resumeLabel, sortFactText, trackerFacts } from '#lib/components/shared/manga/mediaText.ts'
  import { continueReading } from '#lib/state/continueReading.ts'
  import { peekState } from '#lib/state/peek.svelte.ts'
  import { settingsState } from '#lib/state/settings.svelte.ts'
  import { DEFAULT_KEYBINDS } from '#lib/core/keybinds/defaultBinds.ts'
  import { keybindLabel } from '#lib/core/keybinds/keybindEngine.ts'
  import type { LibrarySortOption } from '#lib/core/librarySort.ts'
  import type { Manga } from '#lib/types/index.ts'

  interface Props {
    manga:        Manga
    sortMode?:    LibrarySortOption
    layout?:      'card' | 'row'
    showContinue: boolean
    // A list row shows the facts under its title and the button at its end, as two pieces.
    showFacts?:   boolean
    // The tracker line opens the tracker panel, as the strip it replaces did.
    onTrack?:     () => void
  }

  let { manga, sortMode, layout = 'card', showContinue, showFacts = true, onTrack }: Props = $props()

  const parts     = $derived({ ...DEFAULT_SETTINGS.mediaHoverFacts, ...settingsState.settings.mediaHoverFacts })
  const progress  = $derived(progressOf(manga))
  const tracker   = $derived(showFacts && parts.tracker ? trackerFacts(manga)[0] ?? null : null)
  const sortLine  = $derived(showFacts && parts.sortValue ? sortFactText(sortFact(manga, sortMode)) : null)
  const progLine  = $derived(showFacts && parts.progress && progress ? progressText(progress) : null)
  const showBar   = $derived(showFacts && parts.bar && !!progress)
  const label     = $derived(resumeLabel(manga))
  const rereading = $derived(resumeKind(progress) === 'reread')
  const shortcut  = $derived(keybindLabel({ ...DEFAULT_KEYBINDS, ...settingsState.settings.keybinds }.libraryContinue))

  function resume(e: MouseEvent) {
    e.stopPropagation()
    peekState.hide(true)
    void continueReading(manga)
  }

  function track(e: MouseEvent) {
    e.stopPropagation()
    onTrack?.()
  }
</script>

{#snippet continueButton(size: number)}
  <!-- Out of the tab order: the grid is one tab stop, and R on the focused title does the same. -->
  <button type="button" class="hf-continue" tabindex="-1" title={shortcut ? `${label} (${shortcut})` : label} aria-label={label} aria-keyshortcuts={shortcut || undefined} onclick={resume}>
    {#if rereading}<ArrowCounterClockwise {size} weight="bold" />{:else}<Play {size} weight="fill" />{/if}
  </button>
{/snippet}

{#if layout === 'card'}
  {#if tracker || sortLine || progLine || showBar || showContinue}
    <div class="hf hf-card" class:hf-actions={showContinue}>
      {#if tracker || sortLine || progLine || showBar}
        <div class="hf-facts">
          {#if tracker}
            <button type="button" class="hf-track" tabindex="-1" title={tracker.text} onclick={track}>
              <TrackerLogo trackerKey={tracker.key} iconUrl={tracker.iconUrl} size={12} />
              <span>{tracker.text}</span>
            </button>
          {/if}
          {#if sortLine}<span class="hf-line">{sortLine}</span>{/if}
          {#if progLine}<span class="hf-line">{progLine}</span>{/if}
          {#if showBar && progress}
            <span class="hf-bar"><span style="width: {(progress.read / progress.total) * 100}%"></span></span>
          {/if}
        </div>
      {/if}
      {#if showContinue}<div class="hf-corner">{@render continueButton(14)}</div>{/if}
    </div>
  {/if}
{:else if showFacts}
  <!-- The row's own tracker button shows the logo just before this, so only the status is written out. -->
  {@const line = [progLine, sortLine].filter(Boolean).join(' · ')}
  {#if tracker || line}
    <span class="hf-row">
      {#if tracker}<span class="hf-row-track">{tracker.text}</span>{/if}
      {#if line}<span class="hf-row-line">{line}</span>{/if}
    </span>
  {/if}
{:else if showContinue}
  <div class="hf hf-row-actions">{@render continueButton(14)}</div>
{/if}

<style>
  /* Hidden until the title is hovered or focused. Hover waits for scrolling to stop, so titles passing under the pointer don't each react. */
  .hf { opacity: 0; transition: opacity 0.16s ease; }
  /* The strip never takes clicks itself, or it would swallow clicks on the cover; only its buttons do, once shown. */
  .hf, .hf button { pointer-events: none; }
  :global(.vg:not(.vg-scrolling)) :global(:is(.card, .row):not(.select-mode):hover) .hf,
  :global(:is(.card, .row):not(.select-mode):focus-within) .hf { opacity: 1; }
  :global(.vg:not(.vg-scrolling)) :global(:is(.card, .row):not(.select-mode):hover) .hf button,
  :global(:is(.card, .row):not(.select-mode):focus-within) .hf button { pointer-events: auto; }

  /* Facts across the bottom of the cover */
  .hf-card { position: absolute; inset: 0; z-index: 2; }
  .hf-facts {
    position: absolute; left: 0; right: 0; bottom: 0;
    display: flex; flex-direction: column; gap: 2px; padding: 28px 7px 0;
    background: linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.6) 55%, transparent 100%);
    font-family: var(--font-ui); font-size: 9.5px; font-weight: 600; letter-spacing: 0.03em; color: rgba(255,255,255,0.92);
  }
  .hf-actions .hf-facts { padding-right: 44px; }
  .hf-line, .hf-track { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .hf-track {
    display: flex; align-items: center; gap: 5px; min-width: 0;
    background: none; border: none; padding: 0; color: inherit; font: inherit; letter-spacing: inherit; cursor: pointer; text-align: left;
  }
  .hf-track span { overflow: hidden; text-overflow: ellipsis; }
  .hf-track:hover span { text-decoration: underline; }
  /* Edge to edge along the bottom of the cover, under the button too. */
  .hf-bar { display: block; height: 3px; margin: 4px -7px 0; background: rgba(255,255,255,0.18); }
  .hf-actions .hf-bar { margin-right: -44px; }
  .hf-bar > span { display: block; height: 100%; background: var(--accent); }

  /* In the bottom corner, inside the strip the facts already darken, so it hides no more of the art. */
  .hf-corner { position: absolute; right: 6px; bottom: 10px; z-index: 1; display: flex; }

  .hf-continue {
    flex-shrink: 0; display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; padding: 0;
    border-radius: 50%; border: 1px solid var(--accent-dim); cursor: pointer;
    background: var(--accent-muted); color: var(--accent-fg); box-shadow: 0 2px 10px rgba(0,0,0,0.45);
    transition: transform var(--t-fast), filter var(--t-fast);
  }
  .hf-continue:hover { transform: scale(1.08); filter: brightness(1.18); }
  .hf-continue:focus-visible { outline: 2px solid var(--accent-fg); outline-offset: 2px; }

  /* Row: the facts are always there on the second line; only the button waits for hover. */
  .hf-row {
    display: flex; align-items: center; gap: 8px; min-width: 0;
    font-family: var(--font-ui); font-size: var(--text-xs); color: var(--text-muted); letter-spacing: var(--tracking-wide);
  }
  .hf-row-track { flex-shrink: 0; white-space: nowrap; }
  .hf-row-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .hf-row-actions { display: flex; align-items: center; flex-shrink: 0; }
  .hf-row-actions .hf-continue { width: 28px; height: 28px; box-shadow: none; }
</style>
