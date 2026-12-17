"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn, isoToVnLocal } from "@/lib/utils";
import { Field, StaticField } from "@/components/dashboard/Field";
import { Thumb } from "@/components/dashboard/Thumb";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { num, vndatetime } from "@/lib/format";
import { saveStocktakeInProgress, finalizeStocktake } from "./actions";

type PickItem = {
  key: string;
  product_id: string;
  label: string;
  name: string;
  code: string;
  unit: string;
  stock: number;
  category: string;
  supplierId: string | null;
  imageUrl: string | null;
  lots: string[];
};
type Supplier = { id: string; name: string };
type Line = { key: string; counted_qty: string; note: string };

const TABS = [
  { key: "da-kiem", label: "Đã kiểm" },
  { key: "da-khop", label: "Đã khớp" },
  { key: "kiem-lech", label: "Kiểm lệch" },
  { key: "chua-kiem", label: "Chưa kiểm" },
] as const;

// Không có `doc` = nút "Tạo phiếu kiểm"; có `doc` = bấm vào dòng ở bảng để
// sửa, `children` là <tr> làm trigger.
export function StocktakeFormDialog({
  pickItems,
  categories,
  suppliers,
  doc,
  status,
  children,
}: {
  pickItems: PickItem[];
  categories: string[];
  suppliers: Supplier[];
  doc?: any;
  // Badge trạng thái do trang dựng sẵn (nhãn/màu nằm ở page.tsx) — mở phiếu ra
  // là biết ngay còn sửa được hay đã chốt.
  status?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const itemByKey = new Map(pickItems.map((p) => [p.key, p]));
  // Sản phẩm bị xoá khỏi danh mục thì dòng cũ không dựng lại được — bỏ qua
  // thay vì ném lỗi lúc render.
  const docLines: Line[] = (doc?.lines ?? [])
    .filter((l: any) => itemByKey.has(l.product_id))
    .map((l: any) => ({
      key: l.product_id,
      counted_qty: l.counted_qty == null ? "0" : String(l.counted_qty),
      note: l.note ?? "",
    }));
  // Phiếu đã kiểm xong / đã huỷ đã ghi sổ kho — xem chốt chặn trong actions.ts.
  const locked = doc?.status === "completed" || doc?.status === "cancelled";

  // Phiếu bắt đầu rỗng: sản phẩm chỉ vào phiếu khi được tick ở tab "Chưa
  // kiểm", giống hệt phiếu kiểm NPL. Dòng đã vào phiếu mặc định đếm 0
  // (chênh lệch = -tồn kho) như Pancake.
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>(docLines);
  // Số đếm để trống = chưa kiểm; có số thì phải ≥ 0 (server cũng chặn).
  const badCount = lines.some((l) => l.counted_qty !== "" && !(Number(l.counted_qty) >= 0));
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>(doc?.lines?.length ? "da-kiem" : "chua-kiem");
  const [query, setQuery] = useState("");
  // "Kiểm kho theo": thu hẹp danh sách "Chưa kiểm" để khỏi phải lọc tay khi
  // xưởng chỉ kiểm một danh mục / một nhà cung cấp.
  const [scopeKind, setScopeKind] = useState("");
  const [scopeValue, setScopeValue] = useState("");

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

  const inScope = (p: PickItem) => {
    if (!scopeKind || !scopeValue) return true;
    return scopeKind === "danh-muc" ? p.category === scopeValue : p.supplierId === scopeValue;
  };
  const pool = pickItems.filter((p) => !addedKeys.has(p.key) && inScope(p));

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
    product_id: l.item.product_id,
    system_qty: l.item.stock,
    counted_qty: l.counted_qty,
    note: l.note,
  }));

  // Dialog phải là controlled: server action chạy xong không tự đóng modal, mà
  // React lại reset các input không kiểm soát (Ghi chú, "Kiểm hàng lúc") trong
  // khi state `lines` vẫn còn — bấm nhầm lần nữa là ra phiếu trùng.
  // Sửa phiếu cũ thì giữ nguyên dòng đã nhập, chỉ đóng modal — dọn sạch chỉ
  // đúng với form tạo mới.
  const submitThen = doc
    ? makeSubmitThen(setOpen)
    : makeSubmitThen(setOpen, () => setLines([]), () => setScopeKind(""), () => setScopeValue(""));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setQuery("");
          setTab(lines.length ? "da-kiem" : "chua-kiem");
        }
      }}
    >
      <DialogTrigger asChild>{children ?? <Button>+ Tạo phiếu kiểm</Button>}</DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-6xl overflow-hidden gap-0 p-0 sm:max-w-6xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-10">
            Phiếu kiểm hàng
            {doc?.code && <span className="font-mono text-primary">{doc.code}</span>}
            {status}
          </DialogTitle>
        </DialogHeader>

        <form className="grid max-h-[calc(90vh-64px)] grid-cols-1 overflow-y-auto md:grid-cols-[320px_1fr] md:overflow-visible">
          <input type="hidden" name="lines" value={JSON.stringify(lineData)} />
          {doc?.id && <input type="hidden" name="id" value={doc.id} />}

          <div className="space-y-4 border-b p-4 md:overflow-y-auto md:border-b-0 md:border-r">
            <h4 className="text-sm font-semibold">Thông tin</h4>
            <StaticField label="Kho kiểm hàng:" value="Kho thành phẩm" />
            <Field label="Kiểm kho theo:">
              <div className="space-y-2">
                <Select
                  value={scopeKind}
                  onValueChange={(v) => {
                    setScopeKind(v);
                    setScopeValue("");
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Chọn" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="danh-muc">Danh mục</SelectItem>
                    <SelectItem value="nha-cung-cap">Nhà cung cấp</SelectItem>
                  </SelectContent>
                </Select>
                {scopeKind && (
                  <Select value={scopeValue} onValueChange={setScopeValue}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder={scopeKind === "danh-muc" ? "Chọn danh mục" : "Chọn nhà cung cấp"} />
                    </SelectTrigger>
                    <SelectContent>
                      {scopeKind === "danh-muc"
                        ? categories.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))
                        : suppliers.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.name}
                            </SelectItem>
                          ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </Field>
            <StaticField
              label="Ngày tạo phiếu:"
              value={doc?.created_at ? vndatetime(new Date(doc.created_at)) : vndatetime()}
            />
            <Field label="Kiểm hàng lúc:">
              <Input name="checked_at" type="datetime-local" defaultValue={isoToVnLocal(doc?.checked_at)} />
            </Field>
            <Field label="Ghi chú">
              <Textarea name="note" placeholder="Ghi chú" defaultValue={doc?.note ?? ""} />
            </Field>
          </div>

          <div className="flex min-h-[60vh] flex-col md:overflow-hidden">
            <div className="border-b p-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/50" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Nhập mã, tên sản phẩm"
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
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Mã SP</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Sản phẩm</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Danh mục</th>
                      <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Tồn kho</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePool.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-16 text-center text-muted-foreground">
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
                        <td className="whitespace-nowrap px-3 py-2 font-medium text-primary">{p.code}</td>
                        <td className="whitespace-nowrap px-3 py-2">{p.name}</td>
                        <td className="px-3 py-2 text-muted-foreground">{p.category || "—"}</td>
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
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Sản phẩm / Mã SP</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Hình ảnh</th>
                      <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Tồn kho</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Ghi chú</th>
                      <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Chênh lệch</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Sau điều chỉnh</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Lô HSD</th>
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
                          <div>{l.item.name}</div>
                          <div className="text-xs text-muted-foreground">{l.item.code}</div>
                        </td>
                        <td className="px-3 py-2">
                          <Thumb src={l.item.imageUrl} alt={l.item.name} />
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
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {/* Sản phẩm nhiều lô thì chuỗi mã dài, để xuống dòng
                              là kéo cao cả hàng — cắt bớt, xem đủ ở tooltip. */}
                          <div className="max-w-48 truncate" title={l.item.lots.join(", ")}>
                            {l.item.lots.join(", ") || "—"}
                          </div>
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

            <div className="flex flex-wrap items-center gap-2 border-t p-3">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" disabled className="size-4" />
                In barcode/In QR Code
              </label>
              {locked && (
                <span className="text-xs text-muted-foreground">
                  Phiếu đã chốt — mở để xem, không sửa được nữa.
                </span>
              )}
              {!locked && lines.length === 0 && (
                <span className="text-xs text-muted-foreground">
                  Chọn sản phẩm ở tab &ldquo;Chưa kiểm&rdquo; để đưa vào phiếu.
                </span>
              )}
              <div className="ml-auto flex gap-2">
                <Button
                  type="submit"
                  variant="secondary"
                  formAction={(fd) => submitThen(saveStocktakeInProgress, fd)}
                  disabled={locked || lines.length === 0 || badCount}
                >
                  Đang kiểm hàng
                </Button>
                <Button
                  type="submit"
                  formAction={(fd) => submitThen(finalizeStocktake, fd)}
                  disabled={locked || lines.length === 0 || badCount}
                >
                  {doc ? "Đã kiểm hàng" : "Tạo"}
                </Button>
              </div>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
