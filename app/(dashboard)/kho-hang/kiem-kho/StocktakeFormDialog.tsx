"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Field, StaticField } from "@/components/dashboard/Field";
import { num, vndatetime } from "@/lib/format";
import { saveStocktakeInProgress, finalizeStocktake } from "./actions";

type PickItem = { key: string; product_id: string; label: string; code: string; unit: string; stock: number };
type Line = { key: string; product_id: string; name: string; code: string; unit: string; system_qty: number; counted_qty: string; note: string };

const TABS = [
  { key: "da-kiem", label: "Đã kiểm" },
  { key: "da-khop", label: "Đã khớp" },
  { key: "kiem-lech", label: "Kiểm lệch" },
  { key: "chua-kiem", label: "Chưa kiểm" },
] as const;

export function StocktakeFormDialog({ pickItems }: { pickItems: PickItem[] }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("chua-kiem");

  function updateLine(key: string, patch: Partial<Line>) {
    setLines((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  const classified = lines.map((l) => {
    const counted = l.counted_qty !== "";
    const diff = counted ? Number(l.counted_qty) - l.system_qty : 0;
    return { ...l, counted, diff, matched: counted && Math.abs(diff) < 0.0001 };
  });

  const counts = {
    "da-kiem": classified.filter((l) => l.counted).length,
    "da-khop": classified.filter((l) => l.counted && l.matched).length,
    "kiem-lech": classified.filter((l) => l.counted && !l.matched).length,
    "chua-kiem": classified.filter((l) => !l.counted).length,
  };

  const visible = classified.filter((l) => {
    if (tab === "da-kiem") return l.counted;
    if (tab === "da-khop") return l.counted && l.matched;
    if (tab === "kiem-lech") return l.counted && !l.matched;
    return !l.counted;
  });

  const totalDiff = classified.reduce((s, l) => s + (l.counted ? l.diff : 0), 0);
  const totalAdjusted = classified.reduce((s, l) => s + (l.counted ? Number(l.counted_qty) : l.system_qty), 0);

  const lineData = lines.map((l) => ({
    product_id: l.product_id,
    system_qty: l.system_qty,
    counted_qty: l.counted_qty,
    note: l.note,
  }));

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open && lines.length === 0) {
          setLines(
            pickItems.map((p) => ({
              key: p.key,
              product_id: p.product_id,
              name: p.label,
              code: p.code,
              unit: p.unit,
              system_qty: p.stock,
              counted_qty: "",
              note: "",
            }))
          );
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>+ Tạo phiếu kiểm</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-6xl overflow-hidden p-0 sm:max-w-6xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Phiếu kiểm hàng</DialogTitle>
        </DialogHeader>

        <form className="grid max-h-[calc(90vh-64px)] grid-cols-1 md:grid-cols-[320px_1fr]">
          <input type="hidden" name="lines" value={JSON.stringify(lineData)} />

          <div className="space-y-4 overflow-y-auto border-r p-4">
            <h4 className="text-sm font-semibold">Thông tin</h4>
            <StaticField label="Kho kiểm hàng:" value="Kho hàng" />
            <Field label="Kiểm kho theo:">
              <Select disabled>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn" />
                </SelectTrigger>
                <SelectContent />
              </Select>
            </Field>
            <StaticField label="Ngày tạo phiếu:" value={vndatetime()} />
            <Field label="Kiểm hàng lúc:">
              <Input name="checked_at" type="datetime-local" />
            </Field>
            <Field label="Ghi chú">
              <Textarea name="note" placeholder="Ghi chú" />
            </Field>
          </div>

          <div className="flex flex-col overflow-hidden">
            <div className="border-b p-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/50" />
                <Input disabled placeholder="Nhập mã, tên sản phẩm hoặc Barcode" className="pl-8" />
              </div>
            </div>

            <div className="flex gap-4 border-b px-3">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "border-b-2 px-1 py-2 text-sm font-medium transition-colors",
                    tab === t.key
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label} <span className="text-xs">{counts[t.key]}</span>
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/50">
                  <tr className="border-b text-left">
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Mã SP</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Tên sản phẩm</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium text-right">Tồn kho</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Ghi chú</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium text-right">Chênh lệch</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Sau điều chỉnh</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-16 text-center text-muted-foreground">
                        Trống
                      </td>
                    </tr>
                  )}
                  {visible.map((l) => (
                    <tr key={l.key} className="border-b last:border-0">
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-primary">{l.code}</td>
                      <td className="whitespace-nowrap px-3 py-2">{l.name}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right text-muted-foreground">
                        {num(l.system_qty)} {l.unit}
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          className="h-8 w-32"
                          value={l.note}
                          onChange={(e) => updateLine(l.key, { note: e.target.value })}
                        />
                      </td>
                      <td
                        className={cn(
                          "whitespace-nowrap px-3 py-2 text-right font-medium",
                          l.counted && l.diff > 0 && "text-secondary",
                          l.counted && l.diff < 0 && "text-destructive"
                        )}
                      >
                        {l.counted ? (l.diff > 0 ? `+${num(l.diff)}` : num(l.diff)) : "—"}
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="number"
                          className="h-8 w-24"
                          placeholder={String(l.system_qty)}
                          value={l.counted_qty}
                          onChange={(e) => updateLine(l.key, { counted_qty: e.target.value })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t bg-muted/30 px-4 py-2 text-sm text-muted-foreground">
              <span>SL sản phẩm: {lines.length}</span>
              <span>Tổng SL chênh lệch: {num(totalDiff)}</span>
              <span>Tổng SL sau điều chỉnh: {num(totalAdjusted)}</span>
            </div>

            <div className="flex items-center justify-between border-t p-3">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" disabled className="size-4" />
                In barcode/In QR Code
              </label>
              <div className="flex gap-2">
                <Button type="submit" variant="secondary" formAction={saveStocktakeInProgress}>
                  Đang kiểm hàng
                </Button>
                <Button type="submit" formAction={finalizeStocktake}>
                  Tạo
                </Button>
              </div>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
