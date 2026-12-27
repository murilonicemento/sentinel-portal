import type { ColumnDef } from "@tanstack/react-table";
import { differenceInMilliseconds, subDays } from "date-fns";
import { ChevronRight, ShieldAlert, ShieldCheck } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import {
  AUDIT_EVENT_TYPES,
  MAX_AUDIT_RANGE_DAYS,
  PLATFORM_SCOPE,
  useAuditRecord,
  useAuditRecords,
  type AuditRecordSummary,
} from "@/api/audit";
import { useAllTenants } from "@/api/tenantsBilling";
import { DataTable } from "@/components/DataTable";
import { DateTime } from "@/components/DateTime";
import { JsonView } from "@/components/JsonView";
import { ShortId } from "@/components/ShortId";
import { TenantName } from "@/components/TenantName";
import { ErrorState, fieldErrors } from "@/components/states";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { isoToLocalInput, localInputToIso } from "@/lib/format";
import { DEFAULT_PAGE_SIZE } from "@/routes/search";

export interface AuditUiFilters {
  scope?: string;
  from?: string;
  to?: string;
  eventType?: (typeof AUDIT_EVENT_TYPES)[number];
  sourceService?: string;
  actorId?: string;
  resourceType?: string;
  resourceId?: string;
  correlationId?: string;
  sortBy?: "occurredAt" | "recordedAt";
  sortDirection?: "asc" | "desc";
  page?: number;
  pageSize?: number;
  record?: string;
}

const MAX_RANGE_MS = MAX_AUDIT_RANGE_DAYS * 24 * 60 * 60 * 1000;

/** Período obrigatório, [from, to), no máximo 90 dias. Devolve a mensagem de erro, se houver. */
export function validateAuditRange(from: string, to: string): string | undefined {
  const ms = differenceInMilliseconds(new Date(to), new Date(from));
  if (Number.isNaN(ms)) return "Informe o início e o fim do período.";
  if (ms <= 0) return "O fim do período deve ser depois do início.";
  if (ms > MAX_RANGE_MS) return `O período pode ter no máximo ${MAX_AUDIT_RANGE_DAYS} dias.`;
  return undefined;
}

const TEXT_FILTERS = [
  ["sourceService", "Serviço de origem", "tenants-billing"],
  ["actorId", "Ator (id)", ""],
  ["resourceType", "Tipo do recurso", "Tenant"],
  ["resourceId", "Id do recurso", ""],
  ["correlationId", "Correlation id", ""],
] as const;

/**
 * Consulta da auditoria. `scope` vira o cabeçalho X-Tenant-Id; com `fixedScope` (aba do tenant)
 * o seletor de escopo some.
 */
export function AuditExplorer({
  filters,
  onChange,
  fixedScope,
}: {
  filters: AuditUiFilters;
  onChange: (patch: Partial<AuditUiFilters>) => void;
  fixedScope?: boolean;
}) {
  const [defaults] = useState(() => {
    const now = new Date();
    return { from: subDays(now, 7).toISOString(), to: now.toISOString() };
  });
  const from = filters.from ?? defaults.from;
  const to = filters.to ?? defaults.to;
  const rangeError = validateAuditRange(from, to);
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? DEFAULT_PAGE_SIZE;
  const scope = filters.scope;

  const q = useAuditRecords(
    scope,
    {
      from,
      to,
      eventType: filters.eventType,
      sourceService: filters.sourceService,
      actorId: filters.actorId,
      resourceType: filters.resourceType,
      resourceId: filters.resourceId,
      correlationId: filters.correlationId,
      sortBy: filters.sortBy,
      sortDirection: filters.sortDirection,
      page,
      pageSize,
    },
    !rangeError,
  );

  const set = (patch: Partial<AuditUiFilters>) => onChange({ page: undefined, ...patch });

  const columns = useMemo<ColumnDef<AuditRecordSummary, unknown>[]>(
    () => [
      { header: "Ocorrido em", cell: ({ row }) => <DateTime value={row.original.occurredAt} seconds /> },
      { header: "Tipo", cell: ({ row }) => <span className="font-medium">{row.original.eventType}</span> },
      { header: "Ação", cell: ({ row }) => <code className="font-mono text-xs">{row.original.action}</code> },
      {
        header: "Ator",
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1 text-xs">
            {row.original.actor?.type ?? "—"} <ShortId id={row.original.actor?.id} />
          </span>
        ),
      },
      { header: "Serviço", accessorKey: "sourceService", meta: { muted: true } },
      {
        header: "Recurso",
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1 text-xs">
            {row.original.resource?.type ?? "—"} <ShortId id={row.original.resource?.id} />
          </span>
        ),
      },
      {
        header: "Registrado em",
        meta: { muted: true },
        cell: ({ row }) => <DateTime value={row.original.recordedAt} seconds />,
      },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <AuditFilterForm
        key={JSON.stringify([
          filters.sourceService,
          filters.actorId,
          filters.resourceType,
          filters.resourceId,
          filters.correlationId,
        ])}
        filters={filters}
        from={from}
        to={to}
        rangeError={rangeError}
        apiError={q.error}
        fixedScope={fixedScope}
        onChange={set}
      />
      {!scope ? (
        <p className="rounded-lg border bg-surface p-4 text-sm text-muted-foreground">
          Escolha um tenant ou o escopo da plataforma para consultar a auditoria.
        </p>
      ) : rangeError ? null : (
        <DataTable
          columns={columns}
          data={q.data}
          isLoading={q.isPending}
          isFetching={q.isFetching}
          error={q.error}
          onRetry={() => void q.refetch()}
          emptyMessage="Nenhum registro de auditoria no período com esses filtros."
          rowKey={(r, i) => r.id ?? `${r.eventId}-${i}`}
          caption="Registros de auditoria"
          onRowClick={(r) => r.id && onChange({ record: r.id })}
          isRowSelected={(r) => r.id === filters.record}
          pagination={{ page, pageSize, onChange: (p, s) => onChange({ page: p, pageSize: s }) }}
        />
      )}
      <Sheet
        open={!!filters.record && !!scope}
        onOpenChange={(open) => !open && onChange({ record: undefined })}
        title="Registro de auditoria"
        description={filters.record}
      >
        {filters.record && scope && <AuditRecordDetail scope={scope} id={filters.record} />}
      </Sheet>
    </div>
  );
}

