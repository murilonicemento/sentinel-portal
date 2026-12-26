import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { redirectToLogin, userManager } from "@/auth/oidc";
import { server } from "@/test/server";
import { authFetch, fetchAllPages, toGatewayUrl, toPaged, unwrap } from "./client";
import { ApiError, describeError, shouldRetry, toApiError } from "./errors";
import { toMetricCounts } from "./reporting";

describe("unwrap", () => {
  it("tira o envelope", () => {
    expect(unwrap({ data: { a: 1 } })).toEqual({ a: 1 });
  });
  it("falha sem data", () => {
    expect(() => unwrap({})).toThrow(ApiError);
    expect(() => unwrap(undefined)).toThrow(ApiError);
  });
});

describe("toGatewayUrl", () => {
  it("troca /api/v1 pelo VITE_API_BASE", () => {
    expect(toGatewayUrl("/api/v1/tenants-billing/tenants?page=2").pathname).toBe(
      "/gateway/v1/tenants-billing/tenants",
    );
    expect(toGatewayUrl("/api/v1/tenants-billing/tenants?page=2").search).toBe("?page=2");
  });
});

describe("toApiError", () => {
  it("lê code, traceId, detail e errors do Problem Details", async () => {
    const res = new Response(
      JSON.stringify({
        title: "Bad Request",
        status: 400,
        detail: "Inválido",
        code: "VALIDATION_ERROR",
        traceId: "t-1",
        errors: { pageSize: ["The pageSize must be between 1 and 50."] },
      }),
      { status: 400, headers: { "Content-Type": "application/problem+json" } },
    );
    const err = await toApiError(res);
    expect(err).toMatchObject({ status: 400, code: "VALIDATION_ERROR", traceId: "t-1", message: "Inválido" });
    expect(err.fieldErrors).toEqual({ pageSize: ["The pageSize must be between 1 and 50."] });
  });
  it("aguenta corpo vazio sem expor o corpo bruto", async () => {
    const err = await toApiError(
      new Response("<html>oops</html>", { status: 502, statusText: "Bad Gateway" }),
    );
    expect(err.status).toBe(502);
    expect(err.message).toBe("Bad Gateway");
  });
});

describe("shouldRetry", () => {
  const e = (s: number) => new ApiError(s, undefined, undefined, undefined, "x");
  it("repete rede, 429 e 5xx, no máximo 2 vezes", () => {
    expect(shouldRetry(0, e(0))).toBe(true);
    expect(shouldRetry(0, e(429))).toBe(true);
    expect(shouldRetry(1, e(503))).toBe(true);
    expect(shouldRetry(2, e(503))).toBe(false);
  });
  it("nunca repete 400, 401, 403 e 404", () => {
    for (const s of [400, 401, 403, 404]) expect(shouldRetry(0, e(s))).toBe(false);
    expect(shouldRetry(0, new Error("x"))).toBe(false);
  });
  it("descreve 403 sem sugerir nova tentativa", () => {
    expect(describeError(e(403))).toMatchObject({
      title: "Sem permissão para este recurso.",
      retryable: false,
    });
  });
});

describe("authFetch", () => {
  it("envia o Bearer token do usuário", async () => {
    let auth: string | null = null;
    server.use(
      http.get(
        "*/gateway/v1/x",
        ({ request }) => ((auth = request.headers.get("Authorization")), HttpResponse.json({})),
      ),
    );
    await authFetch("/api/v1/x");
    expect(auth).toMatch(/^Bearer ey/);
  });

  it("no 401 renova uma vez e repete a requisição", async () => {
    const seen: (string | null)[] = [];
    vi.mocked(userManager.signinSilent).mockResolvedValueOnce({ access_token: "novo" } as never);
    server.use(
      http.post("*/gateway/v1/x", async ({ request }) => {
        seen.push(request.headers.get("Authorization"));
        expect(await request.json()).toEqual({ a: 1 });
        return seen.length === 1 ? new HttpResponse(null, { status: 401 }) : HttpResponse.json({ ok: true });
      }),
    );
    const res = await authFetch("/api/v1/x", {
      method: "POST",
      body: JSON.stringify({ a: 1 }),
      headers: { "Content-Type": "application/json" },
    });
    expect(await res.json()).toEqual({ ok: true });
    expect(seen[1]).toBe("Bearer novo");
    expect(userManager.signinSilent).toHaveBeenCalledTimes(1);
  });

  it("se a renovação falha, volta ao login e lança 401", async () => {
    vi.mocked(redirectToLogin).mockClear();
    server.use(http.get("*/gateway/v1/x", () => new HttpResponse(null, { status: 401 })));
    await expect(authFetch("/api/v1/x")).rejects.toMatchObject({ status: 401 });
    expect(redirectToLogin).toHaveBeenCalledTimes(1);
  });

  it("no 429 respeita o Retry-After e repete uma vez", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    let calls = 0;
    server.use(
      http.get("*/gateway/v1/x", () =>
        ++calls === 1
          ? new HttpResponse(null, { status: 429, headers: { "Retry-After": "2" } })
          : HttpResponse.json({ ok: 1 }),
      ),
    );
    const p = authFetch("/api/v1/x");
    await vi.advanceTimersByTimeAsync(1900);
    expect(calls).toBe(1);
    await vi.advanceTimersByTimeAsync(200);
    await expect(p).resolves.toBeInstanceOf(Response);
    expect(calls).toBe(2);
    vi.useRealTimers();
  });

  it("um segundo 429 vira erro", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    server.use(
      http.get(
        "*/gateway/v1/x",
        () => new HttpResponse(null, { status: 429, headers: { "Retry-After": "0" } }),
      ),
    );
    const p = authFetch("/api/v1/x");
    const assertion = expect(p).rejects.toMatchObject({ status: 429 });
    await vi.runAllTimersAsync();
    await assertion;
    vi.useRealTimers();
  });

  it("falha de rede vira ApiError com status 0", async () => {
    server.use(http.get("*/gateway/v1/x", () => HttpResponse.error()));
    await expect(authFetch("/api/v1/x")).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });
});

describe("paginação", () => {
  it("toPaged preenche os campos opcionais", () => {
    expect(toPaged(null)).toEqual({ items: [], page: 1, pageSize: 10, totalItems: 0, totalPages: 0 });
  });
  it("fetchAllPages respeita o teto de páginas", async () => {
    const fetchPage = vi.fn(async (page: number) => ({
      items: [page],
      page,
      pageSize: 1,
      totalItems: 30,
      totalPages: 30,
    }));
    const r = await fetchAllPages(fetchPage, 3);
    expect(r).toEqual({ items: [1, 2, 3], truncated: true, totalItems: 30 });
  });
});

describe("toMetricCounts", () => {
  it("descarta itens fora do formato { key, count }", () => {
    expect(toMetricCounts([{ key: "Sms", count: 2 }, { key: 1 }, null, "x"])).toEqual([
      { key: "Sms", count: 2 },
    ]);
  });
});
