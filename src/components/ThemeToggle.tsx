import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { getTheme, setTheme, subscribeTheme, type Theme } from "@/lib/theme";
import { Button } from "./ui/button";

/** O tema aplicado agora; re-renderiza quando muda (mapas e gráficos que não leem CSS). */
export const useTheme = (): Theme => useSyncExternalStore(subscribeTheme, getTheme, () => "light");

/** Alterna entre o tema claro e o escuro. */
export function ThemeToggle() {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  const label = next === "dark" ? "Usar tema escuro" : "Usar tema claro";
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={() => setTheme(next)}>
      <Icon />
    </Button>
  );
}
