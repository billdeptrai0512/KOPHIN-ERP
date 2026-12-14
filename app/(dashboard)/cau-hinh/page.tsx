import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/dashboard/Panel";
import { BANKS, vietQrUrl, type BankSettings } from "@/lib/bank";
import { saveBankSettings } from "./actions";

export default async function Page({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("bank_bin, bank_account, bank_account_name")
    .eq("id", 1)
    .maybeSingle<BankSettings>();
  const qr = vietQrUrl(data);

  return (
    <div className="max-w-xl space-y-4">
      <Panel title="Tài khoản ngân hàng" divider="body">
        <form action={saveBankSettings} className="space-y-4">
          <p className="text-sm text-muted-foreground">Dùng để sinh mã QR chuyển khoản trong mục Thanh toán của đơn hàng.</p>
          <div className="space-y-1.5">
            <Label htmlFor="bank_bin">Ngân hàng</Label>
            <select
              id="bank_bin"
              name="bank_bin"
              defaultValue={data?.bank_bin ?? ""}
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
          <div className="space-y-1.5">
            <Label htmlFor="bank_account">Số tài khoản</Label>
            <Input id="bank_account" name="bank_account" inputMode="numeric" defaultValue={data?.bank_account ?? ""} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bank_account_name">Tên chủ tài khoản</Label>
            <Input id="bank_account_name" name="bank_account_name" defaultValue={data?.bank_account_name ?? ""} />
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit">Lưu</Button>
            {saved && <span className="text-sm text-secondary">Đã lưu</span>}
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
    </div>
  );
}
