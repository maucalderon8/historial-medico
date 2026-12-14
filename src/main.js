import '@fontsource-variable/plus-jakarta-sans';
import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { initSync } from './lib/sync.svelte.js';
import { startReminders } from './lib/notify.js';
import { applyTheme } from './lib/theme.js';

applyTheme();

navigator.storage?.persist?.().catch(() => {});

initSync();
startReminders();

export default mount(App, { target: document.getElementById('app') });

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
