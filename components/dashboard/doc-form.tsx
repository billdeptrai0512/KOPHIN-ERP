"use client";

// Phần chung của các phiếu kho (nhập / xuất / kiểm) — thành phẩm và nguyên phụ
// liệu. Mỗi form chỉ giữ cột, trường thông tin và server action của riêng nó.

import { useState } from "react";
import { ScanLine, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { num, vnd } from "@/lib/format";

export function DocDialog({
  open,
  onOpenChange,
  trigger,
  title,
  code,
  status,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactNode;
  title: string;
  code?: string;
  // Badge trạng thái do trang dựng sẵn (nhãn/màu nằm ở page.tsx) — mở phiếu ra
  // là biết ngay còn sửa được hay đã chốt.
  status?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-6xl overflow-hidden gap-0 p-0 sm:max-w-6xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-10">
            {title}
            {code && <span className="font-mono text-primary">{code}</span>}
            {status}
          </DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function PickSelect({
  name,
  options,
  defaultValue,
  placeholder,
}: {
  name: string;
  options: { id: string; name: string }[];
  defaultValue?: string;
  placeholder: string;
}) {
  return (
    <Select name={name} defaultValue={defaultValue}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// Dòng hàng của phiếu nhập/xuất.
export function useLines<T extends { quantity: string }>(initial: T[]) {
  const [lines, setLines] = useState<T[]>(initial);
  return {
    lines,
    setLines,
    updateLine: (i: number, patch: Partial<T>) => setLines((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r))),
    removeLine: (i: number) => setLines((rows) => rows.filter((_, j) => j !== i)),
    totalQty: lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0),
    // Số lượng trống, 0 hoặc âm: nút lưu khoá (server cũng chặn).
    badLines: lines.length === 0 || lines.some((l) => !(Number(l.quantity) > 0)),
  };
}

export type Col<T> = { head: React.ReactNode; right?: boolean; className?: string; cell: (row: T, i: number) => React.ReactNode };

export function LineTable<T>({
  cols,
  rows,
  rowKey,
  onRemove,
  removeIcon: Icon = Trash2,
  onRowClick,
  foot,
}: {
  cols: Col<T>[];
  rows: T[];
  rowKey: (row: T, i: number) => string;
  onRemove?: (row: T, i: number) => void;
  removeIcon?: typeof X;
  onRowClick?: (row: T) => void;
  foot?: React.ReactNode;
}) {
  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-muted/50">
        <tr className="border-b text-left">
          {cols.map((c, i) => (
            <th key={i} className={cn("whitespace-nowrap px-3 py-2 font-medium", c.right && "text-right")}>
              {c.head}
            </th>
          ))}
          {onRemove && <th className="w-10" />}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && (
          <tr>
            <td colSpan={cols.length + (onRemove ? 1 : 0)} className="px-4 py-16 text-center text-muted-foreground">
              Trống
            </td>
          </tr>
        )}
        {rows.map((row, i) => (
          <tr
            key={rowKey(row, i)}
            className={cn("border-b last:border-0", onRowClick && "cursor-pointer hover:bg-muted/40")}
            onClick={onRowClick && (() => onRowClick(row))}
          >
            {cols.map((c, j) => (
              <td key={j} className={cn("px-3 py-2", c.right && "text-right", c.className)}>
                {c.cell(row, i)}
              </td>
            ))}
            {onRemove && (
              <td className="px-2 py-2">
                <button type="button" onClick={() => onRemove(row, i)} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive">
                  <Icon className="size-4" />
                </button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
      {foot && <tfoot>{foot}</tfoot>}
    </table>
  );
}

// Thanh chọn hàng đưa vào phiếu. `tabs`: nhãn đang dùng và nhãn chưa làm.
export function PickerBar<T extends { key: string }>({
  tabs: [active, off],
  items,
  label,
  onPick,
  placeholder,
}: {
  tabs: [string, string];
  items: T[];
  label: (item: T) => React.ReactNode;
  onPick: (item: T) => void;
  placeholder: string;
}) {
  return (
    <div className="flex items-center gap-2 border-b p-3">
      <div className="flex shrink-0 gap-1 rounded-lg bg-muted p-1 text-sm whitespace-nowrap">
        <span className="rounded-md bg-card px-3 py-1.5 font-medium shadow-sm">{active}</span>
        <span className="px-3 py-1.5 text-muted-foreground/50">{off}</span>
      </div>
      <Select onValueChange={(key) => { const p = items.find((x) => x.key === key); if (p) onPick(p); }}>
        <SelectTrigger className="w-full">
          <Search className="size-4 text-muted-foreground/50" />
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((p) => (
            <SelectItem key={p.key} value={p.key}>
              {label(p)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <button type="button" disabled className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-3 text-sm text-muted-foreground/50">
        <ScanLine className="size-4" /> (F9)
      </button>
    </div>
  );
}

// Dòng "Tổng" ở chân bảng phiếu nhập: 5 cột đầu gộp lại, rồi số lượng và thành tiền.
export function TotalRow({ qty, amount }: { qty: number; amount: number }) {
  return (
    <tr className="border-t bg-muted/30 font-medium">
      <td className="px-3 py-2" colSpan={5}>
        Tổng
      </td>
      <td className="px-3 py-2">{num(qty)}</td>
      <td className="px-3 py-2">{vnd(amount)}</td>
      <td />
    </tr>
  );
}

export function LineSummary({ count, qtyLabel = "Tổng số lượng", qty, total }: { count: number; qtyLabel?: string; qty: number; total: string }) {
  return (
    <div className="flex items-center justify-between border-t bg-muted/30 px-4 py-2 text-sm">
      <div className="flex gap-4 text-muted-foreground">
        <span>SL sản phẩm: {count}</span>
        <span>
          {qtyLabel}: {num(qty)}
        </span>
      </div>
      <span className="font-medium">{total}</span>
    </div>
  );
}

export function DocFooter({ barcode, locked, hint, children }: { barcode?: boolean; locked?: boolean; hint?: string | false; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t p-3">
      {barcode && (
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" disabled className="size-4" />
          In barcode/In QR Code
        </label>
      )}
      {locked && <span className="text-xs text-muted-foreground">Phiếu đã chốt — mở để xem, không sửa được nữa.</span>}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      <div className="ml-auto flex gap-2">{children}</div>
    </div>
  );
}

export type CountLine = { key: string; counted_qty: string; note: string };

const COUNT_TABS = [
  { key: "da-kiem", label: "Đã kiểm" },
  { key: "da-khop", label: "Đã khớp" },
  { key: "kiem-lech", label: "Kiểm lệch" },
  { key: "chua-kiem", label: "Chưa kiểm" },
] as const;

// Màn đếm của phiếu kiểm: phiếu bắt đầu rỗng, hàng chỉ vào phiếu khi được tick
// ở tab "Chưa kiểm"; dòng đã vào mặc định đếm 0 (chênh lệch = -tồn kho) như
// Pancake. Ô tìm và tab nằm ở đây nên tự về mặc định khi đóng dialog.
export function CountSheet<T extends { key: string; label: string; code: string; unit: string; stock: number }>({
  lines,
  setLines,
  items,
  inScope = () => true,
  placeholder,
  poolCols,
  leadCols,
  tailCols = [],
}: {
  lines: CountLine[];
  setLines: React.Dispatch<React.SetStateAction<CountLine[]>>;
  items: T[];
  inScope?: (item: T) => boolean;
  placeholder: string;
  poolCols: Col<T>[];
  leadCols: Col<{ item: T }>[];
  tailCols?: Col<{ item: T }>[];
}) {
  const [tab, setTab] = useState<(typeof COUNT_TABS)[number]["key"]>(lines.length ? "da-kiem" : "chua-kiem");
  const [query, setQuery] = useState("");

  const itemByKey = new Map(items.map((p) => [p.key, p]));
  const addedKeys = new Set(lines.map((l) => l.key));
  const updateLine = (key: string, patch: Partial<CountLine>) => setLines((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addItems = (keys: string[]) =>
    setLines((rows) => [...rows, ...keys.filter((k) => !addedKeys.has(k)).map((k) => ({ key: k, counted_qty: "0", note: "" }))]);

  const classified = lines.map((l) => {
    const item = itemByKey.get(l.key)!;
    const diff = Number(l.counted_qty || 0) - item.stock;
    return { ...l, item, diff, matched: Math.abs(diff) < 0.0001 };
  });
  const pool = items.filter((p) => !addedKeys.has(p.key) && inScope(p));
  const counts = {
    "da-kiem": classified.length,
    "da-khop": classified.filter((l) => l.matched).length,
    "kiem-lech": classified.filter((l) => !l.matched).length,
    "chua-kiem": pool.length,
  };

  const match = (p: T) => `${p.label} ${p.code}`.toLowerCase().includes(query.trim().toLowerCase());
  const visible = classified.filter((l) => match(l.item) && (tab === "da-khop" ? l.matched : tab === "kiem-lech" ? !l.matched : true));
  const visiblePool = pool.filter(match);
  const totalDiff = classified.reduce((s, l) => s + l.diff, 0);
  const totalAdjusted = classified.reduce((s, l) => s + Number(l.counted_qty || 0), 0);

  const countCols: Col<(typeof classified)[number]>[] = [
    ...leadCols,
    { head: "Tồn kho", right: true, className: "whitespace-nowrap text-muted-foreground", cell: (l) => `${num(l.item.stock)} ${l.item.unit}` },
    { head: "Ghi chú", cell: (l) => <Input className="h-8 w-32" value={l.note} onChange={(e) => updateLine(l.key, { note: e.target.value })} /> },
    {
      head: "Chênh lệch",
      right: true,
      className: "whitespace-nowrap font-medium",
      cell: (l) => <span className={cn(l.diff > 0 && "text-secondary", l.diff < 0 && "text-destructive")}>{l.diff > 0 ? `+${num(l.diff)}` : num(l.diff)}</span>,
    },
    {
      head: "Sau điều chỉnh",
      cell: (l) => <Input type="number" min={0} className="h-8 w-24" value={l.counted_qty} onChange={(e) => updateLine(l.key, { counted_qty: e.target.value })} />,
    },
    ...tailCols,
  ];

  return (
    <>
      <div className="border-b p-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/50" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} className="pl-8" />
        </div>
      </div>

      <div className="flex items-center gap-4 border-b px-3">
        {COUNT_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "border-b-2 px-1 py-2 text-sm font-medium transition-colors",
              tab === t.key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label} <span className="text-xs">{counts[t.key]}</span>
          </button>
        ))}
        {tab === "chua-kiem" && visiblePool.length > 0 && (
          <Button type="button" size="sm" className="ml-auto my-1" onClick={() => addItems(visiblePool.map((p) => p.key))}>
            Thêm tất cả
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-auto">
        {tab === "chua-kiem" ? (
          <LineTable
            cols={[{ head: "", cell: () => <input type="checkbox" checked={false} readOnly className="size-4 align-middle" /> }, ...poolCols]}
            rows={visiblePool}
            rowKey={(p) => p.key}
            onRowClick={(p) => addItems([p.key])}
          />
        ) : (
          <LineTable
            cols={countCols}
            rows={visible}
            rowKey={(l) => l.key}
            removeIcon={X}
            onRemove={(l) => setLines((rows) => rows.filter((r) => r.key !== l.key))}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t bg-muted/30 px-4 py-2 text-sm text-muted-foreground">
        <span>SL sản phẩm: {lines.length}</span>
        <span>Tổng SL chênh lệch: {num(totalDiff)}</span>
        <span>Tổng SL sau điều chỉnh: {num(totalAdjusted)}</span>
      </div>
    </>
  );
}
