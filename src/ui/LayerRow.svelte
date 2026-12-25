<script lang="ts">
  import { recipeValue } from '../document/document';
  import type { Core } from '../cores';
  import { effects } from '../effects';
  import type { Layer } from '../engine/types';
  import type { Editor } from './editor.svelte';
  import LockButton from './LockButton.svelte';
  import Slider from './Slider.svelte';

  let { editor, core, layer, index }: { editor: Editor; core: Core; layer: Layer; index: number } = $props();
  const id = $props.id();
  let open = $state(false);
  const effect = $derived(effects[layer.effect]);
  const recipeOpacity = $derived(core.layers[index]?.opacity ?? 1);
  const commit = () => editor.commit();
  const set = (key: string, value: number | string) => editor.setParam(index, key, value);
</script>

<li>
  <div class="row">
    <input
      type="checkbox" aria-label="{effect.name} on" checked={layer.on}
      onchange={(e) => { editor.doc.layers[index].on = e.currentTarget.checked; commit(); }}
    />
    <button class={['name', { off: !layer.on }]} aria-expanded={open} aria-controls="{id}-body" onclick={() => (open = !open)}>
      {effect.name}
      <svg class={{ open }} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg>
    </button>
    {#if !effect.overlay && !effect.frame}
      <LockButton label={effect.name} on={editor.lockedLayers.has(layer.key)} toggle={() => { if (!editor.lockedLayers.delete(layer.key)) editor.lockedLayers.add(layer.key); }} />
    {/if}
  </div>

  <div class="body" id="{id}-body" hidden={!open}>
    {#if open}
      {#each effect.params as p (p.key)}
        {#if p.type === 'range'}
          <Slider
            label={p.label} value={Number(layer.params[p.key])} min={p.min} max={p.max} show={p.show} digits={p.digits}
            base={Number(recipeValue(core, layer.key, p.key))} onchange={(v) => set(p.key, v)} oncommit={commit}
          />
        {:else}
          <div class="line">
            <label for="{id}-{p.key}">{p.label}</label>
            {#if p.type === 'color'}
              <input id="{id}-{p.key}" class="swatch" type="color" value={layer.params[p.key]} oninput={(e) => set(p.key, e.currentTarget.value)} onchange={commit} />
            {:else if p.type === 'choice'}
              <select id="{id}-{p.key}" class="field" value={layer.params[p.key]} onchange={(e) => { set(p.key, Number(e.currentTarget.selectedIndex)); commit(); }}>
                {#each p.options as option, i (option)}<option value={i}>{option}</option>{/each}
              </select>
            {:else if p.type === 'text'}
              <input id="{id}-{p.key}" class="field" type="text" maxlength={p.maxLength} value={layer.params[p.key]} oninput={(e) => set(p.key, e.currentTarget.value)} onchange={commit} />
            {:else}
              <button id="{id}-{p.key}" class="button outlined" aria-label="Shuffle {effect.name} pattern" onclick={() => { set(p.key, Math.floor(Math.random() * 10000)); commit(); }}>Shuffle</button>
            {/if}
          </div>
        {/if}
      {/each}
      {#if !effect.frame}<Slider label="Opacity" value={layer.opacity} min={0} max={1} base={recipeOpacity} show={100} onchange={(v) => (editor.doc.layers[index].opacity = v)} oncommit={commit} />{/if}
    {/if}
  </div>
</li>

<style>
  li { border-top: 1px solid var(--line); }
  .row { display: flex; align-items: center; gap: 10px; }
  .name { flex: 1; display: flex; align-items: center; justify-content: space-between; min-height: 40px; padding: 0 4px; border: 0; background: none; text-align: left; font-weight: 550; }
  .name.off { color: var(--ink-soft); text-decoration: line-through; }
  svg { transition: transform 140ms ease-out; }
  svg.open { transform: rotate(180deg); }
  .body { display: grid; gap: 8px; padding: 4px 0 16px 28px; }
  .body[hidden] { display: none; }
  .line { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 36px; }
  .line .field { width: 160px; }
  .swatch { width: 58px; height: 28px; padding: 2px; border: 1px solid #7a7a7a; border-radius: var(--radius); background: var(--lit); cursor: pointer; }
  @media (pointer: coarse) {
    .name { min-height: 46px; }
    .swatch { height: 38px; }
  }
</style>
