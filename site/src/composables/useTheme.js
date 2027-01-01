import { ref } from 'vue';

/**
 * Device-aware theme handling. The site defaults to the device or browser
 * color-scheme preference (`prefers-color-scheme`) and follows it live while
 * no manual choice exists; the header toggle stores an explicit preference
 * per browser. index.html carries a tiny pre-paint script so the right theme
 * applies before the app mounts (no flash).
 */
const THEME_KEY = 'family-theme';

/** The theme actually applied: 'light' or 'dark'. */
const resolved = ref('light');
/** The user's choice: 'system' (default), 'light', or 'dark'. */
const preference = ref('system');
let media = null;

function apply() {
  const system = media?.matches ? 'dark' : 'light';
  resolved.value = preference.value === 'system' ? system : preference.value;
  document.documentElement.classList.toggle('dark', resolved.value === 'dark');
}

export function useTheme() {
  /** Reads the stored preference and the device setting; call once on mount. */
  function init() {
    let stored = null;
    try {
      stored = window.localStorage.getItem(THEME_KEY);
    } catch {
      // Private browsing — treat as no stored preference.
    }
    preference.value = stored === 'light' || stored === 'dark' ? stored : 'system';
    media = window.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
    media?.addEventListener?.('change', apply);
    apply();
  }

  function setPreference(next) {
    preference.value = next;
    try {
      if (next === 'system') {
        window.localStorage.removeItem(THEME_KEY);
      } else {
        window.localStorage.setItem(THEME_KEY, next);
      }
    } catch {
      // Storage unavailable — the choice still applies for this visit.
    }
    apply();
  }

  function toggle() {
    setPreference(resolved.value === 'dark' ? 'light' : 'dark');
  }

  return { resolved, preference, init, setPreference, toggle };
}
