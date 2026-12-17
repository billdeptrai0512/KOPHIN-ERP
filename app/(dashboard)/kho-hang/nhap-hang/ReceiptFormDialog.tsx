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
import { isoToVnLocal } from "@/lib/utils";
import { createProductReceiptDraft, confirmProductReceipt } from "./actions";

type Supplier = { id: string; name: string };
type PickItem = { key: string; product_id: string; label: string; code: string; unit: string };
type Line = { key: string; product_id: string; name: string; code: string; unit: string; unit_cost: string; quantity: string; note: string };

// Không có `doc` = nút "Tạo phiếu nhập"; có `doc` = bấm vào dòng ở bảng để
// sửa, `children` là <tr> làm trigger.
export function ReceiptFormDialog({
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
        unit_cost: l.unit_cost == null ? "" : String(l.unit_cost),
        quantity: l.quantity == null ? "" : String(l.quantity),
        note: l.note ?? "",
      };
    });
  // Phiếu đã nhập kho / đã huỷ đã sinh lô + ghi sổ — xem chốt chặn actions.ts.
  const locked = doc?.status === "confirmed" || doc?.status === "cancelled";

  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>(docLines);
  // Số lượng trống, 0 hoặc âm: nút lưu khoá (server cũng chặn).
  const badLines = lines.length === 0 || lines.some((l) => !(Number(l.quantity) > 0));
  const [kind, setKind] = useState<"phieu_chi" | "dieu_chinh">(doc?.kind ?? "dieu_chinh");
  const [shippingFee, setShippingFee] = useState(String(doc?.shipping_fee ?? "0"));
  const [discount, setDiscount] = useState(String(doc?.discount ?? "0"));

  // Server action chạy xong không tự đóng modal, mà React lại reset các input
  // không kiểm soát trong khi state `lines` vẫn còn — bấm nhầm lần nữa là ra
  // phiếu trùng. Đóng và dọn state ngay sau khi action trả về. Sửa phiếu cũ
  // thì giữ nguyên, chỉ đóng.
  const submitThen = doc
    ? makeSubmitThen(setOpen)
    : makeSubmitThen(setOpen, () => setLines([]), () => setShippingFee("0"), () => setDiscount("0"));

  function addLine(pick: PickItem) {
    setLines((rows) => [
      ...rows,
      { key: pick.key, product_id: pick.product_id, name: pick.label, code: pick.code, unit: pick.unit, unit_cost: "", quantity: "", note: "" },
    ]);
  }

  function updateLine(i: number, patch: Partial<Line>) {
    setLines((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  const totalQty = lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0);
  const goodsAmount = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unit_cost) || 0), 0);
  const grandTotal = goodsAmount + (Number(shippingFee) || 0) - (Number(discount) || 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children ?? <Button>+ Tạo phiếu nhập</Button>}</DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-6xl overflow-hidden gap-0 p-0 sm:max-w-6xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-10">
            Thông tin chi tiết phiếu nhập
            {doc?.code && <span className="font-mono text-primary">{doc.code}</span>}
            {status}
          </DialogTitle>
        </DialogHeader>

        <form className="grid max-h-[calc(90vh-64px)] grid-cols-1 md:grid-cols-[320px_1fr]">
          <input type="hidden" name="lines" value={JSON.stringify(lines)} />
          {doc?.id && <input type="hidden" name="id" value={doc.id} />}

          <div className="space-y-4 overflow-y-auto border-r p-4">
            <h4 className="text-sm font-semibold">Thông tin</h4>
            <StaticField label="Kho chứa hàng:" value="Kho thành phẩm" />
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

            <div className="space-y-1.5 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" name="kind" value="phieu_chi" checked={kind === "phieu_chi"} onChange={() => setKind("phieu_chi")} />
                Tạo phiếu chi
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="kind" value="dieu_chinh" checked={kind === "dieu_chinh"} onChange={() => setKind("dieu_chinh")} />
                Nhập điều chỉnh
              </label>
            </div>

            <Field label="Gắn thẻ:">
              <Select disabled>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn thẻ" />
                </SelectTrigger>
                <SelectContent />
              </Select>
            </Field>

            <StaticField
              label="Ngày tạo phiếu:"
              value={doc?.created_at ? vndatetime(new Date(doc.created_at)) : vndatetime()}
            />
            <Field label="Ngày về dự kiến:">
              <Input name="expected_at" type="datetime-local" defaultValue={isoToVnLocal(doc?.expected_at)} />
            </Field>
            <Field label="Phí vận chuyển:">
              <MoneyInput name="shipping_fee" value={Number(shippingFee) || 0} onChange={(n) => setShippingFee(String(n))} />
            </Field>
            <Field label="Chiết khấu:">
              <MoneyInput name="discount" value={Number(discount) || 0} onChange={(n) => setDiscount(String(n))} />
            </Field>

            <div className="space-y-1 rounded-md border p-3 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Tiền hàng:</span>
                <span>{vnd(goodsAmount)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Tổng chiết khấu:</span>
                <span>{vnd(discount)}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Tổng tiền:</span>
                <span>{vnd(grandTotal)}</span>
              </div>
            </div>

            <Field label="Ghi chú:">
              <Textarea name="note" placeholder="Ghi chú" defaultValue={doc?.note ?? ""} />
            </Field>
            <Field label="Hình ảnh hóa đơn:">
              <button type="button" disabled className="flex size-16 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-muted-foreground/50">
                <Plus className="size-4" />
                Tải lên
              </button>
            </Field>
            <Field label="Hình ảnh:">
              <button type="button" disabled className="flex size-16 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-muted-foreground/50">
                <Plus className="size-4" />
                Tải lên
              </button>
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
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Mã SP</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Sản phẩm</th>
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
                    <tr key={l.key} className="border-b last:border-0">
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-primary">{l.code}</td>
                      <td className="whitespace-nowrap px-3 py-2">{l.name}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{l.unit}</td>
                      <td className="px-3 py-2">
                        <Input className="h-8 w-32" value={l.note} onChange={(e) => updateLine(i, { note: e.target.value })} />
                      </td>
                      <td className="px-3 py-2">
                        <MoneyInput className="w-28" value={Number(l.unit_cost) || 0} onChange={(n) => updateLine(i, { unit_cost: String(n) })} />
                      </td>
                      <td className="px-3 py-2">
                        <Input type="number" className="h-8 w-20" value={l.quantity} onChange={(e) => updateLine(i, { quantity: e.target.value })} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-medium">{vnd((Number(l.quantity) || 0) * (Number(l.unit_cost) || 0))}</td>
                      <td className="px-2 py-2">
                        <button type="button" onClick={() => setLines((rows) => rows.filter((_, j) => j !== i))} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive">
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
                      <td className="px-3 py-2">{vnd(goodsAmount)}</td>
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
              <span className="font-medium">Tổng tiền nhập: {vnd(grandTotal)}</span>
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
                  formAction={(fd) => submitThen(createProductReceiptDraft, fd)}
                  disabled={locked || badLines}
                >
                  {doc ? "Lưu" : "Tạo"}
                </Button>
                <Button
                  type="submit"
                  formAction={(fd) => submitThen(confirmProductReceipt, fd)}
                  disabled={locked || badLines}
                >
                  Đã nhập hàng
                </Button>
              </div>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
