<script lang="ts">
  import Thumbnail from "#lib/components/shared/manga/Thumbnail.svelte";
  import { t } from "#lib/i18n/index.svelte.ts";
  import { displayTitle, remoteNames, statusLabelKey } from "./utils";
  import type { EntryResult } from "./types";

  interface Props {
    entry: EntryResult;
    isAnime: boolean;
    trackerName: string;
  }
  let { entry, isAnime, trackerName }: Props = $props();

  const remote = $derived(entry.remote);
  const names = $derived(remoteNames(remote).filter(n => n !== displayTitle(remote)));
  const main = $derived(new Set([remote.titleRomaji, remote.titleEnglish, remote.titleNative, remote.title].map(n => n?.trim())));
  const otherNames = $derived(names.filter(n => main.has(n)));
  const synonyms = $derived(names.filter(n => !main.has(n)));
  const progressWord = $derived(isAnime ? t('trackerImport.epAbbr') : t('trackerImport.chAbbr'));
  const library = $derived(entry.libraryMatch ?? null);
  const match = $derived(library ? null : entry.match);
</script>

<div class="details">
  <section class="side">
    <span class="side-label">{trackerName}</span>
    <div class="side-body">
      <div class="cover"><Thumbnail src={remote.coverUrl ?? ""} alt={displayTitle(remote)} class="cover-img" /></div>
      <div class="text">
        <span class="title">{displayTitle(remote)}</span>
        {#each otherNames as name (name)}<span class="sub">{name}</span>{/each}
        {#if synonyms.length}
          <div class="names">
            <span class="names-label">{t('trackerImport.detailSynonyms')}</span>
            {#each synonyms as name (name)}<span class="name">{name}</span>{/each}
          </div>
        {/if}
        <div class="meta">
          <span>{t(statusLabelKey(remote.statusValue, isAnime))}</span>
          <span>{progressWord} {remote.progress}{remote.totalChapters ? ` / ${remote.totalChapters}` : ""}</span>
          {#if remote.url}
            <a href={remote.url} target="_blank" rel="noreferrer">{t('trackerImport.detailRemoteId', { id: remote.remoteId })}</a>
          {:else}
            <span>{t('trackerImport.detailRemoteId', { id: remote.remoteId })}</span>
          {/if}
        </div>
      </div>
    </div>
  </section>
  {#if library || match}
    <section class="side">
      <span class="side-label">{library ? t('trackerImport.yourLibrary') : t('trackerImport.detailSource')}</span>
      <div class="side-body">
        <div class="cover"><Thumbnail src={(library ?? match)?.thumbnailUrl ?? ""} alt={(library ?? match)?.title ?? ""} class="cover-img" /></div>
        <div class="text">
          <span class="title">{(library ?? match)?.title}</span>
          {#if match?.author}<span class="sub">{match.author}</span>{/if}
          {#if match && !library}<span class="sub">{t('trackerImport.detailSimilarity', { percent: Math.round(entry.similarity * 100) })}</span>{/if}
          {#if match?.description}<p class="desc">{match.description}</p>{/if}
        </div>
      </div>
    </section>
  {/if}
</div>

<style>
  .details { display: flex; gap: var(--sp-3); padding: var(--sp-3); margin: 0 var(--sp-2) var(--sp-2); border: 1px solid var(--border-base); border-radius: var(--radius-md); background: var(--bg-surface); }
  .side { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--sp-2); }
  .side-label { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); text-transform: uppercase; }
  .side-body { display: flex; gap: var(--sp-3); min-width: 0; }
  .cover { width: 96px; height: 144px; border-radius: var(--radius-sm); overflow: hidden; background: var(--bg-raised); border: 1px solid var(--border-dim); flex-shrink: 0; }
  :where(.cover) :global(.cover-img) { width: 100%; height: 100%; object-fit: cover; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--sp-1); }
  .title { font-size: var(--text-sm); font-weight: var(--weight-medium); color: var(--text-primary); overflow-wrap: anywhere; }
  .sub { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-secondary); overflow-wrap: anywhere; }
  .names { margin-top: var(--sp-1); display: flex; flex-wrap: wrap; gap: 2px 4px; align-items: center; }
  .names-label { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); margin-right: 2px; }
  .name { font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-secondary); background: var(--bg-raised); border: 1px solid var(--border-dim); border-radius: var(--radius-sm); padding: 1px 6px; }
  .desc { margin: 0; font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); line-height: 1.4; white-space: pre-wrap; max-height: 8.4em; overflow-y: auto; }
  .meta { margin-top: auto; display: flex; flex-wrap: wrap; gap: var(--sp-3); font-family: var(--font-ui); font-size: var(--text-2xs); color: var(--text-faint); letter-spacing: var(--tracking-wide); }
  .meta a { color: var(--accent-fg); text-decoration: none; }
  .meta a:hover { text-decoration: underline; }
</style>
