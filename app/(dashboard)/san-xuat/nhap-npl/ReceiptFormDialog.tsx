"use client";

import { CreateButton } from "@/components/dashboard/CreateButton";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/dashboard/Field";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { DocDialog, DocFooter, LineSummary, LineTable, PickSelect, PickerBar, TotalRow, useLines, type Col } from "@/components/dashboard/doc-form";
import { vnd, num } from "@/lib/format";
import { isoToVnLocal } from "@/lib/utils";
import { createMaterialReceiptDraft, confirmMaterialReceipt } from "./actions";

type Supplier = { id: string; name: string };
type Warehouse = { id: string; name: string };
type PickItem = { key: string; material_id: string; material_variant_id: string | null; label: string; code: string; unit: string };
type Line = { key: string; material_id: string; material_variant_id: string | null; name: string; code: string; unit: string; unit_cost: string; quantity: string; note: string };

// Không có `doc` = nút "Tạo phiếu nhập"; có `doc` = bấm vào dòng ở bảng để
// sửa, `children` là <tr> làm trigger.
export function ReceiptFormDialog({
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
  // Badge trạng thái do trang dựng sẵn (nhãn/màu nằm ở page.tsx) — mở phiếu ra
  // là biết ngay còn sửa được hay đã chốt.
  status?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const pickByKey = new Map(pickItems.map((p) => [`${p.material_id}-${p.material_variant_id ?? ""}`, p]));
  // NPL bị xoá khỏi danh mục thì dòng cũ không dựng lại được — bỏ qua thay vì
  // ném lỗi lúc render.
  const docLines: Line[] = (doc?.lines ?? [])
    .filter((l: any) => pickByKey.has(`${l.material_id}-${l.material_variant_id ?? ""}`))
    .map((l: any, i: any) => {
      const p = pickByKey.get(`${l.material_id}-${l.material_variant_id ?? ""}`)!;
      return {
        key: `${p.key}-${i}`,
        material_id: l.material_id,
        material_variant_id: l.material_variant_id ?? null,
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
  const { lines, setLines, updateLine, removeLine, totalQty, badLines } = useLines<Line>(docLines);
  const [kind, setKind] = useState<"phieu_chi" | "dieu_chinh">(doc?.kind ?? "dieu_chinh");

  // Server action chạy xong không tự đóng modal, mà React lại reset các input
  // không kiểm soát trong khi state `lines` vẫn còn — bấm nhầm lần nữa là ra
  // phiếu trùng. Đóng và dọn state ngay sau khi action trả về. Sửa phiếu cũ
  // thì giữ nguyên, chỉ đóng.
  const submitThen = doc ? makeSubmitThen(setOpen) : makeSubmitThen(setOpen, () => setLines([]));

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

  const totalAmount = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unit_cost) || 0), 0);

  const cols: Col<Line>[] = [
    { head: "Mã mẫu / Thuộc tính", className: "whitespace-nowrap font-medium text-primary", cell: (l) => l.code },
    { head: "Nguyên phụ liệu / Mã NPL", className: "whitespace-nowrap", cell: (l) => l.name },
    { head: "Đơn vị", className: "whitespace-nowrap text-muted-foreground", cell: (l) => l.unit },
    { head: "Ghi chú", cell: (l, i) => <Input className="h-8 w-32" value={l.note} onChange={(e) => updateLine(i, { note: e.target.value })} /> },
    { head: "Giá nhập", cell: (l, i) => <MoneyInput className="w-28" value={Number(l.unit_cost) || 0} onChange={(n) => updateLine(i, { unit_cost: String(n) })} /> },
    { head: "Số lượng", cell: (l, i) => <Input type="number" className="h-8 w-20" value={l.quantity} onChange={(e) => updateLine(i, { quantity: e.target.value })} /> },
    { head: "Thành tiền", className: "whitespace-nowrap font-medium", cell: (l) => vnd((Number(l.quantity) || 0) * (Number(l.unit_cost) || 0)) },
  ];

  return (
    <DocDialog
      open={open}
      onOpenChange={setOpen}
      trigger={children ?? <CreateButton label="+ Tạo phiếu nhập" />}
      title="Thông tin chi tiết phiếu nhập"
      code={doc?.code}
      status={status}
    >
      <form className="grid max-h-[calc(90vh-64px)] grid-cols-1 md:grid-cols-[320px_1fr]">
        <input type="hidden" name="lines" value={JSON.stringify(lines)} />
        {doc?.id && <input type="hidden" name="id" value={doc.id} />}

        <div className="space-y-4 overflow-y-auto border-r p-4">
          <h4 className="text-sm font-semibold">Thông tin</h4>
          <Field label="Kho chứa hàng:">
            <PickSelect name="warehouse_id" options={warehouses} defaultValue={doc?.warehouse_id ?? warehouses[0]?.id} placeholder="Chọn kho" />
          </Field>
          <Field label="Nhà cung cấp:">
            <PickSelect name="supplier_id" options={suppliers} defaultValue={doc?.supplier_id ?? undefined} placeholder="Chọn nhà cung cấp" />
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

            <Field label="Ngày tạo phiếu:">
              <Input name="created_at" type="datetime-local" defaultValue={isoToVnLocal(doc?.created_at)} />
            </Field>
            <Field label="Ngày về dự kiến:">
              <Input name="expected_at" type="datetime-local" defaultValue={isoToVnLocal(doc?.expected_at)} />
            </Field>
            <Field label="Phí vận chuyển:">
              <MoneyInput name="shipping_fee" defaultValue={Number(doc?.shipping_fee ?? 0)} />
            </Field>
            <Field label="Chiết khấu:">
              <MoneyInput name="discount" defaultValue={Number(doc?.discount ?? 0)} />
            </Field>
            <Field label="Ghi chú:">
              <Textarea name="note" placeholder="Ghi chú" defaultValue={doc?.note ?? ""} />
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
          <PickerBar tabs={["Nguyên phụ liệu", "Định mức NPL"]} items={pickItems} label={(p) => p.label} onPick={addLine} placeholder="Nhập tên nguyên phụ liệu" />
          <div className="flex-1 overflow-auto">
            <LineTable
              cols={cols}
              rows={lines}
              // Cùng 1 hàng có thể vào 2 dòng (2 lô khác giá) nên key phải kèm vị trí.
              rowKey={(l, i) => `${l.key}-${i}`}
              onRemove={(_, i) => removeLine(i)}
              foot={
                lines.length > 0 && <TotalRow qty={totalQty} amount={totalAmount} />
              }
            />
          </div>
          <LineSummary count={lines.length} qty={totalQty} total={`Tổng tiền nhập: ${vnd(totalAmount)}`} />
          <DocFooter locked={locked}>
            <Button type="submit" variant="outline" formAction={(fd) => submitThen(createMaterialReceiptDraft, fd)} disabled={locked || badLines}>
              {doc ? "Lưu" : "Tạo"}
            </Button>
            <Button type="submit" formAction={(fd) => submitThen(confirmMaterialReceipt, fd)} disabled={locked || badLines}>
              Đã xác nhận
            </Button>
          </DocFooter>
        </div>
      </form>
    </DocDialog>
  );
}
