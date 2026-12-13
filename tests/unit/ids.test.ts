import { describe, expect, it } from "vitest";
import { newId } from "@/lib/ids";

describe("newId", () => {
  it("newId gera prefixo e 16 caracteres únicos", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const id = newId("usr");
      expect(id).toMatch(/^usr_[a-z2-7]{16}$/);
      ids.add(id);
    }
    expect(ids.size).toBe(1000);
  });
});
