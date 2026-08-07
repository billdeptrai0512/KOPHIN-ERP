"use client";

import { useState } from "react";
import { Plus, ScanLine, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, StaticField } from "@/components/dashboard/Field";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { vnd, num, vndatetime } from "@/lib/format";
import { createMaterialReceiptDraft, confirmMaterialReceipt } from "./actions";

type Supplier = { id: string; name: string };
type PickItem = { key: string; material_id: string; material_variant_id: string | null; label: string; code: string; unit: string };
type Line = { key: string; material_id: string; material_variant_id: string | null; name: string; code: string; unit: string; unit_cost: string; quantity: string; note: string };

export function ReceiptFormDialog({ suppliers, pickItems }: { suppliers: Supplier[]; pickItems: PickItem[] }) {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [kind, setKind] = useState<"phieu_chi" | "dieu_chinh">("dieu_chinh");

  // Server action chạy xong không tự đóng modal, mà React lại reset các input
  // không kiểm soát trong khi state `lines` vẫn còn — bấm nhầm lần nữa là ra
  // phiếu trùng. Đóng và dọn state ngay sau khi action trả về.
  const submitThen = makeSubmitThen(setOpen, () => setLines([]));

  function addLine(pick: PickItem) {
    setLines((rows) => [
      ...rows,
      {
        key: pick.key,
        material_id: pick.material_id,
        material_variant_id: pick.material_variant_id,
        name: pick.label,
        code: pick.code,
        unit: pick.unit,
        unit_cost: "",
        quantity: "",
        note: "",
      },
    ]);
  }

  function updateLine(i: number, patch: Partial<Line>) {
    setLines((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  const totalQty = lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0);
  const totalAmount = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unit_cost) || 0), 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>+ Tạo phiếu nhập</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-6xl overflow-hidden gap-0 p-0 sm:max-w-6xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Thông tin chi tiết phiếu nhập</DialogTitle>
        </DialogHeader>

        <form className="grid max-h-[calc(90vh-64px)] grid-cols-1 md:grid-cols-[320px_1fr]">
          <input type="hidden" name="lines" value={JSON.stringify(lines)} />

          <div className="space-y-4 overflow-y-auto border-r p-4">
            <h4 className="text-sm font-semibold">Thông tin</h4>
            <StaticField label="Kho chứa hàng:" value="Kho nguyên liệu" />
            <Field label="Nhà cung cấp:">
              <Select name="supplier_id">
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn nhà cung cấp" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <div className="space-y-1.5 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="kind"
                  value="phieu_chi"
                  checked={kind === "phieu_chi"}
                  onChange={() => setKind("phieu_chi")}
                />
                Tạo phiếu chi
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="kind"
                  value="dieu_chinh"
                  checked={kind === "dieu_chinh"}
                  onChange={() => setKind("dieu_chinh")}
                />
                Nhập điều chỉnh
              </label>
            </div>

            <StaticField label="Ngày tạo phiếu:" value={vndatetime()} />
            <Field label="Ngày về dự kiến:">
              <Input name="expected_at" type="datetime-local" />
            </Field>
            <Field label="Phí vận chuyển:">
              <MoneyInput name="shipping_fee" />
            </Field>
            <Field label="Chiết khấu:">
              <MoneyInput name="discount" />
            </Field>
            <Field label="Ghi chú:">
              <Textarea name="note" placeholder="Ghi chú" />
            </Field>
            <Field label="Hình ảnh hóa đơn:">
              <button
                type="button"
                disabled
                className="flex size-16 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-muted-foreground/50"
              >
                <Plus className="size-4" />
                Tải lên
              </button>
            </Field>
            <Field label="Hình ảnh:">
              <button
                type="button"
                disabled
                className="flex size-16 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-muted-foreground/50"
              >
                <Plus className="size-4" />
                Tải lên
              </button>
            </Field>
          </div>

          <div className="flex flex-col overflow-hidden">
            <div className="flex items-center gap-2 border-b p-3">
              <div className="flex shrink-0 gap-1 rounded-lg bg-muted p-1 text-sm whitespace-nowrap">
                <span className="rounded-md bg-card px-3 py-1.5 font-medium shadow-sm">Nguyên phụ liệu</span>
                <span className="px-3 py-1.5 text-muted-foreground/50">Định mức NPL</span>
              </div>
              <Select onValueChange={(key) => { const p = pickItems.find((x) => x.key === key); if (p) addLine(p); }}>
                <SelectTrigger className="w-full">
                  <Search className="size-4 text-muted-foreground/50" />
                  <SelectValue placeholder="Nhập tên nguyên phụ liệu" />
                </SelectTrigger>
                <SelectContent>
                  {pickItems.map((p) => (
                    <SelectItem key={p.key} value={p.key}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <button type="button" disabled className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border px-3 text-sm text-muted-foreground/50">
                <ScanLine className="size-4" /> (F9)
              </button>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/50">
                  <tr className="border-b text-left">
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Mã mẫu / Thuộc tính</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Nguyên phụ liệu / Mã NPL</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Đơn vị</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Ghi chú</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Giá nhập</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Số lượng</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Thành tiền</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-16 text-center text-muted-foreground">
                        Trống
                      </td>
                    </tr>
                  )}
                  {lines.map((l, i) => (
                    // Nhập cùng 1 NPL 2 lô khác giá là hợp lệ nên key phải kèm
                    // vị trí, không thì 2 dòng trùng key và React lẫn state ô nhập.
                    <tr key={`${l.key}-${i}`} className="border-b last:border-0">
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-primary">{l.code}</td>
                      <td className="whitespace-nowrap px-3 py-2">{l.name}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{l.unit}</td>
                      <td className="px-3 py-2">
                        <Input
                          className="h-8 w-32"
                          value={l.note}
                          onChange={(e) => updateLine(i, { note: e.target.value })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <MoneyInput
                          className="w-28"
                          value={Number(l.unit_cost) || 0}
                          onChange={(n) => updateLine(i, { unit_cost: String(n) })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="number"
                          className="h-8 w-20"
                          value={l.quantity}
                          onChange={(e) => updateLine(i, { quantity: e.target.value })}
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-medium">
                        {vnd((Number(l.quantity) || 0) * (Number(l.unit_cost) || 0))}
                      </td>
                      <td className="px-2 py-2">
                        <button
                          type="button"
                          onClick={() => setLines((rows) => rows.filter((_, j) => j !== i))}
                          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {lines.length > 0 && (
                  <tfoot>
                    <tr className="border-t bg-muted/30 font-medium">
                      <td className="px-3 py-2" colSpan={5}>
                        Tổng
                      </td>
                      <td className="px-3 py-2">{num(totalQty)}</td>
                      <td className="px-3 py-2">{vnd(totalAmount)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            <div className="flex items-center justify-between border-t bg-muted/30 px-4 py-2 text-sm">
              <div className="flex gap-4 text-muted-foreground">
                <span>SL sản phẩm: {lines.length}</span>
                <span>Tổng số lượng: {num(totalQty)}</span>
              </div>
              <span className="font-medium">
                Tổng tiền nhập: {vnd(totalAmount + 0)}
              </span>
            </div>

            <div className="flex justify-end gap-2 border-t p-3">
              <Button
                type="submit"
                variant="outline"
                formAction={(fd) => submitThen(createMaterialReceiptDraft, fd)}
                disabled={lines.length === 0}
              >
                Tạo
              </Button>
              <Button
                type="submit"
                formAction={(fd) => submitThen(confirmMaterialReceipt, fd)}
                disabled={lines.length === 0}
              >
                Đã xác nhận
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
