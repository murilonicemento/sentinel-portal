import { Download } from "lucide-react";
import { useState } from "react";
import {
  exportReport,
  useAnalytics,
  useProcessingStatus,
  useReportSummary,
  type AnalyticsFilters,
} from "@/api/reporting";
import { NOTIFICATION_CHANNELS } from "@/api/channels";
import { orderBy } from "@/lib/series";
import { SEVERITY_LEVELS, useAllRegions } from "@/api/riskCatalog";
import { DateTime } from "@/components/DateTime";
import { Stat } from "@/components/Stat";
import { StatusBadge, statusLabel } from "@/components/StatusBadge";
import { ErrorState, fieldErrors } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { toast } from "@/components/ui/toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { describeError } from "@/api/errors";
import { formatNumber, formatRatio, formatScore, isoToLocalInput, localInputToIso } from "@/lib/format";
import { CountBarChart, ShareChart, TimeSeriesChart } from "@/components/charts";

export function TenantReports({
  tenantId,
  filters,
  onChange,
}: {
  tenantId: string;
  filters: AnalyticsFilters;
  onChange: (f: AnalyticsFilters) => void;
}) {
  const summary = useReportSummary(tenantId);
  const status = useProcessingStatus(tenantId);
  const analytics = useAnalytics(tenantId, filters);
  const regions = useAllRegions();
  const [downloading, setDownloading] = useState<"csv" | "json" | null>(null);
  const [downloadError, setDownloadError] = useState<unknown>(null);
  const rangeInvalid = !!(filters.StartDate && filters.EndDate && filters.StartDate > filters.EndDate);

  const set = (patch: Partial<AnalyticsFilters>) => onChange({ ...filters, ...patch });

  async function download(format: "csv" | "json") {
    setDownloading(format);
    setDownloadError(null);
    try {
      await exportReport(tenantId, filters, format);
      toast(`Relatório em ${format.toUpperCase()} baixado`);
    } catch (e) {
      setDownloadError(e);
    } finally {
      setDownloading(null);
    }
  }

  const a = analytics.data;
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Resumo</CardTitle>
          </CardHeader>
          <CardContent>
            {summary.error ? (
              <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat
                  label="Eventos processados"
                  value={formatNumber(summary.data?.processedEvents)}
                  loading={summary.isPending}
                />
                <Stat
                  label="Alertas"
                  value={formatNumber(summary.data?.totalAlerts)}
                  loading={summary.isPending}
                />
                <Stat
                  label="Entregas com sucesso"
                  value={formatNumber(summary.data?.successfulDeliveries)}
                  loading={summary.isPending}
                />
                <Stat
                  label="Risco médio"
                  value={formatScore(summary.data?.averageRiskScore)}
                  loading={summary.isPending}
                />
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Processamento</CardTitle>
            {status.data && <StatusBadge value={status.data.status} />}
          </CardHeader>
          <CardContent>
            {status.error ? (
              <ErrorState error={status.error} onRetry={() => void status.refetch()} />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Stat
                  label="Processados"
                  value={formatNumber(status.data?.processedEvents)}
                  loading={status.isPending}
                />
                <Stat
                  label="Rejeitados"
                  value={formatNumber(status.data?.rejectedEvents)}
                  loading={status.isPending}
                />
                <p className="col-span-2 text-xs text-muted-foreground">
                  Atualizado em <DateTime value={status.data?.timestamp} />
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Análise</CardTitle>
            <CardDescription>Filtros em UTC; a série temporal agrupa por dia UTC.</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!!downloading || rangeInvalid}
              onClick={() => void download("csv")}
            >
              <Download /> {downloading === "csv" ? "Baixando…" : "Baixar CSV"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!!downloading || rangeInvalid}
              onClick={() => void download("json")}
            >
              <Download /> {downloading === "json" ? "Baixando…" : "Baixar JSON"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {downloadError != null && (
            <Notice tone="danger" role="alert">
              Não foi possível baixar o relatório: {describeError(downloadError).title}
            </Notice>
          )}
          <div className="flex flex-wrap gap-3">
            <Field label="De" htmlFor="rep-start" error={fieldErrors(analytics.error, "StartDate")}>
              <Input
                id="rep-start"
                type="datetime-local"
                value={isoToLocalInput(filters.StartDate)}
                onChange={(e) => set({ StartDate: localInputToIso(e.target.value) })}
              />
            </Field>
            <Field
              label="Até"
              htmlFor="rep-end"
              error={
                rangeInvalid
                  ? ["A data final deve ser depois da inicial."]
                  : fieldErrors(analytics.error, "EndDate")
              }
            >
              <Input
                id="rep-end"
                type="datetime-local"
                aria-invalid={rangeInvalid || undefined}
                value={isoToLocalInput(filters.EndDate)}
                onChange={(e) => set({ EndDate: localInputToIso(e.target.value) })}
              />
            </Field>
            <Field label="Região" htmlFor="rep-region">
              <Select
                id="rep-region"
                value={filters.Region ?? ""}
                onChange={(e) => set({ Region: e.target.value || undefined })}
              >
                <option value="">Todas</option>
                {(regions.data?.items ?? []).map((r) => (
                  <option key={r.regionId} value={r.regionCode}>
                    {r.regionCode}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Severidade" htmlFor="rep-severity">
              <Select
                id="rep-severity"
                value={filters.Severity ?? ""}
                onChange={(e) => set({ Severity: e.target.value || undefined })}
              >
                <option value="">Todas</option>
                {SEVERITY_LEVELS.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Canal" htmlFor="rep-channel">
              <Select
                id="rep-channel"
                value={filters.Channel ?? ""}
                onChange={(e) => set({ Channel: e.target.value || undefined })}
              >
                <option value="">Todos</option>
                {NOTIFICATION_CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            {Object.values(filters).some(Boolean) && (
              <Button variant="link" size="sm" className="self-end" onClick={() => onChange({})}>
                Limpar filtros
              </Button>
            )}
          </div>

          {rangeInvalid ? null : analytics.error && !a ? (
            <ErrorState error={analytics.error} onRetry={() => void analytics.refetch()} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
                <Stat label="Eventos" value={formatNumber(a?.processedEvents)} loading={!a} />
                <Stat label="Alertas" value={formatNumber(a?.alertCount)} loading={!a} />
                <Stat label="Entregas ok" value={formatNumber(a?.successfulDeliveries)} loading={!a} />
                <Stat label="Entregas falhas" value={formatNumber(a?.failedDeliveries)} loading={!a} />
                <Stat label="Taxa de entrega" value={formatRatio(a?.deliveryRate)} loading={!a} />
                <Stat label="Taxa de falha" value={formatRatio(a?.failureRate)} loading={!a} />
                <Stat label="Risco médio" value={formatScore(a?.averageRiskScore)} loading={!a} />
                <Stat label="Risco máximo" value={formatScore(a?.maxRiskScore)} loading={!a} />
              </div>
              {a && (
                <div className="grid gap-6 lg:grid-cols-2">
                  <section className="lg:col-span-2">
                    <h3 className="mb-2 text-sm font-medium">Série temporal</h3>
                    <TimeSeriesChart data={a.timeSeries} />
                  </section>
                  <section>
                    <h3 className="mb-2 text-sm font-medium">Por região</h3>
                    <CountBarChart data={a.regions} label="Região" />
                  </section>
                  <section>
                    <h3 className="mb-2 text-sm font-medium">Por severidade</h3>
                    <CountBarChart
                      data={orderBy(a.severities, SEVERITY_LEVELS).map((d) => ({
                        ...d,
                        key: statusLabel(d.key),
                      }))}
                      order="given"
                      label="Severidade"
                    />
                  </section>
                  <section>
                    <h3 className="mb-2 text-sm font-medium">Por canal</h3>
                    <ShareChart data={a.channels} label="Canal" colorOrder={NOTIFICATION_CHANNELS} />
                  </section>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
