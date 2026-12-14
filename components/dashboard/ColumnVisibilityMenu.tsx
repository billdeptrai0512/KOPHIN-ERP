"use client";

import { useLayoutEffect, useState } from "react";
import { Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Ẩn/hiện cột qua CSS (`data-col` do <DataTable columnKeys=.../> gắn sẵn) thay
// vì bắt DataTable tự quản lý — DataTable là Server Component, không giữ
// được state. Cột ẩn lưu theo `tableId` trong localStorage nên nhớ lựa chọn
// giữa các lần ghé trang.
export function ColumnVisibilityMenu({
  tableId,
  columns,
}: {
  tableId: string;
  columns: { key: string; label: string }[];
}) {
  const storageKey = `dt-hidden-cols:${tableId}`;
  const [hidden, setHidden] = useState<string[]>([]);

  // localStorage không có trên server → đọc sau mount (effect đồng bộ hệ thống
  // ngoài). Layout effect để áp trước khi vẽ, không chớp cột; lần tải SSR đầu
  // vẫn chớp vì server không biết cột nào ẩn.
  /* eslint-disable react-hooks/set-state-in-effect */
  useLayoutEffect(() => {
    try {
      setHidden(JSON.parse(localStorage.getItem(storageKey) ?? "[]"));
    } catch {
      setHidden([]);
    }
  }, [storageKey]);
  /* eslint-enable react-hooks/set-state-in-effect */

  function toggle(key: string, show: boolean) {
    const next = show ? hidden.filter((k) => k !== key) : [...hidden, key];
    setHidden(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  }

  return (
    <>
      <style>
        {hidden.map((k) => `#dt-${tableId} [data-col="${k}"] { display: none; }`).join("\n")}
      </style>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Cột hiển thị">
            <Columns3 className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {columns.map((c) => (
            <DropdownMenuCheckboxItem
              key={c.key}
              checked={!hidden.includes(c.key)}
              onCheckedChange={(show) => toggle(c.key, show)}
              onSelect={(e) => e.preventDefault()}
            >
              {c.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
