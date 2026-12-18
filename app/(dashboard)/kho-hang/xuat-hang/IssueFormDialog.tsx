"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, StaticField } from "@/components/dashboard/Field";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { DocDialog, DocFooter, LineSummary, LineTable, PickSelect, PickerBar, useLines, type Col } from "@/components/dashboard/doc-form";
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
  const { lines, setLines, updateLine, removeLine, totalQty, badLines } = useLines<Line>(docLines);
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

  const goodsAmount = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unit_price) || 0), 0);
  const grandTotal = goodsAmount - (Number(discount) || 0);
  const lineData = lines.map((l) => ({ product_id: l.product_id, unit_price: l.unit_price, quantity: l.quantity, note: l.note }));

  const cols: Col<Line>[] = [
    { head: "Mã SP", className: "whitespace-nowrap font-medium text-primary", cell: (l) => l.code },
    { head: "Sản phẩm", className: "whitespace-nowrap", cell: (l) => l.name },
    { head: "Ghi chú", cell: (l, i) => <Input className="h-8 w-32" value={l.note} onChange={(e) => updateLine(i, { note: e.target.value })} /> },
    { head: "Tồn kho", right: true, className: "whitespace-nowrap text-muted-foreground", cell: (l) => num(l.stock) },
    { head: "Giá xuất", cell: (l, i) => <MoneyInput className="w-28" value={Number(l.unit_price) || 0} onChange={(n) => updateLine(i, { unit_price: String(n) })} /> },
    {
      head: "Số lượng",
      cell: (l, i) => (
        <Input
          type="number"
          // Phiếu đã xuất kho thì tồn hiện tại đã trừ đi chính nó — tô đỏ ở đó là báo động giả.
          className={`h-8 w-20 ${!locked && Number(l.quantity) > l.stock ? "border-destructive text-destructive" : ""}`}
          value={l.quantity}
          onChange={(e) => updateLine(i, { quantity: e.target.value })}
        />
      ),
    },
    { head: "Thành tiền", className: "whitespace-nowrap font-medium", cell: (l) => vnd((Number(l.quantity) || 0) * (Number(l.unit_price) || 0)) },
  ];

  return (
    <DocDialog
      open={open}
      onOpenChange={setOpen}
      trigger={children ?? <Button>+ Tạo phiếu xuất hàng</Button>}
      title="Thông tin chi tiết phiếu xuất"
      code={doc?.code}
      status={status}
    >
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
            <PickSelect name="supplier_id" options={suppliers} defaultValue={doc?.supplier_id ?? undefined} placeholder="Chọn nhà cung cấp" />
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
          <PickerBar tabs={["Sản phẩm", "Mẫu mã"]} items={pickItems} label={(p) => `${p.label} — tồn ${num(p.stock)}`} onPick={addLine} placeholder="Nhập mã, tên sản phẩm hoặc Barcode" />
          <div className="flex-1 overflow-auto">
            <LineTable cols={cols} rows={lines} rowKey={(l, i) => `${l.key}-${i}`} onRemove={(_, i) => removeLine(i)} />
          </div>
          <LineSummary count={lines.length} qty={totalQty} total={`Tổng tiền: ${vnd(grandTotal)}`} />
          <DocFooter barcode locked={locked}>
            <Button type="submit" variant="outline" formAction={(fd) => submitThen(createProductIssueDraft, fd)} disabled={locked || badLines}>
              {doc ? "Lưu" : "Mới"}
            </Button>
            <Button type="submit" formAction={(fd) => submitThen(confirmProductIssue, fd)} disabled={locked || badLines}>
              Hoàn thành
            </Button>
          </DocFooter>
        </div>
      </form>
    </DocDialog>
  );
}
