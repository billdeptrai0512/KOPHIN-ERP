import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-3 px-4 py-24 text-center">
      <h1 className="text-lg font-semibold">Không tìm thấy trang</h1>
      <p className="text-sm text-muted-foreground">Đường dẫn không đúng hoặc dữ liệu đã bị xoá.</p>
      <Button asChild>
        <Link href="/">Về trang tổng quan</Link>
      </Button>
    </div>
  );
}
