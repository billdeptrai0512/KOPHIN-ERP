import Link from "next/link";
import { Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { DataTable } from "@/components/dashboard/DataTable";
import { deleteBomLine } from "./actions";
import { MaterialFormDialog } from "./MaterialFormDialog";
import { BomFormDialog } from "./BomFormDialog";

const TABS = [
  { key: "npl", label: "Nguyên phụ liệu" },
  { key: "dinh-muc", label: "Định mức" },
] as const;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab = "npl" } = await searchParams;
  const supabase = await createClient();

  const [materials, materialVariants, products, productVariants, boms, suppliers] = await Promise.all([
    supabase.from("materials").select("*, suppliers(name)").order("code"),
    supabase.from("material_variants").select("id, material_id, code"),
    supabase.from("products").select("id, code, name, unit").order("name"),
    supabase.from("product_variants").select("id, product_id, code").order("code"),
    supabase
      .from("boms")
      .select("id, qty_per_unit, products(code, name, unit), materials(code, name, unit)")
      .order("id"),
    supabase.from("suppliers").select("id, name").eq("type", "npl").order("name"),
  ]);

  const materialRows = materials.data ?? [];
  const categories = [...new Set(materialRows.map((m: any) => m.category).filter(Boolean))] as string[];
  const materialTypes = [...new Set(materialRows.map((m: any) => m.material_type).filter(Boolean))] as string[];

  const materialVariantsByMaterial = new Map<string, { id: string; code: string }[]>();
  for (const v of materialVariants.data ?? []) {
    const arr = materialVariantsByMaterial.get(v.material_id) ?? [];
    arr.push({ id: v.id, code: v.code });
    materialVariantsByMaterial.set(v.material_id, arr);
  }
  const materialPicks = materialRows.flatMap((m: any) => {
    const vs = materialVariantsByMaterial.get(m.id) ?? [];
    if (vs.length === 0) return [{ key: m.id, material_id: m.id, label: `${m.name} (${m.code})`, unit: m.unit }];
    return vs.map((v) => ({ key: v.id, material_id: m.id, label: `${m.name} - ${v.code}`, unit: m.unit }));
  });

  const productVariantsByProduct = new Map<string, { id: string; code: string }[]>();
  for (const v of productVariants.data ?? []) {
    const arr = productVariantsByProduct.get(v.product_id) ?? [];
    arr.push({ id: v.id, code: v.code });
    productVariantsByProduct.set(v.product_id, arr);
  }
  const productPicks = {
    base: (products.data ?? []).map((p: any) => ({ key: p.id, product_id: p.id, label: `${p.name} (${p.code})`, variantCode: p.code })),
    variant: (products.data ?? []).flatMap((p: any) => {
      const vs = productVariantsByProduct.get(p.id) ?? [];
      if (vs.length === 0) return [{ key: p.id, product_id: p.id, label: `${p.name} (${p.code})`, variantCode: p.code }];
      return vs.map((v) => ({ key: v.id, product_id: p.id, label: `${p.name} - ${v.code}`, variantCode: v.code }));
    }),
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-lg bg-muted p-1 w-fit">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/san-xuat/nguyen-phu-lieu?tab=${t.key}`}
            className={cn(
              "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
              tab === t.key
                ? "bg-card shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "npl" && (
        <section className="space-y-3">
          <div className="flex justify-end">
            <MaterialFormDialog categories={categories} materialTypes={materialTypes} suppliers={suppliers.data ?? []} />
          </div>
          <DataTable
            headers={["Mã", "Tên", "Danh mục", "Chất liệu", "Nhà cung cấp", "Đơn vị", "Ghi chú"]}
            rows={materialRows.map((m: any) => [
              <span key="c" className="font-medium text-primary">
                {m.code}
              </span>,
              m.name,
              m.category || "—",
              m.material_type || "—",
              m.suppliers?.name || "—",
              m.unit,
              m.note || "—",
            ])}
            empty="Chưa có nguyên phụ liệu"
          />
        </section>
      )}

      {tab === "dinh-muc" && (
        <section className="space-y-4">
          <div className="flex justify-end">
            <BomFormDialog productPicks={productPicks} materialPicks={materialPicks} />
          </div>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  <th className="px-4 py-2.5 font-medium">Sản phẩm</th>
                  <th className="px-4 py-2.5 font-medium">NPL</th>
                  <th className="px-4 py-2.5 font-medium">SL / đơn vị</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {(boms.data ?? []).length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                      Chưa có định mức
                    </td>
                  </tr>
                )}
                {(boms.data ?? []).map((b: any) => (
                  <tr key={b.id} className="border-b last:border-0">
                    <td className="px-4 py-2.5">{b.products?.name}</td>
                    <td className="px-4 py-2.5">{b.materials?.name}</td>
                    <td className="px-4 py-2.5">
                      {Number(b.qty_per_unit)} {b.materials?.unit} / 1 {b.products?.unit}
                    </td>
                    <td className="px-2 py-2.5">
                      <form action={deleteBomLine}>
                        <input type="hidden" name="id" value={b.id} />
                        <button className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
