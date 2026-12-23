<script lang="ts">
  import { DEFAULT_SETTINGS } from '#lib/types/settings.ts'
  import { settingsState, updateSettings } from '#lib/state/settings.svelte.ts'
  import { historyState } from '#lib/state/history.svelte.ts'
  import { homeState } from '#lib/state/home.svelte.ts'
  import type { Settings, LibraryCardSize } from '#lib/types/settings.ts'
  import { t, type MessageKey } from '#lib/i18n/index.svelte.ts'
  import SettingSelect, { translatedOptions } from '#lib/components/settings/SettingSelect.svelte'
  import SettingToggle from '#lib/components/settings/SettingToggle.svelte'
  import SettingChips from '#lib/components/settings/SettingChips.svelte'
  import type { MediaHoverFact, MediaPeekSection } from '#lib/types/settings.ts'

  const CARD_SIZE_OPTIONS: [LibraryCardSize, MessageKey][] = [
    ['small', 'settings.library.cardSmall'], ['medium', 'settings.library.cardMedium'],
    ['large', 'settings.library.cardLarge'], ['huge', 'settings.library.cardHuge'],
  ]
  const cardSize = $derived(settingsState.settings.libraryCardSize ?? 'medium')

  const PEEK_STYLES: [Settings['mediaPeekStyle'], MessageKey][] = [['themed', 'settings.library.peekThemed'], ['glass', 'settings.library.peekGlass']]
  // Badges offer the same two looks as the preview panel.
  const HOVER_FACTS: [MediaHoverFact, MessageKey][] = [['tracker', 'settings.library.factTracker'], ['sortValue', 'settings.library.factSortValue'], ['progress', 'settings.library.factProgress'], ['bar', 'settings.library.factBar']]
  const PEEK_SECTIONS: [MediaPeekSection, MessageKey][] = [['progress', 'settings.library.factProgress'], ['dates', 'settings.library.peekDates'], ['trackers', 'settings.library.peekTrackers'], ['genres', 'settings.library.peekGenres'], ['description', 'settings.library.peekDescription']]
  const chips = <K extends string>(o: [K, MessageKey][]) => o.map(([key, k]) => ({ key, label: t(k) }))
  const BADGE_STYLES: [Settings['mediaBadgeStyle'], MessageKey][] = [['glass', 'settings.library.peekGlass'], ['themed', 'settings.library.peekThemed']]
  const PEEK_DELAYS = $derived([500, 1000, 1500, 2000, 3000, 5000].map(ms => ({ value: ms, label: t('settings.library.peekDelayValue', { seconds: ms / 1000 }) })))

  const SORT_DIR_OPTIONS: [Settings['chapterSortDir'], MessageKey][] = [['desc','settings.library.sortNewest'],['asc','settings.library.sortOldest']]

  function clearHistory() {
    historyState.clearHistory()
  }
</script>

