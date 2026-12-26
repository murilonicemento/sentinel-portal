const UUID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

export const ESCALATION_LEVELS = ["Level1", "Level2", "Level3"] as const;

export const isUuid = (value: string) => UUID.test(value.trim());

/** `alert:<id da janela sem hífens>:<nível 1 a 3>` (guia, seção 9.4). */
export function alertNotificationEventId(windowId: string, level: number): string {
  if (!Number.isInteger(level) || level < 1 || level > 3) throw new RangeError(`Nível inválido: ${level}`);
  return `alert:${windowId.trim().replace(/-/g, "").toLowerCase()}:${level}`;
}

/** "Level2" → 2; null ou desconhecido → 0 (antes do disparo). */
export function escalationNumber(level: string | null | undefined): number {
  const m = /^Level([1-3])$/.exec(level ?? "");
  return m ? Number(m[1]) : 0;
}

/** Os eventId de notificação dos níveis 1 até `upTo`. */
export function alertNotificationEventIds(windowId: string, upTo = 3): string[] {
  return Array.from({ length: upTo }, (_, i) => alertNotificationEventId(windowId, i + 1));
}
