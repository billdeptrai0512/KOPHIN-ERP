"use client";

import { useState } from "react";
import { Download, QrCode } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { vietQrUrl, type BankSettings } from "@/lib/bank";
import { vnd } from "@/lib/format";

// VietQR trả SVG dù đường dẫn đuôi .png: lưu thẳng ra file thì máy không coi là
// ảnh. Vẽ lại qua canvas thành PNG thật.
async function toPng(blob: Blob): Promise<Blob> {
  const src = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1080;
    canvas.getContext("2d")!.drawImage(img, 0, 0, 1080, 1080);
    return await new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Không vẽ được mã QR"))), "image/png"));
  } finally {
    URL.revokeObjectURL(src);
  }
}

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

  // Android: một chạm là tải thẳng ảnh về máy. iPhone/iPad không cho web ghi vào Ảnh
  // (tải về chỉ vào Tệp) nên mở bảng chia sẻ để bấm "Lưu hình ảnh".
  // Không tải được (chặn CORS) thì mở ảnh ở tab mới.
  async function download() {
    if (!url) return;
    try {
      const blob = await toPng(await fetch(url).then((r) => r.blob()));
      const name = `qr-${Math.round(amount)}.png`;
      const file = new File([blob], name, { type: "image/png" });
      // iPad đời mới tự xưng là Mac — phân biệt bằng màn cảm ứng.
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      if (ios && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) {
      // Tự đóng bảng chia sẻ thì thôi.
      if ((e as Error).name !== "AbortError") window.open(url, "_blank");
    }
  }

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
            <button
              type="button"
              onClick={download}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium hover:bg-muted"
            >
              <Download className="size-4" /> Tải mã QR
            </button>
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
