<script lang="ts">
  import { findCore } from '../cores';
  import type { Editor } from './editor.svelte';
  import LayerRow from './LayerRow.svelte';
  import Slider from './Slider.svelte';

  let { editor }: { editor: Editor } = $props();
  const core = $derived(findCore(editor.doc.core));
  const commit = () => editor.commit();
</script>

<aside aria-label="Adjustments">
  {#if core}
    <div class="head">
      <h2>{core.name}</h2>
      <button class="button" onclick={() => editor.resetCore()}>Reset all</button>
    </div>
    <p>{core.about}</p>

    <Slider label="Intensity" value={editor.doc.intensity} min={0} max={1} base={1} show={100} onchange={(v) => (editor.doc.intensity = v)} oncommit={commit} />

    <section aria-label="{core.name} controls">
      {#each core.vibes as vibe (vibe.id)}
        <Slider label={vibe.label} value={editor.doc.vibes[vibe.id]} min={0} max={1} base={0.5} show={100} onchange={(v) => editor.moveVibe(vibe.id, v)} oncommit={commit} />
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
    <p>Pick a core to start editing.</p>
  {/if}
</aside>

<style>
  aside { grid-area: panel; overflow-y: auto; overscroll-behavior: contain; padding: 16px 16px 32px; background: var(--panel); display: flex; flex-direction: column; gap: 12px; }
  .head { display: flex; align-items: center; justify-content: space-between; margin-right: -8px; }
  h2 { font-size: 20px; font-weight: 650; letter-spacing: -0.015em; }
  p { color: var(--ink-soft); max-width: 60ch; text-wrap: pretty; }
  section { display: grid; gap: 8px; padding-top: 12px; border-top: 1px solid var(--line); }
  details { border-top: 1px solid var(--line); padding-top: 4px; }
  summary { padding: 8px 0; font-weight: 650; cursor: pointer; }
  ul { margin-top: 8px; }

  @media (max-width: 860px) { aside { padding-top: 10px; gap: 8px; } }
</style>
