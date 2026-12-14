import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/dashboard/Panel";
import { BANKS, vietQrUrl } from "@/lib/bank";
import { getSettings } from "@/lib/settings";
import { saveBankSettings, saveShopSettings, saveWarehouse } from "./actions";

function Field({ name, label, initial, ...rest }: { name: string; label: string; initial?: string | null } & React.ComponentProps<"input">) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} defaultValue={initial ?? ""} {...rest} />
    </div>
  );
}

function Saved({ show }: { show: boolean }) {
  return show ? <span className="text-sm text-secondary">Đã lưu</span> : null;
}

export default async function Page({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const supabase = await createClient();
  const [s, warehouses, staff] = await Promise.all([
    getSettings(),
    supabase.from("warehouses").select("id, name").order("created_at"),
    supabase.from("v_staff").select("id, email"),
  ]);
  const qr = vietQrUrl(s);

  return (
    <div className="grid max-w-5xl gap-4 lg:grid-cols-2 lg:items-start">
      <Panel title="Mẫu in" divider="body">
        <form action={saveShopSettings} className="space-y-4">
          <p className="text-sm text-muted-foreground">In ở đầu Hoá đơn bán hàng và Phiếu giao hàng.</p>
          <Field name="shop_name" label="Tên cửa hàng" initial={s?.shop_name} placeholder="KOPOS ERP" />
          <Field name="shop_address" label="Địa chỉ" initial={s?.shop_address} />
          <Field name="shop_phone" label="Số điện thoại" initial={s?.shop_phone} inputMode="tel" />
          <Field name="invoice_footer" label="Lời chào cuối hoá đơn" initial={s?.invoice_footer} placeholder="Cảm ơn quý khách!" />
          <div className="flex items-center gap-3">
            <Button type="submit">Lưu</Button>
            <Saved show={saved === "shop"} />
          </div>
        </form>
      </Panel>

      <Panel title="Tài khoản ngân hàng" divider="body">
        <form action={saveBankSettings} className="space-y-4">
          <p className="text-sm text-muted-foreground">Dùng để sinh mã QR chuyển khoản trong đơn hàng và công nợ.</p>
          <div className="space-y-1.5">
            <Label htmlFor="bank_bin">Ngân hàng</Label>
            <select
              id="bank_bin"
              name="bank_bin"
              defaultValue={s?.bank_bin ?? ""}
              className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm"
            >
              <option value="">Chưa chọn</option>
              {BANKS.map((b) => (
                <option key={b.bin} value={b.bin}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <Field name="bank_account" label="Số tài khoản" initial={s?.bank_account} inputMode="numeric" />
          <Field name="bank_account_name" label="Tên chủ tài khoản" initial={s?.bank_account_name} />
          <div className="flex items-center gap-3">
            <Button type="submit">Lưu</Button>
            <Saved show={saved === "bank"} />
          </div>
        </form>
        {qr && (
          <div className="mt-4 border-t pt-4 text-center">
            <p className="mb-2 text-sm text-muted-foreground">Mã QR mẫu (chưa kèm số tiền) — quét thử bằng app ngân hàng</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- ảnh ngoài, không cần tối ưu */}
            <img src={qr} alt="Mã QR chuyển khoản" className="mx-auto w-56" />
          </div>
        )}
      </Panel>

      <Panel title="Kho hàng" divider="body">
        <div className="space-y-2">
          {(warehouses.data ?? []).map((w) => (
            <form key={w.id} action={saveWarehouse} className="flex gap-2">
              <input type="hidden" name="id" value={w.id} />
              <Input name="name" defaultValue={w.name} aria-label="Tên kho" required />
              <Button type="submit" variant="outline">
                Đổi tên
              </Button>
            </form>
          ))}
          <form action={saveWarehouse} className="flex gap-2 border-t pt-3">
            <Input name="name" placeholder="Tên kho mới" aria-label="Tên kho mới" required />
            <Button type="submit">Thêm kho</Button>
          </form>
        </div>
      </Panel>

      <Panel title="Nhân viên" divider="body">
        <ul className="divide-y text-sm">
          {(staff.data ?? []).map((u) => (
            <li key={u.id} className="py-2">
              {u.email}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
