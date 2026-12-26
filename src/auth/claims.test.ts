import { describe, expect, it } from "vitest";
import { fakeJwt } from "@/test/auth";
import { decodeAccessToken, hasPlatformRead, writeRoles } from "./claims";
import { safeReturnTo } from "./oidc";

describe("decodeAccessToken", () => {
  it("lê role, sub e tenant_id do payload", () => {
    const c = decodeAccessToken(fakeJwt({ role: ["Platform.Read"], tenant_id: ["t1"] }));
    expect(c?.roles).toEqual(["Platform.Read"]);
    expect(c?.sub).toBe("1a2b");
    expect(c?.tenantIds).toEqual(["t1"]);
    expect(hasPlatformRead(c)).toBe(true);
  });
  it("aceita role como string única", () => {
    expect(decodeAccessToken(fakeJwt({ role: "Platform.Read" }))?.roles).toEqual(["Platform.Read"]);
  });
  it("lê payload com caracteres não ASCII", () => {
    expect(decodeAccessToken(fakeJwt({ role: [], name: "João" }))?.roles).toEqual([]);
  });
  it("devolve null para token ilegível", () => {
    expect(decodeAccessToken("abc")).toBeNull();
    expect(decodeAccessToken("a.!!!.c")).toBeNull();
    expect(hasPlatformRead(null)).toBe(false);
  });
  it("lista os papéis de escrita além do Platform.Read", () => {
    const c = decodeAccessToken(
      fakeJwt({ role: ["Platform.Read", "Tenants.Write", "Catalog.Admin", "Audit.Export"] }),
    );
    expect(writeRoles(c)).toEqual(["Tenants.Write", "Catalog.Admin"]);
  });
});

describe("safeReturnTo", () => {
  it("aceita só caminhos da própria origem", async () => {
    const { safeReturnTo: real } = await vi.importActual<typeof import("./oidc")>("./oidc");
    expect(real({ returnTo: "/alerts?status=Open" })).toBe("/alerts?status=Open");
    expect(real({ returnTo: "https://evil.example" })).toBe("/");
    expect(real({ returnTo: "//evil.example" })).toBe("/");
    expect(real({ returnTo: "/auth/callback?code=1" })).toBe("/");
    expect(real(undefined)).toBe("/");
    void safeReturnTo;
  });
});
