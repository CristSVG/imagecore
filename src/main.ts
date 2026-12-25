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
import '@fontsource/rye/latin-400.css';
import '@fontsource/tangerine/latin-400.css';
import '@fontsource/amatic-sc/latin-400.css';
import '@fontsource/yellowtail/latin-400.css';
import '@fontsource/tilt-neon/latin-400.css';
import '@fontsource/im-fell-english-sc/latin-400.css';
import '@fontsource/pinyon-script/latin-400.css';
import '@fontsource/limelight/latin-400.css';
import '@fontsource/pirata-one/latin-400.css';
import '@fontsource/permanent-marker/latin-400.css';
import '@fontsource/chicle/latin-400.css';
import '@fontsource/syncopate/latin-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/major-mono-display/latin-400.css';
import { mount } from 'svelte';
import './app.css';
import App from './ui/App.svelte';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Works offline after the first visit. Without it the app is the same, only online.
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

mount(App, { target: document.getElementById('app')! });
