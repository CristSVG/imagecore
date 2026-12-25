<script lang="ts">
  import { findCore } from '../cores';
  import type { Editor } from './editor.svelte';
  import LayerRow from './LayerRow.svelte';
  import Slider from './Slider.svelte';

  let { editor }: { editor: Editor } = $props();
  const core = $derived(findCore(editor.doc.core));
  const commit = () => editor.commit();
  const textIndex = $derived(editor.doc.layers.findIndex((l) => l.effect === 'stamp'));
  const textLayer = $derived(editor.doc.layers[textIndex]);
  const toggle = (set: Set<string>, id: string) => { if (!set.delete(id)) set.add(id); };
</script>

<aside aria-label="Adjustments">
  {#if core}
    <div class="head">
      <h2>{core.name}</h2>
      <button class="button" onclick={() => editor.resetCore()}>Reset all</button>
    </div>
    <p>{core.about}</p>
    <button class="button outlined" onclick={() => editor.surprise()}>Surprise me</button>

    <Slider label="Intensity" value={editor.doc.intensity} min={0} max={1} base={1} show={100} onchange={(v) => (editor.doc.intensity = v)} oncommit={commit} />

    <label class="check">
      <input type="checkbox" checked={editor.doc.adapt} onchange={(e) => { editor.doc.adapt = e.currentTarget.checked; commit(); }} />
      Adapt to dark, bright or tinted photos
    </label>
    {#if textLayer}
      <div class="text">
        <label class="check">
          <input type="checkbox" checked={textLayer.on} onchange={(e) => { textLayer.on = e.currentTarget.checked; commit(); }} />
          Text
        </label>
        <input
          class="field" type="text" aria-label="Text on the photo" maxlength="32" disabled={!textLayer.on} value={textLayer.params.text}
          oninput={(e) => editor.setParam(textIndex, 'text', e.currentTarget.value)} onchange={commit}
        />
      </div>
    {/if}

    <section aria-label="{core.name} controls">
      {#each core.vibes as vibe (vibe.id)}
        <Slider label={vibe.label} value={editor.doc.vibes[vibe.id]} min={0} max={1} base={0.5} show={100} onchange={(v) => editor.moveVibe(vibe.id, v)} oncommit={commit}
          lock={{ on: editor.lockedVibes.has(vibe.id), toggle: () => toggle(editor.lockedVibes, vibe.id) }} />
      {/each}
    </section>

    <details>
      <summary>All effects</summary>
      <p>Applied from top to bottom. Moving a slider above overwrites the settings it controls here.</p>
      <ul>
        {#each editor.doc.layers as layer, index (`${core.id}.${layer.key}`)}
          <LayerRow {editor} {core} {layer} {index} />
        {/each}
      </ul>
    </details>
  {:else}
    <h2>Original</h2>
    <p>Pick a core to start editing, or let chance pick one.</p>
    <button class="button outlined" onclick={() => editor.surprise()}>Surprise me</button>
  {/if}
</aside>

<style>
  aside { grid-area: panel; overflow-y: auto; overscroll-behavior: contain; padding: 16px 16px 32px; background: var(--panel); display: flex; flex-direction: column; gap: 12px; }
  .head { display: flex; align-items: center; justify-content: space-between; margin-right: -8px; }
  h2 { font-size: 20px; font-weight: 650; letter-spacing: -0.015em; }
  .text { display: flex; align-items: center; gap: 12px; }
  .text .field { flex: 1; min-width: 0; }
  .field:disabled { background: none; color: #5c5c5c; }
  p { color: var(--ink-soft); max-width: 60ch; text-wrap: pretty; }
  section { display: grid; gap: 8px; padding-top: 12px; border-top: 1px solid var(--line); }
  details { border-top: 1px solid var(--line); padding-top: 4px; }
  summary { padding: 8px 0; font-weight: 650; cursor: pointer; }
  ul { margin-top: 8px; }

  @media (max-width: 860px) { aside { padding-top: 10px; gap: 8px; } }
</style>
