"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

// Lỗi không bắt được trong trang (truy vấn lỗi, render lỗi): giữ nguyên khung
// sidebar/header thay vì màn trắng hay trang lỗi mặc định của Next. Lỗi của
// form lưu dữ liệu đã đi qua toast (xem lib/action-result.ts), không vào đây.
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-md space-y-3 py-16 text-center">
      <h2 className="text-lg font-semibold">Trang gặp lỗi</h2>
      <p className="text-sm text-muted-foreground">Chưa tải được dữ liệu. Thử lại, hoặc quay về trang tổng quan.</p>
      <div className="flex justify-center gap-2">
        <Button onClick={reset}>Thử lại</Button>
        <Button variant="outline" asChild>
          <Link href="/">Tổng quan</Link>
        </Button>
      </div>
    </div>
  );
}
