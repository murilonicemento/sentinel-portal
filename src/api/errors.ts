/** Problem Details (RFC 9457) com as extensões da Sentinel. */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string | undefined,
    public traceId: string | undefined,
    public fieldErrors: Record<string, string[]> | undefined,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** `0` indica falha de rede (sem resposta do servidor). */
  static network(cause: unknown) {
    const err = new ApiError(
      0,
      "NETWORK_ERROR",
      undefined,
      undefined,
      "Não foi possível falar com o servidor.",
    );
    err.cause = cause;
    return err;
  }
}

const asString = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : undefined);

function asFieldErrors(v: unknown): Record<string, string[]> | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const out: Record<string, string[]> = {};
  for (const [k, msgs] of Object.entries(v)) {
    if (Array.isArray(msgs)) out[k] = msgs.filter((m): m is string => typeof m === "string");
  }
  return Object.keys(out).length ? out : undefined;
}

/** Monta um ApiError a partir de uma resposta de erro, sem expor o corpo bruto. */
export async function toApiError(response: Response): Promise<ApiError> {
  let problem: Record<string, unknown> = {};
  try {
    const parsed: unknown = await response.clone().json();
    if (parsed && typeof parsed === "object") problem = parsed as Record<string, unknown>;
  } catch {
    // corpo vazio ou não-JSON: fica só com o status
  }
  const traceId = asString(problem.traceId) ?? response.headers.get("traceparent") ?? undefined;
  return new ApiError(
    response.status,
    asString(problem.code),
    traceId,
    asFieldErrors(problem.errors),
    asString(problem.detail) ?? asString(problem.title) ?? (response.statusText || `HTTP ${response.status}`),
  );
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/** Retentativas do TanStack Query: no máximo 2, só para rede, 429 e 5xx. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;
  if (!isApiError(error)) return false;
  return error.status === 0 || error.status === 429 || error.status >= 500;
}

/** Texto para o usuário, por status (guia, seção 7.4). */
export function describeError(error: unknown): { title: string; description?: string; retryable: boolean } {
  if (!isApiError(error)) return { title: "Algo deu errado.", retryable: true };
  switch (true) {
    case error.status === 0:
      return {
        title: "Sem conexão com o servidor.",
        description: "Confira a rede e tente de novo.",
        retryable: true,
      };
    case error.status === 400:
      return { title: "A consulta foi recusada.", description: error.message, retryable: false };
    case error.status === 401:
      return { title: "Sua sessão expirou.", description: "Entre de novo para continuar.", retryable: false };
    case error.status === 403:
      return { title: "Sem permissão para este recurso.", retryable: false };
    case error.status === 404:
      return { title: "Não encontrado.", description: error.message, retryable: false };
    case error.status === 409 || error.status === 410:
      return { title: error.message, retryable: false };
    case error.status === 429:
      return {
        title: "Muitas requisições.",
        description: "O limite de consultas foi atingido. Aguarde alguns segundos.",
        retryable: true,
      };
    default:
      return {
        title: "O servidor não conseguiu responder.",
        description: "Tente de novo em instantes.",
        retryable: true,
      };
  }
}
