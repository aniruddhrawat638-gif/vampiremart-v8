export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
export type StockRow = { line: number; code: string; deliveryMode: string };
export function parseStockCsv(text: string) {
  const rows = parseCsv(text.replace(/^\uFEFF/, "")); const errors: { line: number; message: string }[] = []; const out: StockRow[] = [];
  if (!rows.length) return { rows: out, errors: [{ line: 1, message: "Empty file" }] };
  const h = rows[0].map((x) => x.trim().toLowerCase()); const ci = h.indexOf("code"), di = h.indexOf("deliverymode");
  if (ci < 0) return { rows: out, errors: [{ line: 1, message: 'Header must include "code" (and optionally "deliveryMode")' }] };
  if (rows.length > 5001) errors.push({ line: 1, message: "Max 5000 rows per import" });
  for (let i = 1; i < Math.min(rows.length, 5001); i++) {
    const r = rows[i]; if (r.every((c) => !c.trim())) continue;
    const code = (r[ci] ?? "").trim(); const dm = di >= 0 ? (r[di] ?? "").trim() || "website" : "website";
    if (!code) errors.push({ line: i + 1, message: "Empty code" });
    else if (code.length > 500) errors.push({ line: i + 1, message: "Code too long" });
    else if (!["website", "discord", "manual"].includes(dm)) errors.push({ line: i + 1, message: "Invalid deliveryMode" });
    else out.push({ line: i + 1, code, deliveryMode: dm });
  }
  return { rows: out, errors };
}
