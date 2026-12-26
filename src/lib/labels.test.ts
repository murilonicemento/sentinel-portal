import { describe, expect, it } from "vitest";
import { domainLabel, eventTypeLabel, percentChange } from "./labels";

describe("rótulos", () => {
  it("traduz tipos e domínios em qualquer caixa e mantém o desconhecido", () => {
    expect(eventTypeLabel("Wildfire")).toBe("Incêndio florestal");
    expect(eventTypeLabel("WILDFIRE")).toBe("Incêndio florestal");
    expect(eventTypeLabel("Tsunami")).toBe("Tsunami");
    expect(eventTypeLabel(null)).toBe("—");
    expect(domainLabel("Climatic")).toBe("Climático");
  });

  it("variação percentual sem base vira null", () => {
    expect(percentChange(120, 100)).toBe(20);
    expect(percentChange(5, 0)).toBeNull();
  });
});
