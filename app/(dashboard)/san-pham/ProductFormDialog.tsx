"use client";

import { useState } from "react";
import { ImageField } from "@/components/dashboard/ImageField";
import { Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/toast";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/dashboard/MoneyInput";
import { Textarea } from "@/components/ui/textarea";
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
import { createProduct, updateProduct } from "./actions";
import { Field } from "@/components/dashboard/Field";

type Supplier = { id: string; name: string };

type UnitRow = { unit_name: string; conversion_factor: string };
type AttributeRow = { name: string; valuesRaw: string };
type VariantEdit = {
  id?: string;
  barcode: string;
  cost_price: string;
  sale_price: string;
  weight_g: string;
  length_cm: string;
  width_cm: string;
  height_cm: string;
  image_url: string;
};
type VariantEdits = Record<string, VariantEdit>;

export type ProductVariantEdit = {
  id: string;
  code: string;
  attribute_values: Record<string, string>;
  barcode: string;
  cost_price: string;
  sale_price: string;
  weight_g: string;
  image_url: string;
};

export type ProductEdit = {
  id: string;
  code: string;
  name: string;
  unit: string;
  sale_price: string;
  keyword: string;
  product_type: string;
  description: string;
  internal_note: string;
  category: string;
  material: string;
  tags: string[];
  supplier_id: string | null;
  purchase_link: string;
  image_url: string;
  video_url: string;
  charge_by_weight: boolean;
  allow_negative_stock: boolean;
  hide_name_on_print: boolean;
  hide_on_order_print: boolean;
  low_stock_alert: boolean;
  low_stock_threshold: number;
  units: UnitRow[];
  bom: { material_id: string; qty_per_unit: string }[];
  variants: ProductVariantEdit[];
};

function slugifyVN(value: string): string {
  return value
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "");
}

const EMPTY_VARIANT_EDIT: VariantEdit = {
  barcode: "",
  cost_price: "",
  sale_price: "",
  weight_g: "",
  length_cm: "",
  width_cm: "",
  height_cm: "",
  image_url: "",
};

function cartesian(attrs: { name: string; values: string[] }[]): { name: string; value: string }[][] {
  return attrs.reduce<{ name: string; value: string }[][]>(
    (acc, attr) => acc.flatMap((combo) => attr.values.map((value) => [...combo, { name: attr.name, value }])),
    [[]]
  );
}

// Mẫu mã của sản phẩm được sinh từ tổ hợp thuộc tính (giống Pancake: gõ thuộc
// tính là bảng mẫu mã tự đầy). Mở lại sản phẩm cũ thì phải đi ngược: gom
// attribute_values của các mẫu mã đã lưu về đúng danh sách thuộc tính ban đầu,
// giữ nguyên thứ tự khoá và thứ tự giá trị để tổ hợp sinh lại ra đúng mã cũ.
function attributesFromVariants(variants: ProductVariantEdit[]): AttributeRow[] {
  const byName = new Map<string, string[]>();
  for (const v of variants) {
    for (const [name, value] of Object.entries(v.attribute_values ?? {})) {
      const values = byName.get(name) ?? [];
      if (!values.includes(value)) values.push(value);
      byName.set(name, values);
    }
  }
  return [...byName].map(([name, values]) => ({ name, valuesRaw: values.join(", ") }));
}

