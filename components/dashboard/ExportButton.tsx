"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

// Xuất CSV chứ không phải .xlsx: Excel mở CSV được thẳng, còn dựng xlsx thật
// thì phải kéo thêm thư viện chỉ để export vài bảng. ﻿ ở đầu file là BOM
// UTF-8 — thiếu nó Excel bản Windows đọc tiếng Việt ra ký tự lỗi.
function toCsv(headers: string[], rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const s = String(v ?? "");
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [headers, ...rows].map((r) => r.map(cell).join(",")).join("\n");
}

export function ExportButton({
  filename,
  headers,
  rows,
  className,
}: {
  className?: string;
  filename: string;
  headers: string[];
  rows: (string | number)[][];
}) {
  function download() {
    const blob = new Blob([toCsv(headers, rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Button type="button" variant="outline" className={className} onClick={download} disabled={rows.length === 0}>
      <Download className="size-3.5" /> Xuất
    </Button>
  );
}
