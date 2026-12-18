"use client";

import { CreateButton } from "@/components/dashboard/CreateButton";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, StaticField } from "@/components/dashboard/Field";
import { Thumb } from "@/components/dashboard/Thumb";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { CountSheet, DocDialog, DocFooter, type CountLine } from "@/components/dashboard/doc-form";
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
export function StocktakeFormDialog({ pickItems }: { pickItems: PickItem[] }) {
  // NPL chỉ vào phiếu khi được tick ở tab "Chưa kiểm" (xem CountSheet).
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<CountLine[]>([]);
  // Số đếm để trống = chưa kiểm; có số thì phải ≥ 0 (server cũng chặn).
  const badCount = lines.some((l) => l.counted_qty !== "" && !(Number(l.counted_qty) >= 0));

  // Server action chạy xong không tự đóng modal, mà React lại reset các input
  // không kiểm soát trong khi state `lines` vẫn còn — bấm nhầm lần nữa là ra
  // phiếu trùng. Đóng và dọn state ngay sau khi action trả về.
  const submitThen = makeSubmitThen(setOpen, () => setLines([]));

  const itemByKey = new Map(pickItems.map((p) => [p.key, p]));
  const lineData = lines.map((l) => {
    const item = itemByKey.get(l.key)!;
    return { material_id: item.material_id, material_variant_id: item.material_variant_id, system_qty: item.stock, counted_qty: l.counted_qty, note: l.note };
  });

  return (
    <DocDialog open={open} onOpenChange={setOpen} trigger={<CreateButton label="+ Tạo phiếu kiểm" />} title="Tạo phiếu kiểm NPL">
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
          <CountSheet
            lines={lines}
            setLines={setLines}
            items={pickItems}
            placeholder="Nhập tên nguyên phụ liệu"
            poolCols={[
              { head: "Mã NPL", className: "whitespace-nowrap font-medium text-primary", cell: (p) => p.materialCode },
              { head: "Tên nguyên phụ liệu", className: "whitespace-nowrap", cell: (p) => p.materialName },
              { head: "Mã mẫu NPL", className: "whitespace-nowrap", cell: (p) => p.code },
              { head: "Thuộc tính", className: "text-muted-foreground", cell: (p) => p.attributes || "—" },
              { head: "Tồn kho", right: true, className: "whitespace-nowrap", cell: (p) => `${num(p.stock)} ${p.unit}` },
            ]}
            leadCols={[
              {
                head: "Mã mẫu NPL / Thuộc tính",
                className: "whitespace-nowrap",
                cell: ({ item }) => (
                  <>
                    <div className="font-medium text-primary">{item.code}</div>
                    <div className="text-xs text-muted-foreground">{item.attributes || "—"}</div>
                  </>
                ),
              },
              {
                head: "Tên nguyên phụ liệu / Mã NPL",
                className: "whitespace-nowrap",
                cell: ({ item }) => (
                  <>
                    <div>{item.materialName}</div>
                    <div className="text-xs text-muted-foreground">{item.materialCode}</div>
                  </>
                ),
              },
              { head: "Hình ảnh", cell: ({ item }) => <Thumb src={item.imageUrl} alt={item.materialName} /> },
            ]}
          />
          <DocFooter hint={lines.length === 0 && "Chọn nguyên phụ liệu ở tab “Chưa kiểm” để đưa vào phiếu."}>
            <Button type="submit" variant="secondary" formAction={(fd) => submitThen(saveStocktakeInProgress, fd)} disabled={lines.length === 0 || badCount}>
              Đang kiểm hàng
            </Button>
            <Button type="submit" variant="outline" formAction={(fd) => submitThen(finalizeStocktake, fd)} disabled={lines.length === 0 || badCount}>
              Lưu
            </Button>
          </DocFooter>
        </div>
      </form>
    </DocDialog>
  );
}
