/** Busca e paginação locais, para listas que já estão inteiras no cliente (ex.: todos os tenants). */

/** Minúsculas e sem acento: "São Paulo" casa com "sao paulo". */
export function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/** Cada palavra da busca precisa aparecer em algum dos campos. */
export function matchesQuery(query: string, fields: (string | null | undefined)[]): boolean {
  const terms = foldText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = foldText(fields.filter(Boolean).join(" "));
  return terms.every((t) => haystack.includes(t));
}

export function paginateLocal<T>(items: T[], page: number, pageSize: number) {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  return {
    items: items.slice((current - 1) * pageSize, current * pageSize),
    page: current,
    pageSize,
    totalItems,
    totalPages,
  };
}
