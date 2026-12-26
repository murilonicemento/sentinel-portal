import { Link } from "@tanstack/react-router";
import { useTenantNames } from "@/api/tenantsBilling";
import { ShortId } from "./ShortId";

/** Nome do tenant cruzado da lista em cache; `null` é escopo de plataforma. */
export function TenantName({ id, link = true }: { id: string | null | undefined; link?: boolean }) {
  const names = useTenantNames();
  if (!id) return <span className="text-muted-foreground italic">Plataforma</span>;
  const tenant = names.get(id);
  if (!tenant) return <ShortId id={id} />;
  return link ? (
    <Link
      to="/tenants/$tenantId"
      params={{ tenantId: id }}
      className="hover:underline"
      onClick={(e) => e.stopPropagation()}
    >
      {tenant.name}
    </Link>
  ) : (
    <span>{tenant.name}</span>
  );
}
