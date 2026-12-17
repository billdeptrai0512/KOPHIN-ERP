"use client";

import { CreateButton } from "@/components/dashboard/CreateButton";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Field, StaticField } from "@/components/dashboard/Field";
import { Thumb } from "@/components/dashboard/Thumb";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { num, vndatetime } from "@/lib/format";
import { saveStocktakeInProgress, finalizeStocktake } from "./actions";

type PickItem = {
  key: string;
  material_id: string;
  material_variant_id: string | null;
  label: string;
  code: string;
  unit: string;
  stock: number;
  materialName: string;
  materialCode: string;
  imageUrl: string | null;
  attributes: string;
};
type Line = { key: string; counted_qty: string; note: string };

const TABS = [
  { key: "da-kiem", label: "Đã kiểm" },
  { key: "da-khop", label: "Đã khớp" },
  { key: "kiem-lech", label: "Kiểm lệch" },
  { key: "chua-kiem", label: "Chưa kiểm" },
] as const;

export function StocktakeFormDialog({ pickItems }: { pickItems: PickItem[] }) {
  // Phiếu bắt đầu rỗng: NPL chỉ vào phiếu khi được tick ở tab "Chưa kiểm".
  // Dòng đã vào phiếu mặc định đếm 0 (chênh lệch = -tồn kho) như Pancake.
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  // Số đếm để trống = chưa kiểm; có số thì phải ≥ 0 (server cũng chặn).
  const badCount = lines.some((l) => l.counted_qty !== "" && !(Number(l.counted_qty) >= 0));
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("chua-kiem");
  const [query, setQuery] = useState("");

  // Server action chạy xong không tự đóng modal, mà React lại reset các input
  // không kiểm soát trong khi state `lines` vẫn còn — bấm nhầm lần nữa là ra
  // phiếu trùng. Đóng và dọn state ngay sau khi action trả về.
  const submitThen = makeSubmitThen(setOpen, () => setLines([]));

  const itemByKey = new Map(pickItems.map((p) => [p.key, p]));
  const addedKeys = new Set(lines.map((l) => l.key));

  function updateLine(key: string, patch: Partial<Line>) {
    setLines((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function addItems(keys: string[]) {
    setLines((rows) => [
      ...rows,
      ...keys.filter((k) => !addedKeys.has(k)).map((k) => ({ key: k, counted_qty: "0", note: "" })),
    ]);
  }

  const classified = lines.map((l) => {
    const item = itemByKey.get(l.key)!;
    const diff = Number(l.counted_qty || 0) - item.stock;
    return { ...l, item, diff, matched: Math.abs(diff) < 0.0001 };
  });

  const pool = pickItems.filter((p) => !addedKeys.has(p.key));

  const counts = {
    "da-kiem": classified.length,
    "da-khop": classified.filter((l) => l.matched).length,
    "kiem-lech": classified.filter((l) => !l.matched).length,
    "chua-kiem": pool.length,
  };

  const match = (text: string) => text.toLowerCase().includes(query.trim().toLowerCase());
  const visible = classified.filter((l) => {
    if (!match(`${l.item.label} ${l.item.code}`)) return false;
    if (tab === "da-khop") return l.matched;
    if (tab === "kiem-lech") return !l.matched;
    return true;
  });
  const visiblePool = pool.filter((p) => match(`${p.label} ${p.code}`));

  const totalDiff = classified.reduce((s, l) => s + l.diff, 0);
  const totalAdjusted = classified.reduce((s, l) => s + Number(l.counted_qty || 0), 0);

  const lineData = classified.map((l) => ({
    material_id: l.item.material_id,
    material_variant_id: l.item.material_variant_id,
    system_qty: l.item.stock,
    counted_qty: l.counted_qty,
    note: l.note,
  }));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <DialogTrigger asChild>
        <CreateButton label="+ Tạo phiếu kiểm" />
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-6xl overflow-hidden gap-0 p-0 sm:max-w-6xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Tạo phiếu kiểm NPL</DialogTitle>
        </DialogHeader>

        <form className="grid max-h-[calc(90vh-64px)] grid-cols-1 overflow-y-auto md:grid-cols-[320px_1fr] md:overflow-visible">
          <input type="hidden" name="lines" value={JSON.stringify(lineData)} />

          <div className="space-y-4 border-b p-4 md:overflow-y-auto md:border-b-0 md:border-r">
            <h4 className="text-sm font-semibold">Thông tin</h4>
            <StaticField label="Kho kiểm hàng:" value="Kho nguyên liệu" />
            <StaticField label="Tạo lúc:" value={vndatetime()} />
            <Field label="Kiểm hàng lúc:">
              <Input name="checked_at" type="datetime-local" />
            </Field>
            <Field label="Ghi chú">
              <Textarea name="note" placeholder="Ghi chú" />
            </Field>
          </div>

          <div className="flex min-h-[60vh] flex-col md:overflow-hidden">
            <div className="border-b p-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/50" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Nhập tên nguyên phụ liệu"
                  className="pl-8"
                />
              </div>
            </div>

            <div className="flex items-center gap-4 border-b px-3">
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
              {tab === "chua-kiem" && visiblePool.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  className="ml-auto my-1"
                  onClick={() => addItems(visiblePool.map((p) => p.key))}
                >
                  Thêm tất cả
                </Button>
              )}
            </div>

            <div className="flex-1 overflow-auto">
              {tab === "chua-kiem" ? (
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted/50">
                    <tr className="border-b text-left">
                      <th className="w-10 px-3 py-2" />
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Mã NPL</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Tên nguyên phụ liệu</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Mã mẫu NPL</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Thuộc tính</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium text-right">Tồn kho</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePool.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-16 text-center text-muted-foreground">
                          Trống
                        </td>
                      </tr>
                    )}
                    {visiblePool.map((p) => (
                      <tr
                        key={p.key}
                        className="cursor-pointer border-b last:border-0 hover:bg-muted/40"
                        onClick={() => addItems([p.key])}
                      >
                        <td className="px-3 py-2">
                          <input type="checkbox" checked={false} readOnly className="size-4 align-middle" />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 font-medium text-primary">{p.materialCode}</td>
                        <td className="whitespace-nowrap px-3 py-2">{p.materialName}</td>
                        <td className="whitespace-nowrap px-3 py-2">{p.code}</td>
                        <td className="px-3 py-2 text-muted-foreground">{p.attributes || "—"}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right">
                          {num(p.stock)} {p.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted/50">
                    <tr className="border-b text-left">
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Mã mẫu NPL / Thuộc tính</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Tên nguyên phụ liệu / Mã NPL</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Hình ảnh</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium text-right">Tồn kho</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Ghi chú</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium text-right">Chênh lệch</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Sau điều chỉnh</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {visible.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-16 text-center text-muted-foreground">
                          Trống
                        </td>
                      </tr>
                    )}
                    {visible.map((l) => (
                      <tr key={l.key} className="border-b last:border-0">
                        <td className="whitespace-nowrap px-3 py-2">
                          <div className="font-medium text-primary">{l.item.code}</div>
                          <div className="text-xs text-muted-foreground">{l.item.attributes || "—"}</div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          <div>{l.item.materialName}</div>
                          <div className="text-xs text-muted-foreground">{l.item.materialCode}</div>
                        </td>
                        <td className="px-3 py-2">
                          <Thumb src={l.item.imageUrl} alt={l.item.materialName} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right text-muted-foreground">
                          {num(l.item.stock)} {l.item.unit}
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
                            l.diff > 0 && "text-secondary",
                            l.diff < 0 && "text-destructive"
                          )}
                        >
                          {l.diff > 0 ? `+${num(l.diff)}` : num(l.diff)}
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            min={0}
                            className="h-8 w-24"
                            value={l.counted_qty}
                            onChange={(e) => updateLine(l.key, { counted_qty: e.target.value })}
                          />
                        </td>
                        <td className="px-2 py-2">
                          <button
                            type="button"
                            onClick={() => setLines((rows) => rows.filter((r) => r.key !== l.key))}
                            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                          >
                            <X className="size-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t bg-muted/30 px-4 py-2 text-sm text-muted-foreground">
              <span>SL sản phẩm: {lines.length}</span>
              <span>Tổng SL chênh lệch: {num(totalDiff)}</span>
              <span>Tổng SL sau điều chỉnh: {num(totalAdjusted)}</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t p-3">
              {lines.length === 0 && (
                <span className="mr-auto text-xs text-muted-foreground">
                  Chọn nguyên phụ liệu ở tab &ldquo;Chưa kiểm&rdquo; để đưa vào phiếu.
                </span>
              )}
              <Button
                type="submit"
                variant="secondary"
                formAction={(fd) => submitThen(saveStocktakeInProgress, fd)}
                disabled={lines.length === 0 || badCount}
              >
                Đang kiểm hàng
              </Button>
              <Button
                type="submit"
                variant="outline"
                formAction={(fd) => submitThen(finalizeStocktake, fd)}
                disabled={lines.length === 0 || badCount}
              >
                Lưu
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
