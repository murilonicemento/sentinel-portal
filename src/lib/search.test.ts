import { describe, expect, it } from "vitest";
import { foldText, matchesQuery, paginateLocal } from "./search";

describe("busca local", () => {
  it("ignora caixa e acento e exige todas as palavras", () => {
    expect(foldText("Petrópolis")).toBe("petropolis");
    expect(matchesQuery("defesa sao", ["Defesa Civil do Estado de São Paulo"])).toBe(true);
    expect(matchesQuery("defesa recife", ["Defesa Civil de Blumenau", "SC-BLUMENAU"])).toBe(false);
    expect(matchesQuery("  ", ["qualquer"])).toBe(true);
  });

  it("pagina e limita a página ao intervalo", () => {
    const items = Array.from({ length: 23 }, (_, i) => i);
    expect(paginateLocal(items, 3, 10)).toMatchObject({ items: [20, 21, 22], totalPages: 3, totalItems: 23 });
    expect(paginateLocal(items, 9, 10).page).toBe(3);
    expect(paginateLocal([], 1, 10)).toMatchObject({ items: [], totalItems: 0, totalPages: 1 });
  });
});
