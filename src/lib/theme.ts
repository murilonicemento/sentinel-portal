/** Tema claro ou escuro. A escolha fica no localStorage (não é dado sensível). */
export const THEME_KEY = "sentinel:theme";
export type Theme = "light" | "dark";

const listeners = new Set<() => void>();

/** Sem escolha salva, o primeiro tema é o do sistema (decidido em public/theme.js). */
export function initialTheme(saved: string | null, systemDark: boolean): Theme {
  return saved === "light" || saved === "dark" ? saved : systemDark ? "dark" : "light";
}

/** O tema aplicado agora (o atributo que public/theme.js e setTheme põem no <html>). */
export function getTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Sem storage (modo privado restrito): vale só nesta página.
  }
  document.documentElement.setAttribute("data-theme", theme);
  listeners.forEach((l) => l());
}

/** Para useSyncExternalStore. */
export function subscribeTheme(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
