import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/dashboard/Panel";
import { ImageField } from "@/components/dashboard/ImageField";
import { BANKS, vietQrUrl } from "@/lib/bank";
import { DEFAULT_SHIPPING_UNITS, getSettings } from "@/lib/settings";
import { saveBankSettings, saveShippingUnits, saveShopSettings, saveVatSettings, saveWarehouse, saveOrderTag, deleteOrderTag } from "./actions";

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
  const [s, warehouses, staff, tags] = await Promise.all([
    getSettings(),
    supabase.from("warehouses").select("id, name").order("created_at"),
    supabase.from("v_staff").select("id, email"),
    supabase.from("order_tags").select("name, color").order("created_at"),
  ]);
  const qr = vietQrUrl(s);

  return (
    <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
      <Panel title="Mẫu in" divider="body">
        <form action={saveShopSettings} className="space-y-4">
          <p className="text-sm text-muted-foreground">In ở đầu Hoá đơn bán hàng và Phiếu giao hàng.</p>
          <Field name="shop_name" label="Tên cửa hàng" initial={s?.shop_name} placeholder="KOPOS ERP" />
          <Field name="shop_address" label="Địa chỉ" initial={s?.shop_address} />
          <Field name="shop_phone" label="Số điện thoại" initial={s?.shop_phone} inputMode="tel" />
          {/* Cột từ 0048: chưa chạy migration thì ẩn, để nút Lưu không lỗi. */}
          {s && "shop_tax_code" in s ? (
            <>
              <Field name="shop_tax_code" label="Mã số thuế" initial={s.shop_tax_code} />
              <div className="space-y-1.5">
                <Label>Logo</Label>
                <ImageField name="shop_logo_url" defaultValue={s.shop_logo_url} />
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Chạy migration 0048 để thêm logo và mã số thuế.</p>
          )}
          <Field name="invoice_footer" label="Lời chào cuối hoá đơn" initial={s?.invoice_footer} placeholder="Cảm ơn quý khách!" />
          <div className="flex items-center gap-3">
            <Button type="submit">Lưu</Button>
            <Saved show={saved === "shop"} />
          </div>
        </form>
      </Panel>

      <Panel title="Thuế GTGT" divider="body">
        <form action={saveVatSettings} className="space-y-4">
          <p className="text-sm text-muted-foreground">Áp khi bật &ldquo;Tính thuế đơn hàng&rdquo; ở đơn (thường 5%, 8% hoặc 10%).</p>
          <Field name="vat_rate" label="Thuế suất (%)" initial={String(s?.vat_rate ?? 8)} type="number" min={0} max={100} step="0.5" required />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="vat_on_shipping" defaultChecked={!!s?.vat_on_shipping} />
            Tính thuế cả trên phí vận chuyển
          </label>
          <div className="flex items-center gap-3">
            <Button type="submit">Lưu</Button>
            <Saved show={saved === "vat"} />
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

      <Panel title="Đơn vị vận chuyển" divider="body">
        <form action={saveShippingUnits} className="space-y-3">
          <p className="text-sm text-muted-foreground">Mỗi dòng một đơn vị (ví dụ GHN, GHTK, SPX). Dòng đầu là mặc định cho đơn mới.</p>
          <textarea
            name="units"
            rows={5}
            defaultValue={(s?.shipping_units?.length ? s.shipping_units : DEFAULT_SHIPPING_UNITS).join("\n")}
            aria-label="Đơn vị vận chuyển"
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          />
          <div className="flex items-center gap-3">
            <Button type="submit">Lưu</Button>
            <Saved show={saved === "ship"} />
          </div>
        </form>
      </Panel>

      <Panel title="Thẻ đơn hàng" divider="body">
        <div className="space-y-2">
          {(tags.data ?? []).map((t) => (
            <div key={t.name} className="flex items-center gap-2">
              <form action={saveOrderTag} className="flex flex-1 items-center gap-2">
                <input type="hidden" name="name" value={t.name} />
                <input type="color" name="color" defaultValue={t.color} aria-label={`Màu thẻ ${t.name}`} className="size-9 shrink-0 cursor-pointer rounded border bg-card p-1" />
                <span className="flex-1 truncate text-sm">{t.name}</span>
                <Button type="submit" variant="outline" size="sm">
                  Lưu màu
                </Button>
              </form>
              <form action={deleteOrderTag}>
                <input type="hidden" name="name" value={t.name} />
                <Button type="submit" variant="outline" size="sm" className="text-destructive">
                  Xoá
                </Button>
              </form>
            </div>
          ))}
          <form action={saveOrderTag} className="flex gap-2 border-t pt-3">
            <input type="color" name="color" defaultValue="#2563eb" aria-label="Màu thẻ mới" className="size-9 shrink-0 cursor-pointer rounded border bg-card p-1" />
            <Input name="name" placeholder="Tên thẻ mới" aria-label="Tên thẻ mới" maxLength={40} required />
            <Button type="submit">Thêm thẻ</Button>
          </form>
        </div>
      </Panel>

      <Panel title="Nhân viên" divider="body">
        <p className="mb-2 text-sm text-muted-foreground">
          Thêm tài khoản ở Supabase → Authentication → Users → Add user (bật &ldquo;Auto Confirm User&rdquo;), nhân viên sẽ hiện ở đây.
        </p>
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
