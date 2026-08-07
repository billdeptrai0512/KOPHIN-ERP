"use client";

import { useState } from "react";
import { ScanLine, Search, Trash2 } from "lucide-react";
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
import { num, vnd, vndatetime } from "@/lib/format";
import { createMaterialIssueDraft, confirmMaterialIssue } from "./actions";

type Supplier = { id: string; name: string };
type PickItem = { key: string; material_id: string; material_variant_id: string | null; label: string; code: string; unit: string; stock: number; cost: number };
type Line = { key: string; material_id: string; material_variant_id: string | null; name: string; code: string; unit: string; stock: number; cost: number; quantity: string; note: string };

export function IssueFormDialog({ suppliers, pickItems }: { suppliers: Supplier[]; pickItems: PickItem[] }) {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);

  // Server action chạy xong không tự đóng modal, mà React lại reset các input
  // không kiểm soát trong khi state `lines` vẫn còn — bấm nhầm lần nữa là ra
  // phiếu trùng. Đóng và dọn state ngay sau khi action trả về.
  const submitThen = makeSubmitThen(setOpen, () => setLines([]));

  function addLine(pick: PickItem) {
    // Trùng NPL thì cộng dồn vào 1 dòng: 2 dòng cùng lô sẽ trừ kho sai (xem
    // chặn tương ứng trong actions.ts).
    if (lines.some((l) => l.key === pick.key)) return;
    setLines((rows) => [
      ...rows,
      {
        key: pick.key,
        material_id: pick.material_id,
        material_variant_id: pick.material_variant_id,
        name: pick.label,
        code: pick.code,
        unit: pick.unit,
        stock: pick.stock,
        cost: pick.cost,
        quantity: "",
        note: "",
      },
    ]);
  }

  function updateLine(i: number, patch: Partial<Line>) {
    setLines((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  const totalQty = lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0);
  const totalAmount = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * l.cost, 0);
  const lineData = lines.map((l) => ({
    material_id: l.material_id,
    material_variant_id: l.material_variant_id,
    quantity: l.quantity,
    note: l.note,
  }));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>+ Tạo phiếu xuất</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-6xl overflow-hidden gap-0 p-0 sm:max-w-6xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Thông tin chi tiết phiếu xuất</DialogTitle>
        </DialogHeader>

        <form className="grid max-h-[calc(90vh-64px)] grid-cols-1 md:grid-cols-[320px_1fr]">
          <input type="hidden" name="lines" value={JSON.stringify(lineData)} />

          <div className="space-y-4 overflow-y-auto border-r p-4">
            <h4 className="text-sm font-semibold">Thông tin</h4>
            <StaticField label="Kho chứa hàng" value="Kho nguyên liệu" />
            <Field label="Nhà cung cấp">
              <Select name="supplier_id">
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn nhà cung cấp sản phẩm" />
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
            <StaticField label="Ngày xuất kho" value={vndatetime()} />
            <Field label="Phí vận chuyển">
              <MoneyInput name="shipping_fee" />
            </Field>
            <Field label="Ghi chú">
              <Textarea name="note" placeholder="Ghi chú" />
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
                      {p.label} — tồn {num(p.stock)}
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
                    <th className="whitespace-nowrap px-3 py-2 font-medium text-right">Tồn kho</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Giá</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Số lượng xuất</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Thành tiền</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-4 py-16 text-center text-muted-foreground">
                        Trống
                      </td>
                    </tr>
                  )}
                  {lines.map((l, i) => {
                    const over = Number(l.quantity) > l.stock;
                    return (
                      <tr key={l.key} className="border-b last:border-0">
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
                        <td className="whitespace-nowrap px-3 py-2 text-right text-muted-foreground">{num(l.stock)}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{vnd(l.cost)}</td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            className={`h-8 w-24 ${over ? "border-destructive text-destructive" : ""}`}
                            value={l.quantity}
                            onChange={(e) => updateLine(i, { quantity: e.target.value })}
                          />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 font-medium">
                          {vnd((Number(l.quantity) || 0) * l.cost)}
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
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t bg-muted/30 px-4 py-2 text-sm">
              <div className="flex gap-4 text-muted-foreground">
                <span>SL sản phẩm: {lines.length}</span>
                <span>Tổng số lượng xuất: {num(totalQty)}</span>
              </div>
              {/* ponytail: tiền chỉ để tham khảo lúc lập phiếu — giá vốn bình quân,
                  chưa lưu vào material_issue_lines nên danh sách chưa có cột Tổng tiền. */}
              <span className="font-medium">Tổng tiền xuất: {vnd(totalAmount)}</span>
            </div>

            <div className="flex justify-end gap-2 border-t p-3">
              <Button
                type="submit"
                variant="outline"
                formAction={(fd) => submitThen(createMaterialIssueDraft, fd)}
                disabled={lines.length === 0}
              >
                Tạo
              </Button>
              <Button
                type="submit"
                variant="secondary"
                formAction={(fd) => submitThen(confirmMaterialIssue, fd)}
                disabled={lines.length === 0}
              >
                Hoàn thành
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
