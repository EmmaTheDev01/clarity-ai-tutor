import { describe, it, expect } from "vitest";
import { convertUsdAmount, formatLocalPrice } from "../use-local-currency";

describe("use-local-currency utilities", () => {
  it("rounds zero-decimal currencies cleanly (e.g. RWF, UGX, JPY)", () => {
    expect(convertUsdAmount(5, 1450.4, "RWF")).toBe(7252);
    expect(convertUsdAmount(0, 1450, "RWF")).toBe(0);
    expect(convertUsdAmount(5, 155.25, "JPY")).toBe(776);
  });

  it("keeps 2-decimal precision for lower-unit currencies (e.g. EUR, GBP)", () => {
    expect(convertUsdAmount(5, 0.92, "EUR")).toBe(4.6);
    expect(convertUsdAmount(5, 0.79, "GBP")).toBe(3.95);
    expect(convertUsdAmount(5, 1, "USD")).toBe(5);
  });

  it("formats local prices cleanly with Intl.NumberFormat", () => {
    const usd = formatLocalPrice(5, "USD", 1);
    expect(usd).toContain("5");

    const rwf = formatLocalPrice(5, "RWF", 1450);
    expect(rwf).toMatch(/7[,.]?250/);

    const eur = formatLocalPrice(5, "EUR", 0.92);
    expect(eur).toContain("4.60");
  });
});
