import { describe, it, expect } from "vitest";
import { parseStockCsv } from "../src/lib/csv";
describe("stock csv", () => {
  it("parses valid rows", () => { const r = parseStockCsv("code,deliveryMode\nAAA,website\nBBB,manual"); expect(r.rows).toHaveLength(2); expect(r.errors).toHaveLength(0); });
  it("reports bad rows", () => { const r = parseStockCsv("code,deliveryMode\n,website\nX,carrier"); expect(r.rows).toHaveLength(0); expect(r.errors.map((e) => e.line)).toEqual([2, 3]); });
  it("requires header", () => expect(parseStockCsv("foo\n1").errors).toHaveLength(1));
  it("handles quotes", () => expect(parseStockCsv(`code\n"a,b"`).rows[0].code).toBe("a,b"));
});
