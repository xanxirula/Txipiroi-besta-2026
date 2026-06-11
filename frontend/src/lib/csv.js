// CSV export utility — client-side, no backend needed.

const escapeCell = (v) => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

export const toCsv = (rows, headers) => {
  const head = headers.map((h) => escapeCell(h.label)).join(",");
  const body = rows
    .map((r) => headers.map((h) => escapeCell(h.value(r))).join(","))
    .join("\n");
  // BOM for Excel UTF-8 compatibility
  return "\uFEFF" + head + "\n" + body;
};

export const downloadCsv = (filename, content) => {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
