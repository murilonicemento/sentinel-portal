import { describe, expect, it } from "vitest";
import { formatDateTime, formatScore, isoToLocalInput, localInputToIso, shortId } from "./format";
import {
  alertNotificationEventId,
  alertNotificationEventIds,
  escalationNumber,
  isUuid,
} from "./notifications";
import { circlePolygon, riskCell } from "./geo";
import { mapWithConcurrency } from "./concurrency";

describe("formatDateTime", () => {
  it("exibe o instante UTC em America/Sao_Paulo, com o fuso indicado", () => {
    expect(formatDateTime("2026-12-26T14:03:00Z")).toBe("26/12/2026 11:03 GMT-3");
  });
  it("usa o fuso do tenant quando informado", () => {
    expect(formatDateTime("2026-12-26T14:03:00Z", "Europe/Lisbon")).toMatch(/^26\/12\/2026 14:03 /);
  });
  it("cai no fuso padrão com um fuso inválido e trata vazios", () => {
    expect(formatDateTime("2026-12-26T14:03:00Z", "Invalid/Zone")).toBe("26/12/2026 11:03 GMT-3");
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime("not-a-date")).toBe("—");
  });
  it("converte o valor de datetime-local para UTC e de volta", () => {
    const iso = localInputToIso("2026-12-26T11:03")!;
    expect(isoToLocalInput(iso)).toBe("2026-12-26T11:03");
    expect(localInputToIso("")).toBeUndefined();
  });
});

describe("números e ids", () => {
  it("pontuação de risco com duas casas, em pt-BR", () => {
    expect(formatScore(0.857)).toBe("0,86");
    expect(formatScore(undefined)).toBe("—");
  });
  it("id curto com os 8 primeiros caracteres", () => {
    expect(shortId("3fa85f64-5717-4562-b3fc-2c963f66afa6")).toBe("3fa85f64");
  });
});

describe("eventId de notificação de alerta", () => {
  const id = "3fa85f64-5717-4562-b3fc-2c963f66afa6";
  it("monta alert:<id sem hífens>:<nível>", () => {
    expect(alertNotificationEventId(id, 2)).toBe("alert:3fa85f6457174562b3fc2c963f66afa6:2");
  });
  it("normaliza maiúsculas e espaços", () => {
    expect(alertNotificationEventId(` ${id.toUpperCase()} `, 1)).toBe(
      "alert:3fa85f6457174562b3fc2c963f66afa6:1",
    );
  });
  it("recusa níveis fora de 1 a 3", () => {
    expect(() => alertNotificationEventId(id, 0)).toThrow(RangeError);
    expect(() => alertNotificationEventId(id, 4)).toThrow(RangeError);
  });
  it("monta os três níveis e lê o nível de escalonamento", () => {
    expect(alertNotificationEventIds(id)).toHaveLength(3);
    expect(escalationNumber("Level3")).toBe(3);
    expect(escalationNumber(null)).toBe(0);
    expect(escalationNumber("Level9")).toBe(0);
  });
  it("reconhece uuid com e sem hífens", () => {
    expect(isUuid(id)).toBe(true);
    expect(isUuid("3fa85f6457174562b3fc2c963f66afa6")).toBe(true);
    expect(isUuid("alert:3fa85f6457174562b3fc2c963f66afa6:1")).toBe(false);
  });
});

describe("célula de risco", () => {
  it("trunca em vez de arredondar", () => {
    expect(riskCell(-22.9, -43.7)).toEqual({ latitude: -22, longitude: -43 });
    expect(riskCell(22.9, 43.7)).toEqual({ latitude: 22, longitude: 43 });
  });
  it("não produz -0", () => {
    expect(Object.is(riskCell(-0.4, -0.2).latitude, 0)).toBe(true);
  });
  it("círculo fecha o anel", () => {
    const ring = circlePolygon({ latitude: -22.5, longitude: -43.2 }, 5000, 16);
    expect(ring).toHaveLength(17);
    expect(ring[0]![0]).toBeCloseTo(ring[16]![0]);
  });
});

describe("mapWithConcurrency", () => {
  it("nunca passa do limite e preserva a ordem e as falhas", async () => {
    let running = 0;
    let peak = 0;
    const results = await mapWithConcurrency([1, 2, 3, 4, 5, 6, 7], 4, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      if (n === 3) throw new Error("x");
      return n * 2;
    });
    expect(peak).toBe(4);
    expect(results.map((r) => r.status)).toEqual([
      "fulfilled",
      "fulfilled",
      "rejected",
      "fulfilled",
      "fulfilled",
      "fulfilled",
      "fulfilled",
    ]);
    expect(results[6]).toEqual({ status: "fulfilled", value: 14 });
  });
});
