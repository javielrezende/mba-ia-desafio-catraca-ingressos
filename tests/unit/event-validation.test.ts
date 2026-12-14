import { describe, expect, it } from "vitest";
import { EVENT_MESSAGES, parseEventInput } from "@/lib/validation";

const now = new Date("2026-12-14T12:00:00.000Z");
const valid = {
  name: "Show de Teste",
  startsAt: "2027-01-15T20:00",
  venue: "Bar Teste",
  capacity: "2",
  price: "100,00",
};

function errorsOf(patch: Partial<typeof valid>) {
  const result = parseEventInput({ ...valid, ...patch }, now);
  if (result.ok) throw new Error("esperava erro");
  return result.errors;
}

describe("eventInputSchema", () => {
  it("aceita uma entrada válida", () => {
    const result = parseEventInput({ ...valid, name: "  Show de Teste  " }, now);
    expect(result).toEqual({
      ok: true,
      data: {
        name: "Show de Teste",
        startsAt: new Date("2027-01-15T23:00:00.000Z"),
        venue: "Bar Teste",
        capacity: 2,
        priceCents: 10000,
      },
    });
  });

  it("eventInputSchema recusa lotação 0, 1,5 e vazia", () => {
    for (const capacity of ["0", "1,5", "1.5", "-1", "abc", ""]) {
      expect(errorsOf({ capacity }).capacity, capacity).toBe(EVENT_MESSAGES.capacityInvalid);
    }
    expect(errorsOf({ capacity: "100001" }).capacity).toBe(EVENT_MESSAGES.capacityTooHigh);
  });

  it("eventInputSchema recusa preço 0,00", () => {
    expect(errorsOf({ price: "0,00" }).price).toBe(EVENT_MESSAGES.priceZero);
    expect(errorsOf({ price: "" }).price).toBe(EVENT_MESSAGES.priceRequired);
    expect(errorsOf({ price: "abc" }).price).toBe(EVENT_MESSAGES.priceInvalid);
    expect(errorsOf({ price: "1.000.000,01" }).price).toBe(EVENT_MESSAGES.priceTooHigh);
  });

  it("eventInputSchema recusa data de ontem", () => {
    expect(errorsOf({ startsAt: "2026-12-13T20:00" }).startsAt).toBe(EVENT_MESSAGES.startsAtPast);
    expect(errorsOf({ startsAt: "" }).startsAt).toBe(EVENT_MESSAGES.startsAtRequired);
  });

  it("todos os campos vazios trazem uma mensagem por campo", () => {
    const errors = errorsOf({ name: "", startsAt: "", venue: "", capacity: "", price: "" });
    expect(errors).toEqual({
      name: EVENT_MESSAGES.nameRequired,
      startsAt: EVENT_MESSAGES.startsAtRequired,
      venue: EVENT_MESSAGES.venueRequired,
      capacity: EVENT_MESSAGES.capacityInvalid,
      price: EVENT_MESSAGES.priceRequired,
    });
  });

  it("limites de tamanho de nome e local", () => {
    expect(errorsOf({ name: "x".repeat(121) }).name).toBe(EVENT_MESSAGES.nameTooLong);
    expect(errorsOf({ venue: "x".repeat(201) }).venue).toBe(EVENT_MESSAGES.venueTooLong);
  });
});
