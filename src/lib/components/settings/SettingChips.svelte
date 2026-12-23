<script lang="ts" generics="K extends string">
  // Fork only: a settings row whose parts each turn on or off, such as which details the hover strip shows.
  interface Props {
    label:    string
    desc?:    string
    options:  { key: K; label: string }[]
    value:    Record<K, boolean>
    onchange: (value: Record<K, boolean>) => void
  }
  let { label, desc, options, value, onchange }: Props = $props()
</script>

<div class="s-row chips-row">
  <div class="s-row-info"><span class="s-label">{label}</span>{#if desc}<span class="s-desc">{desc}</span>{/if}</div>
  <div class="chips" role="group" aria-label={label}>
    {#each options as o (o.key)}
      <button type="button" class="chip" class:on={value[o.key]} aria-pressed={value[o.key]} onclick={() => onchange({ ...value, [o.key]: !value[o.key] })}>{o.label}</button>
    {/each}
  </div>
</div>

<style>
  .chips-row { flex-wrap: wrap; }
  .chips { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; max-width: 60%; }
  .chip {
    padding: 4px 10px; border-radius: 99px; border: 1px solid var(--border-dim);
    background: none; color: var(--text-faint); font-family: var(--font-ui); font-size: var(--text-2xs); letter-spacing: var(--tracking-wide);
    cursor: pointer; transition: color var(--t-fast), background var(--t-fast), border-color var(--t-fast);
  }
  .chip:hover { color: var(--text-secondary); border-color: var(--border-strong); }
  .chip.on { background: var(--accent-muted); color: var(--accent-fg); border-color: var(--accent-dim); }
  .chip:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
