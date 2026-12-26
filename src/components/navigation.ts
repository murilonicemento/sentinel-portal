import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChartArea,
  Gauge,
  Map as MapIcon,
  ScrollText,
  Siren,
  Tags,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Menu lateral por tarefa do operador: acompanhar, agir sobre alertas, consultar risco, administrar. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Monitoramento",
    items: [
      { to: "/", label: "Visão geral", icon: Gauge, exact: true },
      { to: "/analytics", label: "Painel analítico", icon: ChartArea },
      { to: "/map", label: "Mapa", icon: MapIcon },
    ],
  },
  {
    label: "Operação",
    items: [
      { to: "/alerts", label: "Alertas", icon: Siren },
      { to: "/events", label: "Eventos detectados", icon: Activity },
      { to: "/notifications", label: "Notificações", icon: Bell },
    ],
  },
  {
    label: "Risco",
    items: [
      { to: "/risk-catalog", label: "Catálogo de risco", icon: BookOpen },
      { to: "/risk-evaluations", label: "Avaliações de risco", icon: BarChart3 },
    ],
  },
  {
    label: "Administração",
    items: [
      { to: "/tenants", label: "Tenants", icon: Building2 },
      { to: "/plans", label: "Planos", icon: Tags },
      { to: "/audit", label: "Auditoria", icon: ScrollText },
    ],
  },
];

/** O item de menu e o grupo da URL atual (o prefixo mais longo). */
export function findNavItem(pathname: string): { group: NavGroup; item: NavItem } | undefined {
  let best: { group: NavGroup; item: NavItem } | undefined;
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      const hit = item.exact
        ? pathname === item.to
        : pathname === item.to || pathname.startsWith(`${item.to}/`);
      if (hit && (!best || item.to.length > best.item.to.length)) best = { group, item };
    }
  }
  return best;
}
