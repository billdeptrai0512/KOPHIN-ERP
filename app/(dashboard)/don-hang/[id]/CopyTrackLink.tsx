"use client";

import { Link2 } from "lucide-react";
import { toast } from "@/lib/toast";

// Link công khai /theo-doi/[token] để khách tự xem trạng thái đơn.
export async function copyTrackLink(token?: string | null) {
  if (!token) return toast("Chưa có link", "Cần chạy migration 0039 trên Supabase", "error");
  await navigator.clipboard.writeText(`${location.origin}/theo-doi/${token}`);
  toast("Đã sao chép", "Gửi link này cho khách để theo dõi đơn");
}

export function CopyTrackLink({ token }: { token?: string | null }) {
  return (
    <button
      type="button"
      onClick={() => copyTrackLink(token)}
      className="ml-auto flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1.5 text-sm hover:bg-muted"
    >
      <Link2 className="size-4" />
      <span className="max-sm:hidden">Link theo dõi</span>
    </button>
  );
}
