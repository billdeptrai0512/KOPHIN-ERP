"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { isoToVnLocal } from "@/lib/utils";
import { Field, StaticField } from "@/components/dashboard/Field";
import { Thumb } from "@/components/dashboard/Thumb";
import { makeSubmitThen } from "@/components/dashboard/submitThen";
import { CountSheet, DocDialog, DocFooter, type CountLine } from "@/components/dashboard/doc-form";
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
  const docLines: CountLine[] = (doc?.lines ?? [])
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
  // Sản phẩm chỉ vào phiếu khi được tick ở tab "Chưa kiểm" (xem CountSheet).
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<CountLine[]>(docLines);
  // Số đếm để trống = chưa kiểm; có số thì phải ≥ 0 (server cũng chặn).
  const badCount = lines.some((l) => l.counted_qty !== "" && !(Number(l.counted_qty) >= 0));
  // "Kiểm kho theo": thu hẹp danh sách "Chưa kiểm" để khỏi phải lọc tay khi
  // xưởng chỉ kiểm một danh mục / một nhà cung cấp.
  const [scopeKind, setScopeKind] = useState("");
  const [scopeValue, setScopeValue] = useState("");

  const inScope = (p: PickItem) => {
    if (!scopeKind || !scopeValue) return true;
    return scopeKind === "danh-muc" ? p.category === scopeValue : p.supplierId === scopeValue;
  };
  const lineData = lines.map((l) => {
    const item = itemByKey.get(l.key)!;
    return { product_id: item.product_id, system_qty: item.stock, counted_qty: l.counted_qty, note: l.note };
  });

  // Dialog phải là controlled: server action chạy xong không tự đóng modal, mà
  // React lại reset các input không kiểm soát (Ghi chú, "Kiểm hàng lúc") trong
  // khi state `lines` vẫn còn — bấm nhầm lần nữa là ra phiếu trùng.
  // Sửa phiếu cũ thì giữ nguyên dòng đã nhập, chỉ đóng modal — dọn sạch chỉ
  // đúng với form tạo mới.
  const submitThen = doc
    ? makeSubmitThen(setOpen)
    : makeSubmitThen(setOpen, () => setLines([]), () => setScopeKind(""), () => setScopeValue(""));

  return (
    <DocDialog
      open={open}
      onOpenChange={setOpen}
      trigger={children ?? <Button>+ Tạo phiếu kiểm</Button>}
      title="Phiếu kiểm hàng"
      code={doc?.code}
      status={status}
    >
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
          <CountSheet
            lines={lines}
            setLines={setLines}
            items={pickItems}
            inScope={inScope}
            placeholder="Nhập mã, tên sản phẩm"
            poolCols={[
              { head: "Mã SP", className: "whitespace-nowrap font-medium text-primary", cell: (p) => p.code },
              { head: "Sản phẩm", className: "whitespace-nowrap", cell: (p) => p.name },
              { head: "Danh mục", className: "text-muted-foreground", cell: (p) => p.category || "—" },
              { head: "Tồn kho", right: true, className: "whitespace-nowrap", cell: (p) => `${num(p.stock)} ${p.unit}` },
            ]}
            leadCols={[
              {
                head: "Sản phẩm / Mã SP",
                className: "whitespace-nowrap",
                cell: ({ item }) => (
                  <>
                    <div>{item.name}</div>
                    <div className="text-xs text-muted-foreground">{item.code}</div>
                  </>
                ),
              },
              { head: "Hình ảnh", cell: ({ item }) => <Thumb src={item.imageUrl} alt={item.name} /> },
            ]}
            tailCols={[
              {
                head: "Lô HSD",
                className: "text-xs text-muted-foreground",
                // Sản phẩm nhiều lô thì chuỗi mã dài — cắt bớt, xem đủ ở tooltip.
                cell: ({ item }) => (
                  <div className="max-w-48 truncate" title={item.lots.join(", ")}>
                    {item.lots.join(", ") || "—"}
                  </div>
                ),
              },
            ]}
          />
          <DocFooter barcode locked={locked} hint={!locked && lines.length === 0 && "Chọn sản phẩm ở tab “Chưa kiểm” để đưa vào phiếu."}>
            <Button type="submit" variant="secondary" formAction={(fd) => submitThen(saveStocktakeInProgress, fd)} disabled={locked || lines.length === 0 || badCount}>
              Đang kiểm hàng
            </Button>
            <Button type="submit" formAction={(fd) => submitThen(finalizeStocktake, fd)} disabled={locked || lines.length === 0 || badCount}>
              {doc ? "Đã kiểm hàng" : "Tạo"}
            </Button>
          </DocFooter>
        </div>
      </form>
    </DocDialog>
  );
}
