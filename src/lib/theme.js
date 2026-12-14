// Appearance: follow the device (auto), or force light / dark. Saved on this device.
const KEY = 'salud.theme';
const BG = { light: '#f3f2ee', dark: '#121514' };

export const getTheme = () => localStorage.getItem(KEY) || 'auto';

export function applyTheme(t = getTheme()) {
  const root = document.documentElement;
  if (t === 'auto') delete root.dataset.theme;
  else root.dataset.theme = t;
  // The browser/status bar color follows the chosen look.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    const mode = t === 'auto' ? (m.media.includes('dark') ? 'dark' : 'light') : t;
    m.content = BG[mode];
  });
}

export function setTheme(t) {
  if (t === 'auto') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, t);
  applyTheme(t);
}
