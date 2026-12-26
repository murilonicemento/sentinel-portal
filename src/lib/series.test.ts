import { describe, expect, it } from "vitest";
import { fillDailySeries, orderBy } from "./series";
import { initialTheme } from "./theme";

describe("fillDailySeries", () => {
  it("completa com zero os dias sem dado, em UTC", () => {
    const out = fillDailySeries(
      [
        { key: "2026-12-20", count: 3 },
        { key: "2026-12-23", count: 1 },
      ],
      new Date("2026-12-20T15:00:00Z"),
      new Date("2026-12-23T02:00:00Z"),
    );
    expect(out).toEqual([
      { key: "2026-12-20", count: 3 },
      { key: "2026-12-21", count: 0 },
      { key: "2026-12-22", count: 0 },
      { key: "2026-12-23", count: 1 },
    ]);
  });
});

describe("orderBy", () => {
  it("segue a escala e manda chaves desconhecidas para o fim", () => {
    const out = orderBy(
      [{ key: "High" }, { key: "x" }, { key: "Low" }, { key: "Extreme" }],
      ["Low", "Moderate", "High", "Extreme"],
    );
    expect(out.map((d) => d.key)).toEqual(["Low", "High", "Extreme", "x"]);
  });
});

describe("initialTheme", () => {
  it("a escolha salva vence; sem ela, vale o tema do sistema", () => {
    expect(initialTheme("light", true)).toBe("light");
    expect(initialTheme("dark", false)).toBe("dark");
    expect(initialTheme(null, true)).toBe("dark");
    expect(initialTheme("system", false)).toBe("light");
  });
});
