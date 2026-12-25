import '@fontsource-variable/instrument-sans/wdth.css';
import '@fontsource/italiana/latin-400.css';
import '@fontsource/lilita-one/latin-400.css';
import '@fontsource/michroma/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import '@fontsource/parisienne/latin-400.css';
import '@fontsource/poiret-one/latin-400.css';
import '@fontsource/megrim/latin-400.css';
import '@fontsource/julius-sans-one/latin-400.css';
import '@fontsource/cormorant-upright/latin-400.css';
import '@fontsource/shrikhand/latin-400.css';
import '@fontsource/special-elite/latin-400.css';
import '@fontsource/gochi-hand/latin-400.css';
import '@fontsource/silkscreen/latin-400.css';
import '@fontsource/comfortaa/latin-400.css';
import '@fontsource/overpass/latin-400.css';
import '@fontsource/rock-salt/latin-400.css';
import { mount } from 'svelte';
import './app.css';
import App from './ui/App.svelte';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Works offline after the first visit. Without it the app is the same, only online.
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

mount(App, { target: document.getElementById('app')! });
