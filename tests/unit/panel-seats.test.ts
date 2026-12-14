import { describe, expect, it } from "vitest";
import { panelAvailableSeats } from "@/server/panel/panel";

describe("panelAvailableSeats", () => {
  it("publicado desconta pendentes e confirmados", () => {
    expect(panelAvailableSeats({ status: "published", capacity: 3, confirmed: 1, pending: 1 })).toBe(1);
  });

  it("cancelado é sempre zero", () => {
    expect(panelAvailableSeats({ status: "cancelled", capacity: 5, confirmed: 0, pending: 0 })).toBe(0);
  });

  it("rascunho mostra a lotação", () => {
    expect(panelAvailableSeats({ status: "draft", capacity: 4, confirmed: 0, pending: 0 })).toBe(4);
  });

  it("nunca negativo", () => {
    expect(panelAvailableSeats({ status: "published", capacity: 2, confirmed: 2, pending: 1 })).toBe(0);
  });
});
