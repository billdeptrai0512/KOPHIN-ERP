"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// "Chia sẻ đơn hàng": lấy ảnh hoá đơn (/in/[id]/anh) rồi mở bảng chia sẻ của
// điện thoại (Zalo, Messenger…). Máy không chia sẻ được file thì tải ảnh về.
export function ShareInvoiceButton({ id, code = "hoa-don" }: { id: string; code?: string }) {
  const [busy, setBusy] = useState(false);

  async function share() {
    setBusy(true);
    try {
      const blob = await fetch(`/in/${id}/anh`).then((r) => {
        if (!r.ok) throw new Error();
        return r.blob();
      });
      const file = new File([blob], `${code}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Hoá đơn ${code}` });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
    } catch (e) {
      // Người dùng tự đóng bảng chia sẻ thì không phải lỗi.
      if ((e as Error).name !== "AbortError") alert("Không tạo được ảnh hoá đơn");
    } finally {
      setBusy(false);
    }
  }

  return (
    // Mobile chỉ hiện icon để footer form đơn đủ chỗ cho nút Lưu.
    <Button type="button" variant="outline" onClick={share} disabled={busy} aria-label="Chia sẻ ảnh hoá đơn">
      <Share2 className="size-4 sm:mr-1.5" />
      <span className="max-sm:hidden">{busy ? "Đang tạo ảnh..." : "Chia sẻ"}</span>
    </Button>
  );
}
