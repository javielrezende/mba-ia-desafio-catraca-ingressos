import { describe, expect, it } from "vitest";
import { availableSeats, seatsLabel } from "@/lib/seats";

describe("seats", () => {
  it("availableSeats é zero fora de published", () => {
    expect(availableSeats({ status: "draft", capacity: 5, reserved: 0 })).toBe(0);
    expect(availableSeats({ status: "cancelled", capacity: 5, reserved: 1 })).toBe(0);
    expect(availableSeats({ status: "published", capacity: 5, reserved: 2 })).toBe(3);
    expect(availableSeats({ status: "published", capacity: 1, reserved: 1 })).toBe(0);
  });

  it("seatsLabel singular e plural", () => {
    expect(seatsLabel(1)).toBe("1 vaga disponível");
    expect(seatsLabel(0)).toBe("0 vagas disponíveis");
    expect(seatsLabel(2)).toBe("2 vagas disponíveis");
  });
});
