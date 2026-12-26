import createClient from "openapi-fetch";
import { redirectToLogin, userManager } from "../auth/oidc";
import { config } from "../config";
import { ApiError, toApiError } from "./errors";

/** As rotas do OpenAPI começam em /api/v1/<serviço>; o gateway expõe {VITE_API_BASE}/<serviço>. */
export function toGatewayUrl(input: string | URL): URL {
  const url = new URL(input, window.location.origin);
  url.pathname = url.pathname.replace(/^\/api\/v1(?=\/)/, config.VITE_API_BASE);
  return url;
}

let renewing: Promise<string | undefined> | null = null;

/** Uma renovação silenciosa por vez, mesmo com várias requisições recebendo 401 juntas. */
function renewToken(): Promise<string | undefined> {
  renewing ??= userManager
    .signinSilent()
    .then((user) => user?.access_token)
    .catch(() => undefined)
    .finally(() => {
      renewing = null;
    });
  return renewing;
}

async function currentToken() {
  const user = await userManager.getUser();
  return user && !user.expired ? user.access_token : user?.access_token;
}

const MAX_RETRY_AFTER_SECONDS = 30;

function retryAfterMs(response: Response): number {
  const header = response.headers.get("Retry-After");
  const seconds = header ? Number(header) : NaN;
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds, MAX_RETRY_AFTER_SECONDS) * 1000;
  const date = header ? Date.parse(header) : NaN;
  if (Number.isFinite(date)) return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_AFTER_SECONDS * 1000);
  return 1000;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface PreparedRequest {
  url: URL;
  method: string;
  headers: Headers;
  /** Corpo em memória, para poder repetir a requisição (as buscas do geospatial são POST). */
  body: ArrayBuffer | undefined;
}

/** Copia entrada a entrada: `new Headers(outro)` perde tudo quando as duas implementações diferem (jsdom). */
function copyHeaders(source: Headers): Headers {
  const headers = new Headers();
  source.forEach((value, key) => headers.set(key, value));
  return headers;
}

async function send(req: PreparedRequest, token: string | undefined): Promise<Response> {
  const headers = copyHeaders(req.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  else headers.delete("Authorization");
  try {
    return await fetch(new Request(req.url, { method: req.method, headers, body: req.body }));
  } catch (cause) {
    throw ApiError.network(cause);
  }
}

/**
 * fetch com o token do usuário, renovação no 401 (guia, seção 6.4) e uma repetição no 429
 * respeitando o Retry-After. Lança ApiError para qualquer status de erro.
 */
export async function authFetch(input: Request | string | URL, init?: RequestInit): Promise<Response> {
  const original = input instanceof Request ? input : new Request(toGatewayUrl(input), init);
  const method = original.method.toUpperCase();
  const req: PreparedRequest = {
    url: toGatewayUrl(original.url),
    method,
    headers: copyHeaders(original.headers),
    body: method === "GET" || method === "HEAD" ? undefined : await original.arrayBuffer(),
  };

  let response = await send(req, await currentToken());

  if (response.status === 401) {
    const renewed = await renewToken();
    if (renewed) response = await send(req, renewed);
    if (response.status === 401) {
      void redirectToLogin();
      throw await toApiError(response);
    }
  }

  if (response.status === 429) {
    await sleep(retryAfterMs(response));
    response = await send(req, await currentToken());
  }

  if (!response.ok) throw await toApiError(response);
  return response;
}

export function serviceClient<Paths extends object>() {
  return createClient<Paths>({ baseUrl: window.location.origin, fetch: (request) => authFetch(request) });
}

/** Tira o envelope ResponseBaseDTO. */
export function unwrap<T>(body: { data?: T } | undefined): T {
  if (!body || body.data === undefined || body.data === null) {
    throw new ApiError(502, "EMPTY_RESPONSE", undefined, undefined, "A resposta veio sem dados.");
  }
  return body.data;
}

/** Baixa um arquivo com o token (um <a href> não leva o Authorization) e dispara o download. */
export async function downloadFile(
  path: string,
  query: Record<string, string | undefined>,
  fallbackName: string,
) {
  const url = toGatewayUrl(path);
  for (const [k, v] of Object.entries(query)) if (v) url.searchParams.set(k, v);
  const response = await authFetch(url);
  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const name = match?.[1] ? decodeURIComponent(match[1]) : fallbackName;
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

/** Normaliza a página (os campos de paginação são opcionais no contrato). */
export function toPaged<T>(
  data:
    | { items?: T[] | null; page?: number; pageSize?: number; totalItems?: number; totalPages?: number }
    | null
    | undefined,
): Paged<T> {
  return {
    items: data?.items ?? [],
    page: data?.page ?? 1,
    pageSize: data?.pageSize ?? 10,
    totalItems: data?.totalItems ?? 0,
    totalPages: data?.totalPages ?? 0,
  };
}

/** Lê todas as páginas (pageSize 50), com teto para não estourar o rate limit. */
export async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<Paged<T>>,
  maxPages = 20,
): Promise<{ items: T[]; truncated: boolean; totalItems: number }> {
  const first = await fetchPage(1);
  const items = [...first.items];
  const last = Math.min(first.totalPages, maxPages);
  for (let page = 2; page <= last; page++) items.push(...(await fetchPage(page)).items);
  return { items, truncated: first.totalPages > maxPages, totalItems: first.totalItems };
}
