export type Theme = "light" | "dark";
const STORAGE_KEY = "theme";

/** Preferencia explícita del usuario, si la hay — null = tema inicial de Umbral. */
export function getStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    const current = document.documentElement.dataset.theme;
    return current === "light" || current === "dark" ? current : null;
  }
}

export function getEffectiveTheme(): Theme {
  return getStoredTheme() ?? "dark";
}

/** Aplica el tema al documento (ver index.css: :root[data-theme], y el script
 * inline de index.html que hace esto mismo antes del primer pintado). */
export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
}

export function setStoredTheme(theme: Theme): void {
  applyTheme(theme);
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Si se bloquea el almacenamiento, el tema dura hasta recargar la página.
  }
}