<div class="s-panel">

  <div class="s-section">
    <p class="s-section-title">{t('settings.library.displayTitle')}</p>
    <div class="s-section-body">
      <div class="s-row">
        <div class="s-row-info"><span class="s-label">{t('settings.library.cardSize')}</span><span class="s-desc">{t('settings.library.cardSizeDesc')}</span></div>
        <SettingSelect value={cardSize} options={translatedOptions(CARD_SIZE_OPTIONS)} onchange={(v) => updateSettings({ libraryCardSize: v })} />
      </div>
      <SettingToggle label={t('settings.library.statsAlways')} desc={t('settings.library.statsAlwaysDesc')} checked={settingsState.settings.libraryStatsAlways ?? false} onchange={(v) => updateSettings({ libraryStatsAlways: v })} />
      <div class="s-row">
        <div class="s-row-info"><span class="s-label">{t('settings.library.badgeStyle')}</span><span class="s-desc">{t('settings.library.badgeStyleDesc')}</span></div>
        <SettingSelect value={settingsState.settings.mediaBadgeStyle ?? 'glass'} options={translatedOptions(BADGE_STYLES)} onchange={(v) => updateSettings({ mediaBadgeStyle: v })} />
      </div>
      <SettingToggle label={t('settings.library.hoverActions')} desc={t('settings.library.hoverActionsDesc')} checked={settingsState.settings.mediaHoverActions ?? true} onchange={(v) => updateSettings({ mediaHoverActions: v })} />
      <SettingChips label={t('settings.library.hoverFacts')} desc={t('settings.library.hoverFactsDesc')} options={chips(HOVER_FACTS)} value={{ ...DEFAULT_SETTINGS.mediaHoverFacts, ...settingsState.settings.mediaHoverFacts }} onchange={(v) => updateSettings({ mediaHoverFacts: v })} />
      <SettingToggle label={t('settings.library.peekOnHover')} desc={t('settings.library.peekOnHoverDesc')} checked={settingsState.settings.mediaPeekOnHover ?? true} onchange={(v) => updateSettings({ mediaPeekOnHover: v })} />
      {#if settingsState.settings.mediaPeekOnHover ?? true}
        <div class="s-row">
          <div class="s-row-info"><span class="s-label">{t('settings.library.peekDelay')}</span><span class="s-desc">{t('settings.library.peekDelayDesc')}</span></div>
          <SettingSelect value={settingsState.settings.mediaPeekDelay ?? 1500} options={PEEK_DELAYS} onchange={(v) => updateSettings({ mediaPeekDelay: v })} />
        </div>
        <SettingChips label={t('settings.library.peekSections')} desc={t('settings.library.peekSectionsDesc')} options={chips(PEEK_SECTIONS)} value={{ ...DEFAULT_SETTINGS.mediaPeekSections, ...settingsState.settings.mediaPeekSections }} onchange={(v) => updateSettings({ mediaPeekSections: v })} />
      {/if}
      <div class="s-row">
        <div class="s-row-info"><span class="s-label">{t('settings.library.peekStyle')}</span><span class="s-desc">{t('settings.library.peekStyleDesc')}</span></div>
        <SettingSelect value={settingsState.settings.mediaPeekStyle ?? 'themed'} options={translatedOptions(PEEK_STYLES)} onchange={(v) => updateSettings({ mediaPeekStyle: v })} />
      </div>
      <SettingToggle label={t('settings.library.cropCovers')} desc={t('settings.library.cropCoversDesc')} checked={settingsState.settings.libraryCropCovers} onchange={(v) => updateSettings({ libraryCropCovers: v })} />
      <SettingToggle label={t('settings.library.showAllSaved')} desc={t('settings.library.showAllSavedDesc')} checked={settingsState.settings.libraryShowAllInSaved ?? true} aria={t('settings.library.showAllSavedAria')} onchange={(v) => updateSettings({ libraryShowAllInSaved: v })} />
      {#if settingsState.settings.libraryShowAllInSaved ?? true}
        <SettingToggle label={t('settings.library.hideCompleted')} desc={t('settings.library.hideCompletedDesc')} checked={settingsState.settings.libraryHideCompletedInSaved ?? false} aria={t('settings.library.hideCompletedAria')} onchange={(v) => updateSettings({ libraryHideCompletedInSaved: v })} />
      {/if}
    </div>
  </div>

  <div class="s-section">
    <p class="s-section-title">{t('settings.library.chaptersTitle')}</p>
    <div class="s-section-body">
      <div class="s-row">
        <div class="s-row-info"><span class="s-label">{t('settings.library.sortDir')}</span><span class="s-desc">{t('settings.library.sortDirDesc')}</span></div>
        <SettingSelect value={settingsState.settings.chapterSortDir} options={translatedOptions(SORT_DIR_OPTIONS)} onchange={(v) => updateSettings({ chapterSortDir: v })} />
      </div>
    </div>
  </div>

  <div class="s-section">
    <p class="s-section-title">{t('settings.library.seriesTitle')}</p>
    <div class="s-section-body">
      <SettingToggle label={t('settings.library.autoLink')} desc={t('settings.library.autoLinkDesc')} checked={settingsState.settings.autoLinkOnOpen ?? false} onchange={(v) => updateSettings({ autoLinkOnOpen: v })} />
    </div>
  </div>

  <div class="s-section">
    <div class="s-section-body">
      <div class="s-row">
        <div class="s-row-info"><span class="s-label">{t('settings.library.history')}</span><span class="s-desc">{t('settings.library.historyDesc', { count: historyState.sessions.length })}</span></div>
        <button class="s-btn s-btn-danger" onclick={clearHistory} disabled={!historyState.sessions.length}>{t('common.clear')}</button>
      </div>
    </div>
  </div>

</div>