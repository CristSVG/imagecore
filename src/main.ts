import '@fontsource-variable/instrument-sans/wdth.css';
import '@fontsource/italiana';
import '@fontsource/lilita-one';
import '@fontsource/michroma';
import '@fontsource/vt323';
import { mount } from 'svelte';
import './app.css';
import App from './ui/App.svelte';

mount(App, { target: document.getElementById('app')! });
