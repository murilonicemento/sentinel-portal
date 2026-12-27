import { Link, useRouterState } from "@tanstack/react-router";
import { useAuth } from "react-oidc-context";
import { ExternalLink, Globe, Lock, LogOut, Menu, ShieldAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import { config } from "@/config";
import { decodeAccessToken, writeRoles } from "@/auth/claims";
import { NAV_GROUPS } from "./navigation";
import { ThemeToggle } from "./ThemeToggle";
import { Button } from "./ui/button";
import { Notice } from "./ui/notice";
import { Sheet } from "./ui/sheet";
import { Tooltip } from "./ui/tooltip";
import { cn } from "@/lib/cn";

/**
 * Casca da aplicação. Três layouts: barra lateral completa (lg+), trilho só de ícones com tooltip
 * (md a lg, para sobrar espaço às tabelas no tablet) e menu em gaveta no celular.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const username = auth.user?.profile.preferred_username ?? auth.user?.profile.sub ?? "";
  const extraRoles = writeRoles(decodeAccessToken(auth.user?.access_token));
  // Troca de página: a nova entra com um fade curto. Só o caminho conta (mudar filtros não anima), e o
  // já resolvido: a página antiga não remonta enquanto a nova carrega.
  const pathname = useRouterState({
    select: (s) => (s.resolvedLocation ?? s.location).pathname,
  });

  return (
    <div className="flex min-h-full">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-surface p-2 shadow focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Ir para o conteúdo
      </a>

      <aside className="sticky top-0 hidden h-screen w-14 shrink-0 flex-col border-r bg-sidebar md:flex lg:w-60">
        <Brand compact />
        <SidebarNav compact />
        <ReadOnlyBadge compact />
      </aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen} title="Menu" side="left" hideHeader>
        <div className="flex h-full flex-col bg-sidebar">
          <Brand />
          <SidebarNav onNavigate={() => setMenuOpen(false)} />
          <ReadOnlyBadge />
        </div>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/70 sm:gap-3 md:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Abrir menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu />
          </Button>
          <span className="text-sm font-semibold md:hidden">Sentinel</span>
          <Tooltip content="Platform.Read: você vê os dados de todos os tenants, sem poder alterá-los.">
            <span
              tabIndex={0}
              className="hidden items-center gap-1.5 rounded-md border bg-surface px-2 py-1 text-xs text-muted-foreground sm:inline-flex"
            >
              <Globe className="size-3.5 text-primary" aria-hidden />
              Escopo: <span className="font-medium text-foreground">todos os tenants</span>
            </span>
          </Tooltip>
          <div className="flex-1" />
          {config.VITE_GRAFANA_URL && (
            <Button variant="ghost" size="sm" asChild className="h-8">
              <a href={config.VITE_GRAFANA_URL} target="_blank" rel="noopener noreferrer">
                <span className="hidden sm:inline">Grafana</span>
                <ExternalLink aria-hidden />
                <span className="sr-only">
                  <span className="sm:hidden">Grafana</span> (abre em nova aba)
                </span>
              </a>
            </Button>
          )}
          <ThemeToggle />
          <span className="h-5 w-px bg-border" aria-hidden />
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden
              className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground uppercase"
            >
              {initials(username)}
            </span>
            <span
              className="hidden max-w-40 truncate text-sm font-medium sm:block"
              data-testid="username"
              title={username}
            >
              {username}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-8"
            aria-label="Sair"
            onClick={() => void auth.signoutRedirect()}
          >
            <LogOut aria-hidden />
            <span className="hidden sm:inline">Sair</span>
          </Button>
        </header>
        {extraRoles.length > 0 && (
          <Notice tone="warning" role="note" className="rounded-none border-x-0 border-t-0 px-4 md:px-6">
            Seu token também tem papéis de escrita ({extraRoles.join(", ")}). O portal continua somente
            leitura, mas o token vale fora dele com essas permissões. O recomendado é um usuário só com
            Platform.Read.
          </Notice>
        )}
        <main
          id="conteudo"
          className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 md:px-6 lg:px-8 lg:py-8"
        >
          <div key={pathname} className="animate-page-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function initials(name: string) {
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).slice(0, 2) || "?";
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-2.5 border-b px-3.5 lg:px-4">
      <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
        <ShieldAlert className="size-4" aria-hidden />
      </span>
      <div className={cn("min-w-0", compact && "hidden lg:block")}>
        <p className="text-sm leading-tight font-semibold">Sentinel</p>
        <p className="text-[11px] leading-tight text-muted-foreground">Portal da plataforma</p>
      </div>
    </div>
  );
}

function SidebarNav({ compact, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Seções" className="flex-1 overflow-y-auto px-2 py-3 lg:px-3">
      {NAV_GROUPS.map((group, gi) => (
        <div key={group.label} className={cn(gi > 0 && "mt-4")}>
          <p
            className={cn(
              "mb-1 px-2.5 text-[11px] font-medium tracking-wide text-subtle-foreground uppercase",
              compact && "sr-only lg:not-sr-only",
            )}
          >
            {group.label}
          </p>
          {compact && gi > 0 && <div aria-hidden className="mx-2 mb-2 border-t lg:hidden" />}
          <ul className="space-y-0.5">
            {group.items.map(({ to, label, icon: Icon, exact }) => {
              const link = (
                <Link
                  to={to}
                  activeOptions={{ exact: !!exact, includeSearch: false }}
                  onClick={onNavigate}
                  className={cn(
                    "group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm text-sidebar-foreground transition-colors hover:bg-muted hover:text-foreground",
                    compact && "justify-center px-0 lg:justify-start lg:px-2.5",
                  )}
                  activeProps={{
                    className:
                      "bg-sidebar-active text-foreground font-medium shadow-xs ring-1 ring-border hover:bg-sidebar-active",
                    "aria-current": "page",
                  }}
                >
                  <Icon
                    className="size-4 shrink-0 text-subtle-foreground group-hover:text-foreground group-aria-[current=page]:text-primary"
                    aria-hidden
                  />
                  <span className={cn("truncate", compact && "sr-only lg:not-sr-only")}>{label}</span>
                </Link>
              );
              return (
                <li key={to}>
                  {compact ? (
                    <Tooltip content={label} side="right" contentClassName="lg:hidden">
                      {link}
                    </Tooltip>
                  ) : (
                    link
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function ReadOnlyBadge({ compact }: { compact?: boolean }) {
  return (
    <div className="shrink-0 border-t p-3">
      <p
        className={cn(
          "flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground",
          compact && "justify-center lg:justify-start",
        )}
        title="Nenhuma ação de escrita existe neste portal."
      >
        <Lock className="size-3.5 shrink-0" aria-hidden />
        <span className={cn(compact && "sr-only lg:not-sr-only")}>Somente leitura</span>
      </p>
    </div>
  );
}
