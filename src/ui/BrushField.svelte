<script lang="ts">
  import type { Editor } from './editor.svelte';
  import Slider from './Slider.svelte';

  let { editor, value, onclear }: { editor: Editor; value: string; onclear: () => void } = $props();
  const nothing = () => {}; // The brush is a tool, not part of the edit, so there is nothing to undo.
</script>

<div class="tabs" role="group" aria-label="Brush">
  <button class="button" aria-pressed={!editor.brush.erase} onclick={() => (editor.brush.erase = false)}>Paint</button>
  <button class="button" aria-pressed={editor.brush.erase} onclick={() => (editor.brush.erase = true)}>Erase</button>
</div>
<Slider label="Brush size" value={editor.brush.size} min={0.01} max={0.5} base={0.1} show={200} onchange={(v) => (editor.brush.size = v)} oncommit={nothing} />
<Slider label="Brush softness" value={editor.brush.soft} min={0} max={1} base={0.6} show={100} onchange={(v) => (editor.brush.soft = v)} oncommit={nothing} />
<button class="button outlined" onclick={onclear} disabled={!value}>Clear painting</button>
