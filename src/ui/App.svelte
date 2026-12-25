<script lang="ts">
  import CoreStrip from './CoreStrip.svelte';
  import CropView from './CropView.svelte';
  import { Editor } from './editor.svelte';
  import { onMount } from 'svelte';
  import ExportDialog from './ExportDialog.svelte';
  import Panel from './Panel.svelte';
  import SaveDialog from './SaveDialog.svelte';
  import Viewer from './Viewer.svelte';

  const editor = new Editor();
  let picker: HTMLInputElement;
  let exporting = $state(false);
  let saving = $state(false);
  let dragging = $state(false);

  $effect(() => {
    // Reading these makes the picture redraw when any of them change.
    JSON.stringify([editor.photo?.name, editor.doc, editor.comparing, editor.splitOn, editor.split, editor.maskKey]);
    editor.requestRender();
  });

  onMount(() => void editor.load());

  const openFile = (file: File | null | undefined) => file && editor.openFile(file);

  const isTyping = (e: KeyboardEvent) =>
    e.target instanceof HTMLInputElement && ['text', 'number'].includes(e.target.type);

  function onkeydown(e: KeyboardEvent) {
    if (exporting || saving || editor.cropping || isTyping(e)) return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === 'z') {
      e.preventDefault();
      if (e.shiftKey) editor.redo();
      else editor.undo();
    } else if ((e.ctrlKey || e.metaKey) && key === 'y') {
      e.preventDefault();
      editor.redo();
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey && editor.photo) {
      if (key === 'c') editor.comparing = true;
      if (key === 's' && !e.repeat) editor.splitOn = !editor.splitOn;
    }
  }

  function onpaste(e: ClipboardEvent) {
    openFile([...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/')));
  }
</script>

<svelte:window
  {onkeydown}
  onhashchange={() => editor.openLink()}
  onkeyup={(e) => e.key.toLowerCase() === 'c' && (editor.comparing = false)}
  onpagehide={() => editor.keepNow()}
  onblur={() => (editor.comparing = false)}
  {onpaste}
  ondragover={(e) => { e.preventDefault(); dragging = true; }}
  ondragleave={(e) => { if (!e.relatedTarget) dragging = false; }}
  ondrop={(e) => { e.preventDefault(); dragging = false; openFile(e.dataTransfer?.files[0]); }}
/>

<div class={['app', { empty: !editor.photo }]}>
  <header>
    <h1>Imagecore</h1>
    {#if editor.photo}
      <button class="button" onclick={() => picker.click()} disabled={editor.cropping}>Open</button>
      <button class="button" onclick={() => (editor.cropping = true)} disabled={editor.cropping}>Crop</button>
      <span class="gap"></span>
      <button class="button icon" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!editor.canUndo || editor.cropping} onclick={() => editor.undo()}>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6.5 3 3 6.5 6.5 10M3.5 6.5H11a4 4 0 0 1 0 8H7" /></svg>
      </button>
      <button class="button icon" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!editor.canRedo || editor.cropping} onclick={() => editor.redo()}>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M11.5 3 15 6.5 11.5 10M14.5 6.5H7a4 4 0 0 0 0 8h4" /></svg>
      </button>
      <button class="button primary" onclick={() => (exporting = true)} disabled={editor.cropping}>Export</button>
    {/if}
    <input
      bind:this={picker} class="visually-hidden" type="file" accept="image/*,.heic,.heif,.cube,.json" tabindex="-1" aria-label="Open a photo"
      onchange={(e) => { openFile(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }}
    />
  </header>

  <Viewer {editor} {dragging} onopen={() => picker.click()} />
  {#if editor.photo && editor.cropping}
    <CropView {editor} photo={editor.photo} />
  {:else if editor.photo}
    <CoreStrip {editor} />
    <Panel {editor} onsave={() => (saving = true)} />
  {/if}
</div>

{#if exporting}<ExportDialog {editor} onclose={() => (exporting = false)} />{/if}
{#if saving}<SaveDialog {editor} onclose={() => (saving = false)} />{/if}

<svelte:document onvisibilitychange={() => document.hidden && editor.keepNow()} />

<style>
  .app {
    height: 100dvh; display: grid;
    grid-template: 'header header' 52px 'viewer panel' minmax(0, 1fr) 'cores panel' auto / minmax(0, 1fr) 344px;
  }
  .app.empty { grid-template: 'header' 52px 'viewer' minmax(0, 1fr) / minmax(0, 1fr); }
  header { grid-area: header; display: flex; align-items: center; gap: 4px; padding: 0 12px 0 16px; background: var(--panel); }
  h1 { font-size: 16px; font-weight: 650; letter-spacing: -0.01em; margin-right: 8px; }
  .gap { flex: 1; }
  .primary { margin-left: 8px; }

  @media (max-width: 860px) {
    .app {
      grid-template: 'header' 52px 'viewer' minmax(0, 44dvh) 'cores' auto 'panel' minmax(0, 1fr) / minmax(0, 1fr);
      padding-bottom: env(safe-area-inset-bottom);
    }
    header { gap: 0; }
    header .button:not(.icon, .primary) { padding: 0 10px; }
  }

  /* The buttons need the room more than the name does. */
  @media (max-width: 420px) {
    .app:not(.empty) h1 { position: absolute; width: 1px; height: 1px; margin: 0; overflow: hidden; clip-path: inset(50%); }
    .app:not(.empty) header { padding-left: 6px; }
  }
</style>
