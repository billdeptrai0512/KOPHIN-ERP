import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createProductionOrder } from "../actions";

export default async function Page() {
  const supabase = await createClient();
  const { data: products } = await supabase
    .from("products")
    .select("id, name, unit, boms(qty_per_unit, materials(name, unit))")
    .order("name");

  return (
    <div className="max-w-lg space-y-4">
      <form action={createProductionOrder} className="space-y-4 rounded-xl border bg-card p-6">
        <h2 className="font-semibold">Tạo lệnh sản xuất</h2>
        <div className="space-y-1.5">
          <Label>Sản phẩm *</Label>
          <select name="product_id" required className="h-9 w-full rounded-md border bg-transparent px-3 text-sm">
            <option value="">— Chọn sản phẩm —</option>
            {(products ?? []).map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Số lượng kế hoạch *</Label>
          <Input name="planned_qty" type="number" step="0.001" required />
        </div>
        <Button type="submit" className="w-full">
          Tạo lệnh
        </Button>
      </form>

      <div className="rounded-xl border bg-card p-6 text-sm">
        <h3 className="mb-3 font-semibold">Định mức hiện có</h3>
        {(products ?? []).map((p: any) => (
          <div key={p.id} className="mb-3">
            <p className="font-medium">{p.name}</p>
            {p.boms.length === 0 ? (
              <p className="text-muted-foreground">Chưa có định mức — thêm ở mục Sản phẩm → Định mức</p>
            ) : (
              <ul className="ml-4 list-disc text-muted-foreground">
                {p.boms.map((b: any, i: number) => (
                  <li key={i}>
                    {b.materials?.name}: {Number(b.qty_per_unit)} {b.materials?.unit} / 1 {p.unit}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
