import { Link } from "@tanstack/react-router";
import { useAuth } from "react-oidc-context";
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChartArea,
  ExternalLink,
  Gauge,
  LogOut,
  Map as MapIcon,
  Menu,
  ScrollText,
  ShieldAlert,
  Siren,
  Tags,
  TriangleAlert,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { config } from "@/config";
import { decodeAccessToken, writeRoles } from "@/auth/claims";
import { ThemeToggle } from "./ThemeToggle";
import { Button } from "./ui/button";
import { cn } from "@/lib/cn";

const nav = [
  { to: "/", label: "Visão geral", icon: Gauge, exact: true },
  { to: "/analytics", label: "Painel analítico", icon: ChartArea },
  { to: "/tenants", label: "Tenants", icon: Building2 },
  { to: "/plans", label: "Planos", icon: Tags },
  { to: "/events", label: "Eventos detectados", icon: Activity },
  { to: "/alerts", label: "Alertas", icon: Siren },
  { to: "/notifications", label: "Notificações", icon: Bell },
  { to: "/map", label: "Mapa", icon: MapIcon },
  { to: "/risk-catalog", label: "Catálogo de risco", icon: BookOpen },
  { to: "/risk-evaluations", label: "Avaliações de risco", icon: BarChart3 },
  { to: "/audit", label: "Auditoria", icon: ScrollText },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const username = auth.user?.profile.preferred_username ?? auth.user?.profile.sub ?? "";
  const extraRoles = writeRoles(decodeAccessToken(auth.user?.access_token));

  return (
    <div className="flex min-h-full">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded bg-surface p-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Ir para o conteúdo
      </a>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:flex md:h-screen",
          menuOpen ? "flex" : "hidden",
        )}
      >
        <div className="flex items-center gap-2 px-5 py-5">
          <ShieldAlert className="size-5 text-teal-300" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-white">Sentinel</p>
            <p className="text-[11px] text-sidebar-foreground/70">Portal da plataforma</p>
          </div>
        </div>
        <nav aria-label="Seções" className="flex-1 overflow-y-auto px-3 pb-4">
          <ul className="space-y-0.5">
            {nav.map(({ to, label, icon: Icon, ...rest }) => (
              <li key={to}>
                <Link
                  to={to}
                  activeOptions={{ exact: "exact" in rest, includeSearch: false }}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm hover:bg-white/10 hover:text-white"
                  activeProps={{ className: "bg-white/10 text-white font-medium", "aria-current": "page" }}
                >
                  <Icon className="size-4" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="px-5 pb-4 text-[11px] text-sidebar-foreground/60">Somente leitura</p>
      </aside>
      {menuOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 md:hidden"
          onClick={() => setMenuOpen(false)}
          aria-hidden
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-surface/95 px-4 backdrop-blur md:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Abrir menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu />
          </Button>
          <div className="flex-1" />
          {config.VITE_GRAFANA_URL && (
            <a
              href={config.VITE_GRAFANA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              Grafana <ExternalLink className="size-3.5" aria-hidden />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
          )}
          <ThemeToggle />
          <span className="hidden h-5 w-px bg-border sm:block" aria-hidden />
          <span className="text-sm font-medium" data-testid="username">
            {username}
          </span>
          <Button variant="outline" size="sm" onClick={() => void auth.signoutRedirect()}>
            <LogOut /> Sair
          </Button>
        </header>
        {extraRoles.length > 0 && (
          <div
            role="note"
            className="flex items-start gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200 md:px-6"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>
              Seu token também tem papéis de escrita ({extraRoles.join(", ")}). O portal continua somente
              leitura, mas o token vale fora dele com essas permissões. O recomendado é um usuário só com
              Platform.Read.
            </p>
          </div>
        )}
        <main id="conteudo" className="flex-1 px-4 py-6 md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
