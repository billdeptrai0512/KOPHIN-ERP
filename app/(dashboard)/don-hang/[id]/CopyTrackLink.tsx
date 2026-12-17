"use client";

import { Link2 } from "lucide-react";
import { toast } from "@/lib/toast";

// Link công khai /theo-doi/[token] để khách tự xem trạng thái đơn.
export async function copyTrackLink(token?: string | null, code?: string) {
  if (!token) return toast("Chưa có link", "Đơn này chưa có mã theo dõi", "error");
  const url = `${location.origin}/theo-doi/${token}`;
  await navigator.clipboard.writeText(code ? `Theo dõi đơn hàng #${code} tại đây: ${url}` : url);
  toast("Đã sao chép", "Gửi link này cho khách để theo dõi đơn");
}

export function CopyTrackLink({ token, code }: { token?: string | null; code?: string }) {
  return (
    <button
      type="button"
      onClick={() => copyTrackLink(token, code)}
      className="ml-auto flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1.5 text-sm hover:bg-muted"
    >
      <Link2 className="size-4" />
      <span className="max-sm:hidden">Link theo dõi</span>
    </button>
  );
}
