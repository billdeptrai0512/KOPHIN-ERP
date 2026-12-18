"use client";

import { CreateButton } from "@/components/dashboard/CreateButton";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/dashboard/Field";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { DocDialog, DocFooter, LineSummary, LineTable, PickSelect, PickerBar, useLines, type Col } from "@/components/dashboard/doc-form";
import { num, vnd } from "@/lib/format";
import { isoToVnLocal } from "@/lib/utils";
import { createMaterialIssueDraft, confirmMaterialIssue } from "./actions";

type Supplier = { id: string; name: string };
type Warehouse = { id: string; name: string };
type PickItem = { key: string; material_id: string; material_variant_id: string | null; label: string; code: string; unit: string; stock: number; cost: number };
type Line = { key: string; material_id: string; material_variant_id: string | null; name: string; code: string; unit: string; stock: number; cost: number; quantity: string; note: string };

// Không có `doc` = nút "Tạo phiếu xuất"; có `doc` = bấm vào dòng ở bảng để
// sửa, `children` là <tr> làm trigger — cùng pattern với ReceiptFormDialog.
export function IssueFormDialog({
  suppliers,
  warehouses,
  pickItems,
  doc,
  status,
  children,
}: {
  suppliers: Supplier[];
  warehouses: Warehouse[];
  pickItems: PickItem[];
  doc?: any;
  status?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const pickByKey = new Map(pickItems.map((p) => [`${p.material_id}-${p.material_variant_id ?? ""}`, p]));
  const docLines: Line[] = (doc?.material_issue_lines ?? [])
    .filter((l: any) => pickByKey.has(`${l.material_id}-${l.material_variant_id ?? ""}`))
    .map((l: any) => {
      const p = pickByKey.get(`${l.material_id}-${l.material_variant_id ?? ""}`)!;
      return {
        key: p.key,
        material_id: l.material_id,
        material_variant_id: l.material_variant_id ?? null,
        name: p.label,
        code: p.code,
        unit: p.unit,
        stock: p.stock,
        cost: Number(l.unit_cost ?? p.cost),
        quantity: l.quantity == null ? "" : String(l.quantity),
        note: l.note ?? "",
      };
    });
  const locked = doc?.status === "confirmed" || doc?.status === "cancelled";

  const [open, setOpen] = useState(false);
  const { lines, setLines, updateLine, removeLine, totalQty, badLines } = useLines<Line>(docLines);

  // Server action chạy xong không tự đóng modal, mà React lại reset các input
  // không kiểm soát trong khi state `lines` vẫn còn — bấm nhầm lần nữa là ra
  // phiếu trùng. Đóng và dọn state ngay sau khi action trả về. Sửa phiếu cũ
  // thì giữ nguyên, chỉ đóng.
  const submitThen = doc ? makeSubmitThen(setOpen) : makeSubmitThen(setOpen, () => setLines([]));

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

  const totalAmount = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * l.cost, 0);
  const lineData = lines.map((l) => ({
    material_id: l.material_id,
    material_variant_id: l.material_variant_id,
    quantity: l.quantity,
    note: l.note,
  }));

  const cols: Col<Line>[] = [
    { head: "Mã mẫu / Thuộc tính", className: "whitespace-nowrap font-medium text-primary", cell: (l) => l.code },
    { head: "Nguyên phụ liệu / Mã NPL", className: "whitespace-nowrap", cell: (l) => l.name },
    { head: "Đơn vị", className: "whitespace-nowrap text-muted-foreground", cell: (l) => l.unit },
    { head: "Ghi chú", cell: (l, i) => <Input className="h-8 w-32" value={l.note} onChange={(e) => updateLine(i, { note: e.target.value })} /> },
    { head: "Tồn kho", right: true, className: "whitespace-nowrap text-muted-foreground", cell: (l) => num(l.stock) },
    { head: "Giá", className: "whitespace-nowrap text-muted-foreground", cell: (l) => vnd(l.cost) },
    {
      head: "Số lượng xuất",
      cell: (l, i) => (
        <Input
          type="number"
          className={`h-8 w-24 ${Number(l.quantity) > l.stock ? "border-destructive text-destructive" : ""}`}
          value={l.quantity}
          onChange={(e) => updateLine(i, { quantity: e.target.value })}
        />
      ),
    },
    { head: "Thành tiền", className: "whitespace-nowrap font-medium", cell: (l) => vnd((Number(l.quantity) || 0) * l.cost) },
  ];

  return (
    <DocDialog
      open={open}
      onOpenChange={setOpen}
      trigger={children ?? <CreateButton label="+ Tạo phiếu xuất" />}
      title="Thông tin chi tiết phiếu xuất"
      code={doc?.code}
      status={status}
    >
      <form className="grid max-h-[calc(90vh-64px)] grid-cols-1 md:grid-cols-[320px_1fr]">
        <input type="hidden" name="lines" value={JSON.stringify(lineData)} />
        {doc?.id && <input type="hidden" name="id" value={doc.id} />}

        <div className="space-y-4 overflow-y-auto border-r p-4">
          <h4 className="text-sm font-semibold">Thông tin</h4>
          <Field label="Kho chứa hàng">
            <PickSelect name="warehouse_id" options={warehouses} defaultValue={doc?.warehouse_id ?? warehouses[0]?.id} placeholder="Chọn kho" />
          </Field>
          <Field label="Nhà cung cấp">
            <PickSelect name="supplier_id" options={suppliers} defaultValue={doc?.supplier_id ?? undefined} placeholder="Chọn nhà cung cấp sản phẩm" />
          </Field>
            <Field label="Ngày xuất kho">
              <Input name="created_at" type="datetime-local" defaultValue={isoToVnLocal(doc?.created_at)} />
            </Field>
            <Field label="Phí vận chuyển">
              <MoneyInput name="shipping_fee" defaultValue={Number(doc?.shipping_fee ?? 0)} />
            </Field>
            <Field label="Ghi chú">
              <Textarea name="note" placeholder="Ghi chú" defaultValue={doc?.note ?? ""} />
            </Field>
        </div>

        <div className="flex flex-col overflow-hidden">
          <PickerBar tabs={["Nguyên phụ liệu", "Định mức NPL"]} items={pickItems} label={(p) => `${p.label} — tồn ${num(p.stock)}`} onPick={addLine} placeholder="Nhập tên nguyên phụ liệu" />
          <div className="flex-1 overflow-auto">
            <LineTable cols={cols} rows={lines} rowKey={(l, i) => `${l.key}-${i}`} onRemove={(_, i) => removeLine(i)} />
          </div>
          {/* ponytail: tiền chỉ để tham khảo lúc lập phiếu — giá vốn bình quân,
              chưa lưu vào material_issue_lines nên danh sách chưa có cột Tổng tiền. */}
          <LineSummary count={lines.length} qtyLabel="Tổng số lượng xuất" qty={totalQty} total={`Tổng tiền xuất: ${vnd(totalAmount)}`} />
          <DocFooter locked={locked}>
            <Button type="submit" variant="outline" formAction={(fd) => submitThen(createMaterialIssueDraft, fd)} disabled={locked || badLines}>
              {doc ? "Lưu" : "Tạo"}
            </Button>
            <Button type="submit" variant="secondary" formAction={(fd) => submitThen(confirmMaterialIssue, fd)} disabled={locked || badLines}>
              Đã nhập hàng
            </Button>
          </DocFooter>
        </div>
      </form>
    </DocDialog>
  );
}
