"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { TagInput } from "@/components/ui/tag-input";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createProduct } from "./actions";

type Supplier = { id: string; name: string };

type UnitRow = { unit_name: string; conversion_factor: string };
type AttributeRow = { name: string; valuesRaw: string };
type VariantEdits = Record<
  string,
  { barcode: string; cost_price: string; sale_price: string; weight_g: string; length_cm: string; width_cm: string; height_cm: string }
>;

function slugifyVN(value: string): string {
  return value
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "");
}

const EMPTY_VARIANT_EDIT: VariantEdits[string] = {
  barcode: "",
  cost_price: "",
  sale_price: "",
  weight_g: "",
  length_cm: "",
  width_cm: "",
  height_cm: "",
};

function cartesian(attrs: { name: string; values: string[] }[]): { name: string; value: string }[][] {
  return attrs.reduce<{ name: string; value: string }[][]>(
    (acc, attr) => acc.flatMap((combo) => attr.values.map((value) => [...combo, { name: attr.name, value }])),
    [[]]
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function ToggleRow({
  name,
  label,
  defaultChecked,
  extra,
}: {
  name: string;
  label: string;
  defaultChecked?: boolean;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        {extra}
        <Switch name={name} defaultChecked={defaultChecked} />
      </div>
    </div>
  );
}

export function ProductFormDialog({ suppliers }: { suppliers: Supplier[] }) {
  const [code, setCode] = useState("");
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [attributes, setAttributes] = useState<AttributeRow[]>([]);
  const [variantEdits, setVariantEdits] = useState<VariantEdits>({});

  const parsedAttrs = attributes
    .filter((a) => a.name.trim())
    .map((a) => ({
      name: a.name.trim(),
      values: a.valuesRaw
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
    }))
    .filter((a) => a.values.length > 0);

  const combos = parsedAttrs.length ? cartesian(parsedAttrs) : [];
  const baseCode = code.trim() || "SP";
  const variantRows = combos.map((combo) => {
    const variantCode = `${baseCode}-${combo.map((c) => slugifyVN(c.value)).join("-")}`;
    const attribute_values = Object.fromEntries(combo.map((c) => [c.name, c.value]));
    const edit = variantEdits[variantCode] ?? EMPTY_VARIANT_EDIT;
    return { code: variantCode, attribute_values, ...edit };
  });

  function updateVariant(variantCode: string, patch: Partial<VariantEdits[string]>) {
    setVariantEdits((prev) => ({
      ...prev,
      [variantCode]: {
        ...EMPTY_VARIANT_EDIT,
        ...prev[variantCode],
        ...patch,
      },
    }));
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Tạo sản phẩm</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-6xl overflow-y-auto sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>Thiết lập Sản phẩm</DialogTitle>
        </DialogHeader>
        <form action={createProduct} className="space-y-5">
          <input type="hidden" name="units" value={JSON.stringify(units)} />
          <input type="hidden" name="variants" value={JSON.stringify(variantRows)} />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Mã sản phẩm *">
                  <Input name="code" placeholder="Mã sản phẩm" required value={code} onChange={(e) => setCode(e.target.value)} />
                </Field>
                <Field label="Keyword">
                  <Input name="keyword" placeholder="Keyword" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tên sản phẩm *">
                  <Input name="name" placeholder="Tên sản phẩm" required />
                </Field>
                <Field label="Loại hình sản phẩm">
                  <Select name="product_type" defaultValue="san_pham">
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="san_pham">Sản phẩm</SelectItem>
                      <SelectItem value="dich_vu">Dịch vụ</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Đơn vị *">
                  <Input name="unit" placeholder="kg" required />
                </Field>
                <Field label="Giá bán">
                  <Input name="sale_price" type="number" placeholder="Giá bán" />
                </Field>
              </div>
              <Field label="Mô tả">
                <Textarea name="description" placeholder="Nhập mô tả" />
              </Field>
              <Field label="Ghi chú nội bộ">
                <Textarea name="internal_note" placeholder="Nhập ghi chú" />
              </Field>
            </div>

            <div className="space-y-4">
              <Field label="Danh mục">
                <Input name="category" placeholder="Danh mục sản phẩm" />
              </Field>
              <Field label="Thẻ">
                <TagInput name="tags" placeholder="Thêm thẻ..." />
              </Field>
              <Field label="Kho thao tác">
                <div className="flex h-8 items-center rounded-lg border bg-muted px-2.5 text-sm text-muted-foreground/50">
                  Tất cả kho
                </div>
              </Field>
              <Field label="Nhà cung cấp">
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
              <Field label="Link nhập hàng">
                <Input name="purchase_link" placeholder="Enter để thêm link sản phẩm" />
              </Field>
              <Field label="SP tặng kèm">
                <Input disabled placeholder="Nhập mã, tên sản phẩm hoặc Barcode" />
              </Field>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold">Đơn vị tính - quy đổi</h4>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setUnits((u) => [...u, { unit_name: "", conversion_factor: "" }])}
              >
                + Thêm đơn vị quy đổi
              </Button>
            </div>
            {units.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có đơn vị quy đổi nào.</p>
            ) : (
              <div className="space-y-2">
                {units.map((u, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input
                      placeholder="Tên đơn vị (vd: Gói 500g)"
                      value={u.unit_name}
                      onChange={(e) =>
                        setUnits((rows) => rows.map((r, j) => (j === i ? { ...r, unit_name: e.target.value } : r)))
                      }
                    />
                    <span className="shrink-0 text-sm text-muted-foreground">=</span>
                    <Input
                      type="number"
                      placeholder="0.5"
                      value={u.conversion_factor}
                      onChange={(e) =>
                        setUnits((rows) =>
                          rows.map((r, j) => (j === i ? { ...r, conversion_factor: e.target.value } : r))
                        )
                      }
                    />
                    <span className="w-16 shrink-0 text-sm text-muted-foreground">{code ? "đơn vị gốc" : ""}</span>
                    <button
                      type="button"
                      onClick={() => setUnits((rows) => rows.filter((_, j) => j !== i))}
                      className="shrink-0 rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-xl border p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <ToggleRow name="charge_by_weight" label="Tính tiền theo cân nặng" />
              <ToggleRow name="allow_negative_stock" label="Cho phép bán tồn kho âm" defaultChecked />
              <ToggleRow name="hide_name_on_print" label="Che tên sản phẩm khi in" />
              <ToggleRow name="hide_on_order_print" label="Không in sản phẩm khi in đơn" />
              <ToggleRow
                name="low_stock_alert"
                label="Cảnh báo hết hàng theo sản phẩm"
                defaultChecked
                extra={<Input name="low_stock_threshold" type="number" defaultValue={0} className="h-7 w-16 px-1.5 text-right" />}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold">Thuộc tính sản phẩm</h4>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAttributes((a) => [...a, { name: "", valuesRaw: "" }])}
              >
                <Plus className="size-3.5" /> Thêm thuộc tính
              </Button>
            </div>
            {attributes.length > 0 && (
              <div className="space-y-2">
                {attributes.map((a, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input
                      placeholder="Tên thuộc tính (vd: Khối lượng)"
                      value={a.name}
                      onChange={(e) =>
                        setAttributes((rows) => rows.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)))
                      }
                      className="w-48 shrink-0"
                    />
                    <Input
                      placeholder="Giá trị, cách nhau bởi dấu phẩy (vd: 1000g, 500g)"
                      value={a.valuesRaw}
                      onChange={(e) =>
                        setAttributes((rows) => rows.map((r, j) => (j === i ? { ...r, valuesRaw: e.target.value } : r)))
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setAttributes((rows) => rows.filter((_, j) => j !== i))}
                      className="shrink-0 rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {variantRows.length > 0 && (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 text-left">
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Mã mẫu</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Thuộc tính</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Mã vạch</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Giá nhập</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Giá bán</th>
                      <th className="whitespace-nowrap px-3 py-2 font-medium">Trọng lượng (g)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variantRows.map((v) => (
                      <tr key={v.code} className="border-b last:border-0">
                        <td className="whitespace-nowrap px-3 py-2 font-medium text-primary">{v.code}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                          {Object.values(v.attribute_values).join(" / ")}
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            className="h-7 w-28"
                            value={v.barcode}
                            onChange={(e) => updateVariant(v.code, { barcode: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            className="h-7 w-24"
                            value={v.cost_price}
                            onChange={(e) => updateVariant(v.code, { cost_price: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            className="h-7 w-24"
                            value={v.sale_price}
                            onChange={(e) => updateVariant(v.code, { sale_price: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            className="h-7 w-20"
                            value={v.weight_g}
                            onChange={(e) => updateVariant(v.code, { weight_g: e.target.value })}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Hủy
              </Button>
            </DialogClose>
            <Button type="submit">Tạo sản phẩm</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
