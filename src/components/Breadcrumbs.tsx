import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { findNavItem } from "./navigation";

/**
 * Trilha da página: grupo do menu › tela › detalhe. `current` é o último nível nas telas de detalhe
 * (o nome do tenant, a janela de alerta); nas telas de lista a trilha termina na própria tela.
 */
export function Breadcrumbs({ current }: { current?: string }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const match = findNavItem(pathname);
  if (!match) return null;
  const isDetail = pathname !== match.item.to;
  return (
    <nav aria-label="Trilha" className="mb-2 text-xs text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1">
        <li>{match.group.label}</li>
        <li aria-hidden>
          <ChevronRight className="size-3" />
        </li>
        <li>
          {isDetail ? (
            <Link to={match.item.to} className="hover:text-foreground hover:underline">
              {match.item.label}
            </Link>
          ) : (
            <span aria-current="page" className="text-foreground">
              {match.item.label}
            </span>
          )}
        </li>
        {isDetail && current && (
          <>
            <li aria-hidden>
              <ChevronRight className="size-3" />
            </li>
            <li aria-current="page" className="max-w-[40ch] truncate text-foreground">
              {current}
            </li>
          </>
        )}
      </ol>
    </nav>
  );
}
