"use client";

import { LogOut } from "lucide-react";
import { usePathname } from "next/navigation";
import { MobileSidebar } from "./AppSidebar";

const TITLES: [string, string][] = [
  ["/ban-hang", "Bán hàng"],
  ["/don-hang", "Đơn hàng"],
  ["/san-pham/nha-cung-cap", "Nhà cung cấp"],
  ["/san-pham", "Sản phẩm"],
  ["/san-xuat/nguyen-phu-lieu", "Nguyên phụ liệu"],
  ["/san-xuat/dinh-muc", "Định mức sản xuất"],
  ["/san-xuat/nhap-npl", "Nhập NPL"],
  ["/san-xuat/xuat-npl", "Xuất NPL"],
  ["/san-xuat/kiem-npl", "Kiểm NPL"],
  ["/san-xuat", "Sản xuất"],
  ["/kho-hang/truy-vet", "Truy vết lô"],
  ["/tai-chinh", "Tài chính"],
  ["/khach-hang", "Khách hàng"],
  ["/quang-cao", "Quảng cáo"],
  ["/thong-ke", "Thống kê"],
  ["/cau-hinh", "Cấu hình"],
];

export function AppTopbar({ userEmail }: { userEmail?: string }) {
  const pathname = usePathname();
  const title = TITLES.find(([p]) => pathname.startsWith(p))?.[1] ?? "Tổng quan";

  return (
    <header className="flex h-14 items-center gap-3 border-b bg-card px-4">
      <MobileSidebar />
      <h1 className="flex-1 truncate text-lg font-semibold">{title}</h1>
      {userEmail && (
        <span className="hidden text-sm text-muted-foreground sm:inline">{userEmail}</span>
      )}
      <form action="/auth/signout" method="POST">
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Đăng xuất</span>
        </button>
      </form>
    </header>
  );
}