function AuditFilterForm({
  filters,
  from,
  to,
  rangeError,
  apiError,
  fixedScope,
  onChange,
}: {
  filters: AuditUiFilters;
  from: string;
  to: string;
  rangeError?: string;
  apiError: unknown;
  fixedScope?: boolean;
  onChange: (patch: Partial<AuditUiFilters>) => void;
}) {
  const tenants = useAllTenants();
  // Os campos de texto só vão para a URL ao aplicar, para não consultar a cada tecla (limite de 120/min).
  const [text, setText] = useState(() =>
    Object.fromEntries(TEXT_FILTERS.map(([k]) => [k, filters[k] ?? ""])),
  );

  function apply(e: FormEvent) {
    e.preventDefault();
    onChange(Object.fromEntries(TEXT_FILTERS.map(([k]) => [k, text[k]?.trim() || undefined])));
  }

  const activeText = TEXT_FILTERS.filter(([k]) => filters[k]).length;
  return (
    <form
      onSubmit={apply}
      className="min-w-0 rounded-lg border bg-surface p-3"
      aria-label="Filtros da auditoria"
    >
      <div className="flex flex-wrap items-end gap-3">
        {!fixedScope && (
          <Field label="Escopo (X-Tenant-Id)" htmlFor="au-scope" className="min-w-64">
            <Select
              id="au-scope"
              value={filters.scope ?? ""}
              onChange={(e) => onChange({ scope: e.target.value || undefined, record: undefined })}
            >
              <option value="">Escolha…</option>
              <option value={PLATFORM_SCOPE}>Plataforma (registros sem tenant)</option>
              {(tenants.data?.items ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field
          label="De (inclusivo)"
          htmlFor="au-from"
          error={rangeError ? [rangeError] : fieldErrors(apiError, "from")}
        >
          <Input
            id="au-from"
            type="datetime-local"
            aria-invalid={!!rangeError || undefined}
            value={isoToLocalInput(from)}
            onChange={(e) => onChange({ from: localInputToIso(e.target.value) })}
          />
        </Field>
        <Field label="Até (exclusivo)" htmlFor="au-to" error={fieldErrors(apiError, "to")}>
          <Input
            id="au-to"
            type="datetime-local"
            aria-invalid={!!rangeError || undefined}
            value={isoToLocalInput(to)}
            onChange={(e) => onChange({ to: localInputToIso(e.target.value) })}
          />
        </Field>
        <Field label="Tipo de evento" htmlFor="au-type" error={fieldErrors(apiError, "eventType")}>
          <Select
            id="au-type"
            value={filters.eventType ?? ""}
            onChange={(e) =>
              onChange({ eventType: (e.target.value || undefined) as AuditUiFilters["eventType"] })
            }
          >
            <option value="">Todos</option>
            {AUDIT_EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Ordenar por" htmlFor="au-sort">
          <Select
            id="au-sort"
            value={`${filters.sortBy ?? "occurredAt"}:${filters.sortDirection ?? "desc"}`}
            onChange={(e) => {
              const [sortBy, sortDirection] = e.target.value.split(":") as [
                AuditUiFilters["sortBy"],
                AuditUiFilters["sortDirection"],
              ];
              onChange({ sortBy, sortDirection });
            }}
          >
            <option value="occurredAt:desc">Ocorrido em, mais recentes</option>
            <option value="occurredAt:asc">Ocorrido em, mais antigos</option>
            <option value="recordedAt:desc">Registrado em, mais recentes</option>
            <option value="recordedAt:asc">Registrado em, mais antigos</option>
          </Select>
        </Field>
      </div>
      {/* Os filtros por texto ficam recolhidos: a maioria das consultas usa só escopo, período e tipo. */}
      <details className="group mt-3 animate-disclosure border-t pt-3" open={activeText > 0}>
        <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded text-xs font-medium text-muted-foreground select-none hover:text-foreground">
          <ChevronRight
            className="size-3.5 transition-transform duration-200 group-open:rotate-90"
            aria-hidden
          />
          Mais filtros
          {activeText > 0 && (
            <span className="rounded bg-accent px-1.5 text-[11px] text-accent-foreground tabular-nums">
              {activeText} ativo{activeText > 1 ? "s" : ""}
            </span>
          )}
        </summary>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          {TEXT_FILTERS.map(([key, label, placeholder]) => (
            <Field key={key} label={label} htmlFor={`au-${key}`} error={fieldErrors(apiError, key)}>
              <Input
                id={`au-${key}`}
                value={text[key] ?? ""}
                placeholder={placeholder}
                spellCheck={false}
                onChange={(e) => setText((t) => ({ ...t, [key]: e.target.value }))}
              />
            </Field>
          ))}
          <Button type="submit" variant="outline">
            Aplicar
          </Button>
        </div>
      </details>
    </form>
  );
}

function AuditRecordDetail({ scope, id }: { scope: string; id: string }) {
  const q = useAuditRecord(scope, id);
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data) return <Skeleton className="h-64 w-full" />;
  const {
    record,
    metadata,
    statesRedacted,
    integrityHash,
    integrityVerified,
    schemaVersion,
    beforeState,
    afterState,
  } = q.data;
  return (
    <div className="space-y-4 text-sm">
      {integrityVerified ? (
        <Notice tone="success" icon={ShieldCheck}>
          Integridade verificada
        </Notice>
      ) : (
        <Notice tone="danger" icon={ShieldAlert} role="alert" className="font-medium">
          Falha na verificação de integridade: o registro pode ter sido adulterado.
        </Notice>
      )}
      <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-2">
        <dt className="text-muted-foreground">Tipo</dt>
        <dd>
          {record.eventType} <span className="text-xs text-muted-foreground">v{record.eventVersion}</span>
        </dd>
        <dt className="text-muted-foreground">Ação</dt>
        <dd className="font-mono text-xs">{record.action ?? "—"}</dd>
        <dt className="text-muted-foreground">Tenant</dt>
        <dd>
          <TenantName id={record.tenantId} />
        </dd>
        <dt className="text-muted-foreground">Ator</dt>
        <dd>
          {record.actor?.type ?? "—"} <ShortId id={record.actor?.id} />
        </dd>
        <dt className="text-muted-foreground">Recurso</dt>
        <dd>
          {record.resource?.type ?? "—"} <ShortId id={record.resource?.id} />
        </dd>
        <dt className="text-muted-foreground">Serviço</dt>
        <dd>{record.sourceService}</dd>
        <dt className="text-muted-foreground">Ocorrido em</dt>
        <dd>
          <DateTime value={record.occurredAt} seconds />
        </dd>
        <dt className="text-muted-foreground">Registrado em</dt>
        <dd>
          <DateTime value={record.recordedAt} seconds />
        </dd>
        <dt className="text-muted-foreground">Evento</dt>
        <dd>
          <ShortId id={record.eventId} />
        </dd>
        <dt className="text-muted-foreground">Correlation</dt>
        <dd>
          <ShortId id={record.correlationId} />
        </dd>
        <dt className="text-muted-foreground">Causation</dt>
        <dd>
          <ShortId id={record.causationId} />
        </dd>
        <dt className="text-muted-foreground">Hash</dt>
        <dd className="font-mono text-xs break-all">{integrityHash}</dd>
        <dt className="text-muted-foreground">Schema</dt>
        <dd>v{schemaVersion}</dd>
      </dl>
      <JsonView value={metadata} summary="Metadados" open />
      {statesRedacted ? (
        <p className="rounded-md border bg-muted px-3 py-2 text-muted-foreground">
          Estados ocultos para o seu perfil.
        </p>
      ) : (
        <>
          <JsonView value={beforeState} summary="Estado anterior" />
          <JsonView value={afterState} summary="Estado posterior" />
        </>
      )}
    </div>
  );
}
