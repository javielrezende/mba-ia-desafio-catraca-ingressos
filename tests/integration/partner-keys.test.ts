import { beforeAll, describe, expect, it } from "vitest";
import { seed } from "@/db/seed";
import { isValidPartnerKey } from "@/server/partner-keys";
import { truncateAll } from "./helpers";

describe("partner keys", () => {
  beforeAll(async () => {
    await truncateAll();
    await seed();
  });

  it("isValidPartnerKey aceita a chave da seed e recusa outra", async () => {
    expect(await isValidPartnerKey("catraca-partner-key-dev")).toBe(true);
    expect(await isValidPartnerKey("chave-errada")).toBe(false);
    expect(await isValidPartnerKey("")).toBe(false);
    expect(await isValidPartnerKey(null)).toBe(false);
    expect(await isValidPartnerKey(undefined)).toBe(false);
  });
});
