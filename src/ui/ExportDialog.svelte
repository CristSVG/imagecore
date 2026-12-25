<script lang="ts">
  import { onMount } from 'svelte';
  import type { ExportFormat } from '../document/photo';
  import type { Editor } from './editor.svelte';
  import Slider from './Slider.svelte';

  let { editor, onclose }: { editor: Editor; onclose: () => void } = $props();

  let dialog: HTMLDialogElement;
  let picker: HTMLInputElement;
  let others = $state.raw<File[]>([]);
  let stop = false;
  let format = $state<ExportFormat>('image/jpeg');
  let quality = $state(0.92);
  let side = $state(0);
  let progress = $state<number | null>(null);
  let error = $state('');

  const long = $derived(Math.max(editor.exportSize(0).whole.w, editor.exportSize(0).whole.h));
  const sides = $derived([0, 4096, 2048, 1080].filter((s) => s < long || others.length));
  const size = $derived(editor.exportSize(side).whole);

  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const webp = probe.toDataURL('image/webp').startsWith('data:image/webp');

  onMount(() => dialog.showModal());

  async function save() {
    error = '';
    progress = 0;
    stop = false;
    const settings = { side, format, quality };
    try {
      if (others.length) {
        const failed = await editor.exportMany(others, settings, (p) => (progress = p), () => stop);
        if (stop) return;
        if (failed.length) {
          error = `Left out because they could not be opened or exported: ${failed.join(', ')}.`;
          return;
        }
      } else await editor.exportPhoto(settings, (p) => (progress = p));
      dialog.close();
    } catch (e) {
      error = (e as Error).message;
    } finally {
      progress = null;
    }
  }
</script>

<dialog bind:this={dialog} {onclose} oncancel={(e) => progress !== null && e.preventDefault()} aria-labelledby="export-title">
  <h2 id="export-title">Export</h2>
  <div class="line">
    <span id="export-what">{others.length ? `${others.length} other ${others.length === 1 ? 'photo' : 'photos'}` : 'This photo'}</span>
    {#if others.length}
      <button class="button" onclick={() => (others = [])} disabled={progress !== null}>Back to this photo</button>
    {:else}
      <button class="button outlined" onclick={() => picker.click()} disabled={progress !== null}>Use on other photos</button>
    {/if}
    <input
      bind:this={picker} class="visually-hidden" type="file" multiple accept="image/*,.heic,.heif" tabindex="-1" aria-label="Photos to give this look"
      onchange={(e) => { others = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; }}
    />
  </div>
  <div class="line">
    <label for="export-size">Size</label>
    <select id="export-size" class="field" bind:value={side}>
      {#each sides as s (s)}<option value={s}>{s ? `${s} px long side` : 'Full size'}</option>{/each}
    </select>
  </div>
  <div class="line">
    <label for="export-format">Format</label>
    <select id="export-format" class="field" bind:value={format}>
      <option value="image/jpeg">JPEG</option>
      <option value="image/png">PNG</option>
      {#if webp}<option value="image/webp">WebP</option>{/if}
    </select>
  </div>
  {#if format !== 'image/png'}
    <Slider label="Quality" value={quality} min={0.4} max={1} base={0.92} show={100} onchange={(v) => (quality = v)} oncommit={() => {}} />
  {/if}
  {#if others.length}
    <p>Each photo gets this look without the crop, and all are saved in one ZIP file. Location and camera details are left out.</p>
  {:else}
    <p>{size.w} by {size.h} pixels. Location and camera details are left out of the file.</p>
  {/if}
  <div role="alert">{#if error}<p class="error">{error}</p>{/if}</div>
  <div class="actions">
    <button class="button outlined" onclick={() => { if (progress === null) dialog.close(); else stop = true; }} disabled={progress !== null && !others.length}>{progress === null ? 'Cancel' : 'Stop'}</button>
    <button class="button primary" onclick={save} disabled={progress !== null}>
      {progress === null ? (others.length ? `Export ${others.length}` : 'Export') : `Exporting ${Math.round(progress * 100)}%`}
    </button>
  </div>
</dialog>

<style>
  .line { min-height: 44px; }
  .line .field { width: 200px; }
</style>
