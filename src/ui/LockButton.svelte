<script lang="ts">
  let { label, on, toggle }: { label: string; on: boolean; toggle: () => void } = $props();
</script>

<button class="lock" aria-label="Lock {label}" aria-pressed={on} title={on ? 'Surprise me leaves this alone' : 'Keep this when using Surprise me'} onclick={toggle}>
  <svg width="13" height="14" viewBox="0 0 13 14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
    <rect x="1.5" y="6.5" width="10" height="6.5" rx="1" fill={on ? 'currentColor' : 'none'} />
    <path d={on ? 'M3.5 6.5V4a3 3 0 0 1 6 0v2.5' : 'M3.5 6.5V4a3 3 0 0 1 5.8-1'} />
  </svg>
</button>

<style>
  .lock { display: grid; place-items: center; width: 26px; height: 26px; border: 0; border-radius: var(--radius); background: none; color: #5c5c5c; }
  .lock:hover { background: var(--lit); }
  .lock[aria-pressed='true'] { color: var(--ink); }
  @media (pointer: coarse) { .lock { width: 38px; height: 34px; } }
</style>
