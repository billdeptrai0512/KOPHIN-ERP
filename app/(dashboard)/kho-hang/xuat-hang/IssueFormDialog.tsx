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
import { vnd, num, vndatetime } from "@/lib/format";
import { createProductIssueDraft, confirmProductIssue } from "./actions";

type Supplier = { id: string; name: string };
type PickItem = { key: string; product_id: string; label: string; code: string; unit: string; stock: number };
type Line = { key: string; product_id: string; name: string; code: string; unit: string; stock: number; unit_price: string; quantity: string; note: string };

// Không có `doc` = nút "Tạo phiếu xuất hàng"; có `doc` = bấm vào dòng ở bảng
// để sửa, `children` là <tr> làm trigger.
export function IssueFormDialog({
  suppliers,
  pickItems,
  doc,
  status,
  children,
}: {
  suppliers: Supplier[];
  pickItems: PickItem[];
  doc?: any;
  // Badge trạng thái do trang dựng sẵn (nhãn/màu nằm ở page.tsx) — mở phiếu ra
  // là biết ngay còn sửa được hay đã chốt.
  status?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const pickByProduct = new Map(pickItems.map((p) => [p.product_id, p]));
  // Sản phẩm bị xoá khỏi danh mục thì dòng cũ không dựng lại được — bỏ qua
  // thay vì ném lỗi lúc render.
  const docLines: Line[] = (doc?.lines ?? [])
    .filter((l: any) => pickByProduct.has(l.product_id))
    .map((l: any, i: any) => {
      const p = pickByProduct.get(l.product_id)!;
      return {
        key: `${l.product_id}-${i}`,
        product_id: l.product_id,
        name: p.label,
        code: p.code,
        unit: p.unit,
        stock: p.stock,
        unit_price: l.unit_price == null ? "" : String(l.unit_price),
        quantity: l.quantity == null ? "" : String(l.quantity),
        note: l.note ?? "",
      };
    });
  // Phiếu đã xuất kho / đã huỷ đã trừ lô — xem chốt chặn trong actions.ts.
  const locked = doc?.status === "confirmed" || doc?.status === "cancelled";

  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>(docLines);
  // Số lượng trống, 0 hoặc âm: nút lưu khoá (server cũng chặn).
  const badLines = lines.length === 0 || lines.some((l) => !(Number(l.quantity) > 0));
  const [discount, setDiscount] = useState(String(doc?.discount ?? "0"));

  // Server action chạy xong không tự đóng modal, mà React lại reset các input
  // không kiểm soát trong khi state `lines` vẫn còn — bấm nhầm lần nữa là ra
  // phiếu trùng. Đóng và dọn state ngay sau khi action trả về. Sửa phiếu cũ
  // thì giữ nguyên, chỉ đóng.
  const submitThen = doc
    ? makeSubmitThen(setOpen)
    : makeSubmitThen(setOpen, () => setLines([]), () => setDiscount("0"));

  function addLine(pick: PickItem) {
    if (lines.some((l) => l.product_id === pick.product_id)) return; // 2 dòng cùng sản phẩm: server từ chối
    setLines((rows) => [
      ...rows,
      { key: pick.key, product_id: pick.product_id, name: pick.label, code: pick.code, unit: pick.unit, stock: pick.stock, unit_price: "", quantity: "", note: "" },
    ]);
  }

  function updateLine(i: number, patch: Partial<Line>) {
    setLines((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  const totalQty = lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0);
  const goodsAmount = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unit_price) || 0), 0);
  const grandTotal = goodsAmount - (Number(discount) || 0);
  const lineData = lines.map((l) => ({ product_id: l.product_id, unit_price: l.unit_price, quantity: l.quantity, note: l.note }));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children ?? <Button>+ Tạo phiếu xuất hàng</Button>}</DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-6xl overflow-hidden gap-0 p-0 sm:max-w-6xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-10">
            Thông tin chi tiết phiếu xuất
            {doc?.code && <span className="font-mono text-primary">{doc.code}</span>}
            {status}
          </DialogTitle>
        </DialogHeader>

        <form className="grid max-h-[calc(90vh-64px)] grid-cols-1 md:grid-cols-[320px_1fr]">
          <input type="hidden" name="lines" value={JSON.stringify(lineData)} />
          {doc?.id && <input type="hidden" name="id" value={doc.id} />}

          <div className="space-y-4 overflow-y-auto border-r p-4">
            <h4 className="text-sm font-semibold">Thông tin</h4>
            <StaticField label="Kho chứa hàng:" value="Kho thành phẩm" />
            <Field label="Loại xuất hàng:">
              <Select disabled defaultValue="mac_dinh">
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Mặc định" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mac_dinh">Mặc định</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Nhà cung cấp:">
              <Select name="supplier_id" defaultValue={doc?.supplier_id ?? undefined}>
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
            <Field label="Gắn thẻ:">
              <Select disabled>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn thẻ" />
                </SelectTrigger>
                <SelectContent />
              </Select>
            </Field>
            <Field label="Chiết khấu:">
              <MoneyInput name="discount" value={Number(discount) || 0} onChange={(n) => setDiscount(String(n))} />
            </Field>
            <StaticField
              label="Ngày tạo phiếu:"
              value={doc?.created_at ? vndatetime(new Date(doc.created_at)) : vndatetime()}
            />
            <Field label="Ghi chú:">
              <Textarea name="note" placeholder="Ghi chú" defaultValue={doc?.note ?? ""} />
            </Field>
          </div>

          <div className="flex flex-col overflow-hidden">
            <div className="flex items-center gap-2 border-b p-3">
              <div className="flex shrink-0 gap-1 rounded-lg bg-muted p-1 text-sm whitespace-nowrap">
                <span className="rounded-md bg-card px-3 py-1.5 font-medium shadow-sm">Sản phẩm</span>
                <span className="px-3 py-1.5 text-muted-foreground/50">Mẫu mã</span>
              </div>
              <Select onValueChange={(key) => { const p = pickItems.find((x) => x.key === key); if (p) addLine(p); }}>
                <SelectTrigger className="w-full">
                  <Search className="size-4 text-muted-foreground/50" />
                  <SelectValue placeholder="Nhập mã, tên sản phẩm hoặc Barcode" />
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
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Mã SP</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Sản phẩm</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Ghi chú</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium text-right">Tồn kho</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Giá xuất</th>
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
                  {lines.map((l, i) => {
                    // Phiếu đã xuất kho thì tồn hiện tại đã trừ đi chính nó —
                    // tô đỏ ở đó là báo động giả.
                    const over = !locked && Number(l.quantity) > l.stock;
                    return (
                      <tr key={l.key} className="border-b last:border-0">
                        <td className="whitespace-nowrap px-3 py-2 font-medium text-primary">{l.code}</td>
                        <td className="whitespace-nowrap px-3 py-2">{l.name}</td>
                        <td className="px-3 py-2">
                          <Input className="h-8 w-32" value={l.note} onChange={(e) => updateLine(i, { note: e.target.value })} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right text-muted-foreground">{num(l.stock)}</td>
                        <td className="px-3 py-2">
                          <MoneyInput className="w-28" value={Number(l.unit_price) || 0} onChange={(n) => updateLine(i, { unit_price: String(n) })} />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            className={`h-8 w-20 ${over ? "border-destructive text-destructive" : ""}`}
                            value={l.quantity}
                            onChange={(e) => updateLine(i, { quantity: e.target.value })}
                          />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 font-medium">{vnd((Number(l.quantity) || 0) * (Number(l.unit_price) || 0))}</td>
                        <td className="px-2 py-2">
                          <button type="button" onClick={() => setLines((rows) => rows.filter((_, j) => j !== i))} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive">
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
                <span>Tổng số lượng: {num(totalQty)}</span>
              </div>
              <span className="font-medium">Tổng tiền: {vnd(grandTotal)}</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t p-3">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" disabled className="size-4" />
                In barcode/In QR Code
              </label>
              {locked && (
                <span className="text-xs text-muted-foreground">
                  Phiếu đã chốt — mở để xem, không sửa được nữa.
                </span>
              )}
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="outline"
                  formAction={(fd) => submitThen(createProductIssueDraft, fd)}
                  disabled={locked || badLines}
                >
                  {doc ? "Lưu" : "Mới"}
                </Button>
                <Button
                  type="submit"
                  formAction={(fd) => submitThen(confirmProductIssue, fd)}
                  disabled={locked || badLines}
                >
                  Hoàn thành
                </Button>
              </div>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
