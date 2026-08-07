"use client";

import { useState } from "react";
import { HelpCircle, Inbox, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/dashboard/Field";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import { Thumb } from "@/components/dashboard/Thumb";
import { createMaterial, updateMaterial } from "./actions";

type Supplier = { id: string; name: string };
type AttributeRow = { name: string; value: string };
type VariantRow = {
  id?: string;
  code: string;
  barcode: string;
  cost_price: string;
  sale_price: string;
  image_url: string;
};

export type MaterialEdit = {
  id: string;
  code: string;
  name: string;
  unit: string;
  category: string | null;
  material_type: string | null;
  supplier_id: string | null;
  note: string | null;
  image_url: string | null;
  low_stock_alert: boolean;
  low_stock_threshold: number;
  attributes: AttributeRow[];
  variants: VariantRow[];
};

const EMPTY_VARIANT: Omit<VariantRow, "code"> = { barcode: "", cost_price: "", sale_price: "", image_url: "" };

export function MaterialFormDialog({
  categories,
  materialTypes,
  suppliers,
  material,
  trigger,
}: {
  categories: string[];
  materialTypes: string[];
  suppliers: Supplier[];
  material?: MaterialEdit;
  trigger?: React.ReactNode;
}) {
  const [code, setCode] = useState(material?.code ?? "");
  const [lowStockAlert, setLowStockAlert] = useState(material?.low_stock_alert ?? false);
  const [attributes, setAttributes] = useState<AttributeRow[]>(material?.attributes ?? []);
  // NPL cũ chưa có bản ghi mẫu mã nào thì mở form ra là có sẵn 1 dòng lấy mã NPL.
  const [variants, setVariants] = useState<VariantRow[]>(
    material ? (material.variants.length ? material.variants : [{ code: material.code, ...EMPTY_VARIANT }]) : []
  );
  // Mã mẫu có sẵn thì giữ nguyên, không để chế độ tự sinh ghi đè.
  const [autoCode, setAutoCode] = useState(!material);
  const [open, setOpen] = useState(false);

  const formId = `material-form-${material?.id ?? "new"}`;
  const baseCode = code.trim() || "NPL";
  const variantRows = variants.map((v, i) => ({
    ...v,
    code: autoCode ? (i === 0 ? baseCode : `${baseCode}-${i + 1}`) : v.code,
  }));

  function addVariant() {
    setVariants((rows) => [...rows, { code: "", ...EMPTY_VARIANT }]);
  }

  function updateVariant(index: number, patch: Partial<VariantRow>) {
    setVariants((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next && !material && variants.length === 0) addVariant();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? <Button>+ Tạo nguyên phụ liệu</Button>}
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-5xl overflow-y-auto bg-muted sm:max-w-5xl">
        <DialogHeader>
          <div className="flex items-center justify-between pr-10">
            <DialogTitle>Thiết lập nguyên phụ liệu</DialogTitle>
            <Button type="submit" form={formId} size="sm">
              {material ? "Lưu" : "Tạo"}
            </Button>
          </div>
        </DialogHeader>

        <form
          id={formId}
          action={async (fd) => {
            await (material ? updateMaterial : createMaterial)(fd);
            setOpen(false);
          }}
          className="space-y-4"
        >
          {material && <input type="hidden" name="id" value={material.id} />}
          {/* Bỏ ô nhập ảnh NPL (Pancake không có) nhưng vẫn gửi lại giá trị cũ,
              không thì mỗi lần Lưu là xoá mất ảnh đang có. */}
          <input type="hidden" name="image_url" value={material?.image_url ?? ""} />
          <input type="hidden" name="attributes" value={JSON.stringify(attributes)} />
          <input type="hidden" name="variants" value={JSON.stringify(variantRows)} />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="h-fit space-y-4 rounded-xl border bg-card p-4">
              <Field label="Mã nguyên phụ liệu">
                <Input name="code" placeholder="Nhập mã" required value={code} onChange={(e) => setCode(e.target.value)} />
              </Field>
              <Field label="Tên nguyên phụ liệu">
                <Input name="name" placeholder="Nhập tên" required defaultValue={material?.name} />
              </Field>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-1 text-muted-foreground">
                  Cảnh báo hết hàng theo sản phẩm
                  <span title="Cảnh báo khi tồn kho chạm ngưỡng đặt ra">
                    <HelpCircle className="size-3.5" />
                  </span>
                </span>
                <Switch
                  name="low_stock_alert"
                  checked={lowStockAlert}
                  onChange={(e) => setLowStockAlert(e.target.checked)}
                />
              </div>
              <Field label="Giới hạn số lượng để cảnh báo sắp hết hàng">
                <Input
                  name="low_stock_threshold"
                  type="number"
                  defaultValue={material?.low_stock_threshold ?? 0}
                  disabled={!lowStockAlert}
                />
              </Field>
              <Field label="Đơn vị">
                <Input name="unit" placeholder="Nhập đơn vị tính" required defaultValue={material?.unit} />
              </Field>
            </div>

            <div className="h-fit space-y-4 rounded-xl border bg-card p-4">
              <Field label="Danh mục">
                <Select name="category" defaultValue={material?.category ?? undefined}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Chọn danh mục nguyên phụ liệu" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Chất liệu">
                <Select name="material_type" defaultValue={material?.material_type ?? undefined}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Chất liệu" />
                  </SelectTrigger>
                  <SelectContent>
                    {materialTypes.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Nhà cung cấp">
                <Select name="supplier_id" defaultValue={material?.supplier_id ?? undefined}>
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
              <Field label="Ghi chú">
                <Textarea name="note" placeholder="Ghi chú nguyên phụ liệu" defaultValue={material?.note ?? ""} />
              </Field>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold">Thuộc tính</h4>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAttributes((a) => [...a, { name: "", value: "" }])}
              >
                <Plus className="size-3.5" /> Thêm thuộc tính
              </Button>
            </div>
            {attributes.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">
                <Inbox className="size-8 text-muted-foreground/50" />
                Trống
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 text-left whitespace-nowrap">
                      <th className="px-3 py-2 font-medium">Thuộc tính</th>
                      <th className="px-3 py-2 font-medium">Giá trị</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {attributes.map((a, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="px-3 py-2">
                          <Input
                            className="h-8"
                            placeholder="Tên thuộc tính"
                            value={a.name}
                            onChange={(e) =>
                              setAttributes((rows) => rows.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)))
                            }
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            className="h-8"
                            placeholder="Giá trị"
                            value={a.value}
                            onChange={(e) =>
                              setAttributes((rows) => rows.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)))
                            }
                          />
                        </td>
                        <td className="px-2 py-2">
                          <button
                            type="button"
                            onClick={() => setAttributes((rows) => rows.filter((_, j) => j !== i))}
                            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-48">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/50" />
                <Input disabled placeholder="Nhập mã mẫu mã" className="pl-8" />
              </div>
              <Button type="button" variant="outline" disabled>
                <RefreshCw className="size-3.5" /> Đồng bộ
              </Button>
              <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <input type="checkbox" checked={autoCode} onChange={(e) => setAutoCode(e.target.checked)} />
                Tự động tạo mã mẫu
              </label>
              <Button type="button" size="sm" onClick={addVariant} className="ml-auto">
                <Plus className="size-3.5" /> Thêm mẫu mã NPL
              </Button>
            </div>

            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-left whitespace-nowrap">
                    <th className="px-3 py-2 font-medium">Hình ảnh</th>
                    <th className="px-3 py-2 font-medium">Mã mẫu</th>
                    <th className="px-3 py-2 font-medium">Mã vạch</th>
                    <th className="px-3 py-2 font-medium">Giá nhập cuối</th>
                    <th className="px-3 py-2 font-medium">Giá bán</th>
                    <th className="px-3 py-2 font-medium">Thuộc tính</th>
                    <th className="px-3 py-2 font-medium text-right">Tổng số lượng</th>
                    <th className="px-3 py-2 font-medium text-right">Tồn kho</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {variantRows.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                        Chưa có mẫu mã
                      </td>
                    </tr>
                  )}
                  {variantRows.map((v, i) => (
                    <tr key={i} className="border-b last:border-0">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <Thumb src={v.image_url} />
                          <Input
                            className="h-8 w-36"
                            placeholder="URL ảnh"
                            value={v.image_url}
                            onChange={(e) => updateVariant(i, { image_url: e.target.value })}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          className="h-8 w-32"
                          value={v.code}
                          disabled={autoCode}
                          onChange={(e) => updateVariant(i, { code: e.target.value })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          className="h-8 w-28"
                          value={v.barcode}
                          onChange={(e) => updateVariant(i, { barcode: e.target.value })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <MoneyInput
                          className="w-28"
                          value={Number(v.cost_price) || 0}
                          onChange={(n) => updateVariant(i, { cost_price: String(n) })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <MoneyInput
                          className="w-28"
                          value={Number(v.sale_price) || 0}
                          onChange={(n) => updateVariant(i, { sale_price: String(n) })}
                        />
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">—</td>
                      <td className="px-3 py-2 text-right text-muted-foreground">0</td>
                      <td className="px-3 py-2 text-right text-muted-foreground">0</td>
                      <td className="px-2 py-2">
                        {variantRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setVariants((rows) => rows.filter((_, j) => j !== i))}
                            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
