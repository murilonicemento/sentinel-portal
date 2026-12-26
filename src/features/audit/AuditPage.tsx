import { getRouteApi } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { AuditExplorer } from "./AuditExplorer";

const route = getRouteApi("/app/audit");

export function AuditPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  return (
    <>
      <PageHeader
        title="Auditoria"
        description="Registros de auditoria de um tenant ou da plataforma. Exportações e estados completos exigem outros papéis."
      />
      <AuditExplorer
        filters={search}
        onChange={(patch) => void navigate({ search: (prev) => ({ ...prev, ...patch }) })}
      />
    </>
  );
}