function editsFromVariants(variants: ProductVariantEdit[]): VariantEdits {
  return Object.fromEntries(
    variants.map((v) => [
      v.code,
      {
        ...EMPTY_VARIANT_EDIT,
        id: v.id,
        barcode: v.barcode,
        cost_price: v.cost_price,
        sale_price: v.sale_price,
        weight_g: v.weight_g,
        image_url: v.image_url,
      },
    ])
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

export function ProductFormDialog({
  suppliers,
  categories = [],
  materials = [],
  product,
  trigger,
}: {
  suppliers: Supplier[];
  categories?: string[];
  materials?: { id: string; name: string; unit: string }[];
  product?: ProductEdit;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(product?.code ?? "");
  const [units, setUnits] = useState<UnitRow[]>(product?.units ?? []);
  const [bom, setBom] = useState(product?.bom ?? []);
  const [attributes, setAttributes] = useState<AttributeRow[]>(
    product ? attributesFromVariants(product.variants) : []
  );
  const [variantEdits, setVariantEdits] = useState<VariantEdits>(
    product ? editsFromVariants(product.variants) : {}
  );

  const parsedAttrs = attributes
    .filter((a) => a.name.trim())
    .map((a) => ({
      name: a.name.trim(),
      values: [
        ...new Map(
          a.valuesRaw
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean)
            .map((v) => [v.toLowerCase(), v])
        ).values(),
      ],
    }))
    .filter((a) => a.values.length > 0);

  const baseCode = code.trim() || "SP";

  // Sản phẩm không có thuộc tính vẫn phải có đúng 1 mẫu mã (Pancake hiện dòng
  // "001"), nếu không tồn kho theo mẫu mã sẽ không có chỗ bám.
  const variantRows = parsedAttrs.length
    ? cartesian(parsedAttrs).map((combo) => {
        const variantCode = `${baseCode}-${combo.map((c) => slugifyVN(c.value)).join("-")}`;
        return {
          code: variantCode,
          attribute_values: Object.fromEntries(combo.map((c) => [c.name, c.value])),
          ...(variantEdits[variantCode] ?? EMPTY_VARIANT_EDIT),
        };
      })
    : [
        {
          code: baseCode,
          attribute_values: {} as Record<string, string>,
          ...(variantEdits[baseCode] ?? EMPTY_VARIANT_EDIT),
        },
      ];

  // Mã mẫu mã sinh từ giá trị đã bỏ dấu/ký tự lạ ("1 kg" và "1kg", "Đỏ" và "Do" ra cùng
  // mã) và product_variants.code là duy nhất: báo ngay thay vì để insert lỗi.
  const variantCodes = variantRows.map((v) => v.code);
  const variantError =
    new Set(variantCodes).size !== variantCodes.length
      ? "Có mẫu mã trùng mã sau khi bỏ dấu và ký tự đặc biệt — đổi lại giá trị thuộc tính cho khác nhau."
      : parsedAttrs.length && variantCodes.some((c) => c.endsWith("-") || c.includes("--"))
        ? "Có giá trị thuộc tính chỉ gồm ký tự đặc biệt nên không sinh được mã mẫu mã."
        : null;
  const unitError = units.some((u) => !u.unit_name.trim() || !(Number(u.conversion_factor) > 0))
    ? "Đơn vị quy đổi cần có tên và hệ số lớn hơn 0."
    : null;
  const formError = variantError ?? unitError;

  function resetForm() {
    setCode(product?.code ?? "");
    setUnits(product?.units ?? []);
    setBom(product?.bom ?? []);
    setAttributes(product ? attributesFromVariants(product.variants) : []);
    setVariantEdits(product ? editsFromVariants(product.variants) : {});
  }

  function updateVariant(variantCode: string, patch: Partial<VariantEdit>) {
    setVariantEdits((prev) => ({
      ...prev,
      [variantCode]: { ...EMPTY_VARIANT_EDIT, ...prev[variantCode], ...patch },
    }));
  }

  const formId = `product-form-${product?.id ?? "new"}`;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Đóng thì bỏ phần đang sửa dở, không để lần mở sau còn mã/định mức/mẫu mã cũ.
        if (!next) resetForm();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>{trigger ?? <Button>Tạo sản phẩm</Button>}</DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-6xl overflow-y-auto bg-muted sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>Thiết lập Sản phẩm</DialogTitle>
        </DialogHeader>
        <form
          id={formId}
          action={async (fd) => {
            const r = await (product ? updateProduct : createProduct)(fd);
            if (r.error) return toast("Không lưu được", r.error, "error");
            resetForm();
            setOpen(false);
          }}
          className="space-y-5"
        >
          {product && <input type="hidden" name="id" value={product.id} />}
          <input type="hidden" name="units" value={JSON.stringify(units)} />
          <input type="hidden" name="bom" value={JSON.stringify(bom.filter((b) => b.material_id && Number(b.qty_per_unit) > 0))} />
          <input type="hidden" name="variants" value={JSON.stringify(variantRows)} />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="h-fit space-y-4 rounded-xl border bg-card p-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Mã sản phẩm *">
                  <Input name="code" placeholder="Mã sản phẩm" required value={code} onChange={(e) => setCode(e.target.value)} />
                </Field>
                <Field label="Keyword">
                  <Input name="keyword" placeholder="Keyword" defaultValue={product?.keyword} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tên sản phẩm *">
                  <Input name="name" placeholder="Tên sản phẩm" required defaultValue={product?.name} />
                </Field>
                <Field label="Loại hình sản phẩm">
                  <Select name="product_type" defaultValue={product?.product_type ?? "san_pham"}>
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
                  <Input name="unit" placeholder="kg" required defaultValue={product?.unit} />
                </Field>
                <Field label="Giá bán">
                  <MoneyInput name="sale_price" defaultValue={Number(product?.sale_price) || 0} />
                </Field>
              </div>
              <Field label="Mô tả">
                <Textarea name="description" placeholder="Nhập mô tả" defaultValue={product?.description} />
              </Field>
              <Field label="Ghi chú nội bộ">
                <Textarea name="internal_note" placeholder="Nhập ghi chú" defaultValue={product?.internal_note} />
              </Field>
            </div>

            <div className="h-fit space-y-4 rounded-xl border bg-card p-4">
              <Field label="Danh mục">
                <Input name="category" placeholder="Danh mục sản phẩm" defaultValue={product?.category} list="product-categories" />
              </Field>
              <datalist id="product-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <Field label="Thẻ">
                <TagInput name="tags" placeholder="Thêm thẻ..." defaultValue={product?.tags} />
              </Field>
              <Field label="Kho thao tác">
                <div className="flex h-9 items-center rounded-md border bg-muted px-3 text-sm text-muted-foreground/50">
                  Tất cả kho
                </div>
              </Field>
              <Field label="Nhà cung cấp">
                <Select name="supplier_id" defaultValue={product?.supplier_id ?? undefined}>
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
                <Input name="purchase_link" placeholder="Enter để thêm link sản phẩm" defaultValue={product?.purchase_link} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Hình ảnh">
                  <ImageField name="image_url" defaultValue={product?.image_url} />
                </Field>
                <Field label="Video (URL)">
                  <Input name="video_url" placeholder="https://..." defaultValue={product?.video_url} />
                </Field>
              </div>
              <Field label="SP tặng kèm">
                <Input disabled placeholder="Nhập mã, tên sản phẩm hoặc Barcode" />
              </Field>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-card p-4">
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

          <div className="space-y-3 rounded-xl border bg-card p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <ToggleRow name="charge_by_weight" label="Tính tiền theo cân nặng" defaultChecked={product?.charge_by_weight} />
              <ToggleRow
                name="allow_negative_stock"
                label="Cho phép bán tồn kho âm"
                defaultChecked={product ? product.allow_negative_stock : true}
              />
              <ToggleRow name="hide_name_on_print" label="Che tên sản phẩm khi in" defaultChecked={product?.hide_name_on_print} />
              <ToggleRow
                name="hide_on_order_print"
                label="Không in sản phẩm khi in đơn"
                defaultChecked={product?.hide_on_order_print}
              />
              <ToggleRow
                name="low_stock_alert"
                label="Cảnh báo hết hàng theo sản phẩm"
                defaultChecked={product ? product.low_stock_alert : true}
                extra={
                  <Input
                    name="low_stock_threshold"
                    type="number"
                    defaultValue={product?.low_stock_threshold ?? 0}
                    className="h-7 w-16 px-1.5 text-right"
                  />
                }
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold">Định mức nguyên phụ liệu (cho 1 {product?.unit || "đơn vị"})</h4>
              <Button type="button" variant="outline" size="sm" onClick={() => setBom([...bom, { material_id: "", qty_per_unit: "" }])}>
                + Thêm NPL
              </Button>
            </div>
            {bom.length === 0 && <p className="text-sm text-muted-foreground">Chưa có định mức. Thêm NPL cấu thành sản phẩm.</p>}
            {bom.map((b, i) => (
              <div key={i} className="flex items-center gap-2">
                <select
                  value={b.material_id}
                  onChange={(e) => setBom(bom.map((r, j) => (j === i ? { ...r, material_id: e.target.value } : r)))}
                  className="h-9 min-w-0 flex-1 rounded-md border bg-card px-2 text-sm"
                  aria-label="Nguyên phụ liệu"
                >
                  <option value="">Chọn NPL</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id} disabled={bom.some((r, j) => j !== i && r.material_id === m.id)}>
                      {m.name} ({m.unit})
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={b.qty_per_unit}
                  onChange={(e) => setBom(bom.map((r, j) => (j === i ? { ...r, qty_per_unit: e.target.value } : r)))}
                  placeholder="Số lượng"
                  className="w-28"
                  aria-label="Số lượng NPL"
                />
                <Button type="button" variant="ghost" size="icon" aria-label="Xoá dòng" onClick={() => setBom(bom.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-xl border bg-card p-4">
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
          </div>

          <div className="space-y-3 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-48 flex-1">
                <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/50" />
                <Input disabled placeholder="Nhập mã mẫu mã" className="pl-8" />
              </div>
              {/* Mã mẫu luôn sinh từ mã sản phẩm + thuộc tính nên không sửa tay
                  được — đây là chỗ Pancake có thêm ô "Tự động tạo mã mẫu". */}
              <span className="text-sm text-muted-foreground">Mã mẫu sinh tự động từ thuộc tính</span>
            </div>

            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-left">
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Hình ảnh</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Mã mẫu</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Mã vạch</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Giá nhập cuối</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Giá bán</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Thuộc tính</th>
                    <th className="whitespace-nowrap px-3 py-2 font-medium">Trọng lượng (g)</th>
                  </tr>
                </thead>
                <tbody>
                  {variantRows.map((v) => (
                    <tr key={v.code} className="border-b last:border-0">
                      <td className="px-3 py-2">
                        <ImageField className="h-8 w-28" value={v.image_url} onChange={(url) => updateVariant(v.code, { image_url: url })} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-primary">{v.code}</td>
                      <td className="px-3 py-2">
                        <Input
                          className="h-8 w-28"
                          value={v.barcode}
                          onChange={(e) => updateVariant(v.code, { barcode: e.target.value })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <MoneyInput
                          className="w-28"
                          value={Number(v.cost_price) || 0}
                          onChange={(n) => updateVariant(v.code, { cost_price: String(n) })}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <MoneyInput
                          className="w-28"
                          value={Number(v.sale_price) || 0}
                          onChange={(n) => updateVariant(v.code, { sale_price: String(n) })}
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                        {Object.values(v.attribute_values).join(" / ") || "—"}
                      </td>
                      <td className="px-3 py-2">
                        <Input
                          type="number"
                          className="h-8 w-20"
                          value={v.weight_g}
                          onChange={(e) => updateVariant(v.code, { weight_g: e.target.value })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Hủy
              </Button>
            </DialogClose>
            {formError && <p className="mr-auto self-center text-sm text-destructive">{formError}</p>}
            <Button type="submit" disabled={!!formError}>{product ? "Lưu" : "Tạo sản phẩm"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
