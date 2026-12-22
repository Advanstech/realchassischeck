export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'realchassischeck-theme';

export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

const THEME_EVENT = 'rcc-theme-change';

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* The switch still works when storage is unavailable. */
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function subscribeTheme(onChange: () => void): () => void {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
}

/**
 * Runs before first paint so the stored choice never flashes.
 * Kept as a string because it must be inline and synchronous.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var d=localStorage.getItem('${THEME_STORAGE_KEY}')==='dark';var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;
