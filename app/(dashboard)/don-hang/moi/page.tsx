import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { num } from "@/lib/format";
import { createOrder } from "../actions";

export default async function Page() {
  const supabase = await createClient();
  const [customers, lots] = await Promise.all([
    supabase.from("customers").select("id, name").order("name"),
    supabase
      .from("product_lots")
      .select("id, lot_code, quantity_remaining, produced_at, products(name, unit, sale_price)")
      .gt("quantity_remaining", 0)
      .order("produced_at", { ascending: true }), // FIFO: oldest lots first
  ]);

  return (
    <form action={createOrder} className="max-w-3xl space-y-4 rounded-xl border bg-card p-6">
      <h2 className="font-semibold">Tạo đơn bán</h2>

      <div className="space-y-1.5">
        <Label>Khách hàng *</Label>
        <select name="customer_id" required className="h-9 w-full rounded-md border bg-transparent px-3 text-sm md:w-80">
          <option value="">— Chọn khách hàng —</option>
          {(customers.data ?? []).map((c: any) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label>Sản phẩm theo lô (lô cũ nhất hiển thị trước — FIFO)</Label>
        {[0, 1, 2].map((i: any) => (
          <div key={i} className="grid grid-cols-1 gap-2 md:grid-cols-3">
            <select name={`lot_${i}`} className="h-9 rounded-md border bg-transparent px-3 text-sm">
              <option value="">— Lô thành phẩm —</option>
              {(lots.data ?? []).map((l: any) => (
                <option key={l.id} value={l.id}>
                  {l.products?.name} · {l.lot_code} (còn {num(l.quantity_remaining)} {l.products?.unit})
                </option>
              ))}
            </select>
            <Input name={`qty_${i}`} type="number" step="0.001" placeholder="Số lượng" />
            <Input name={`price_${i}`} type="number" placeholder="Đơn giá (VND)" />
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Chỉ cần điền các dòng có hàng; dòng trống sẽ bỏ qua.
        </p>
      </div>

      <Button type="submit">Tạo đơn</Button>
    </form>
  );
}
