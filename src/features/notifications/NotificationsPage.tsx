import { getRouteApi, Link } from "@tanstack/react-router";
import { BellRing, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { alertNotificationEventIds, isUuid } from "@/lib/notifications";
import { DeliveryAttemptsTable } from "./DeliveryAttemptsTable";

const route = getRouteApi("/app/notifications");

export function NotificationsPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [draft, setDraft] = useState(search.q ?? "");
  const q = search.q?.trim();
  // Um id de janela de alerta vira os eventId dos três níveis.
  const eventIds = q ? (isUuid(q) ? alertNotificationEventIds(q) : [q]) : [];

  function submit(e: FormEvent) {
    e.preventDefault();
    void navigate({ search: { q: draft.trim() || undefined } });
  }

  return (
    <>
      <PageHeader
        title="Notificações"
        description="Tentativas de entrega de uma notificação. O channels não tem listagem geral: consulte por eventId."
      />
      <form
        onSubmit={submit}
        className="mb-6 flex flex-wrap items-end gap-3 rounded-lg border bg-surface p-3"
        role="search"
      >
        <Field label="eventId ou id da janela de alerta" htmlFor="notif-q" className="w-full max-w-xl">
          <Input
            id="notif-q"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="alert:3fa85f6457174562b3fc2c963f66afa6:1 ou 3fa85f64-5717-4562-b3fc-2c963f66afa6"
            spellCheck={false}
            autoComplete="off"
          />
        </Field>
        <Button type="submit">
          <Search aria-hidden /> Consultar
        </Button>
      </form>
      {eventIds.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
          <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
            <BellRing className="size-5" aria-hidden />
          </span>
          <div className="max-w-md space-y-1">
            <p className="font-medium">Consulte uma notificação</p>
            <p className="text-sm text-muted-foreground">
              Cole o <code className="font-mono text-xs">eventId</code> de uma notificação, ou o id de uma
              janela de alerta para ver as entregas dos três níveis de escalonamento.
            </p>
          </div>
          <Link
            to="/alerts"
            search={{ status: "Triggered" }}
            className="text-sm text-primary hover:underline"
          >
            Ou abra um alerta disparado e veja as entregas no detalhe
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {eventIds.map((id, i) => (
            <Card key={id}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  {eventIds.length > 1 && <StatusBadge value={`Level${i + 1}`} />}
                  <code className="font-mono text-xs break-all">{id}</code>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <DeliveryAttemptsTable
                  eventId={id}
                  page={eventIds.length === 1 ? search.page : undefined}
                  pageSize={eventIds.length === 1 ? search.pageSize : undefined}
                  onPageChange={
                    eventIds.length === 1
                      ? (p, s) => void navigate({ search: (prev) => ({ ...prev, page: p, pageSize: s }) })
                      : undefined
                  }
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
