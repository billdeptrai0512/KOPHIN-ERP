"use client";

import { useState } from "react";
import { QrCode } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { vietQrUrl, type BankSettings } from "@/lib/bank";
import { vnd } from "@/lib/format";

// Nút "Mã QR thanh toán" trong khung Thanh toán: bấm mới đọc tài khoản ngân
// hàng ở Cấu hình (app_settings) rồi hiện mã VietQR kèm đúng số tiền.
export function PaymentQr({ amount }: { amount: number }) {
  const [settings, setSettings] = useState<BankSettings | null | undefined>(undefined);
  const [open, setOpen] = useState(false);

  async function toggle() {
    if (!open && settings === undefined) {
      const { data } = await createClient()
        .from("app_settings")
        .select("bank_bin, bank_account, bank_account_name")
        .eq("id", 1)
        .maybeSingle<BankSettings>();
      setSettings(data ?? null);
    }
    setOpen(!open);
  }

  const url = vietQrUrl(settings ?? null, amount);

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-sm font-medium hover:bg-muted"
      >
        <QrCode className="size-4" /> {open ? "Ẩn mã QR" : "Mã QR thanh toán"}
      </button>
      {open &&
        (url ? (
          <div className="mt-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- ảnh ngoài, đổi theo số tiền */}
            <img src={url} alt={`Mã QR chuyển khoản ${vnd(amount)}`} className="mx-auto w-56" />
            <p className="mt-1 text-sm font-semibold">{vnd(amount)}</p>
          </div>
        ) : (
          <p className="mt-3 text-center text-sm text-muted-foreground">
            Chưa có tài khoản ngân hàng — thêm ở{" "}
            <a href="/cau-hinh" className="text-primary underline">
              Cấu hình
            </a>
            .
          </p>
        ))}
    </div>
  );
}
