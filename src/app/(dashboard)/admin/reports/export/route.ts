import type { NextRequest } from "next/server";
import { buildReport } from "@/lib/reports";

// Values starting with = + - @ are prefixed so spreadsheets do not run them as formulas.
const cell = (value: string | number) => {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const report = await buildReport(Object.fromEntries(request.nextUrl.searchParams));
  const csv = [report.headers, ...report.rows].map((row) => row.map(cell).join(",")).join("\r\n");
  const name = `attendance-${report.view === "daily" ? report.date : report.month}.csv`;
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
