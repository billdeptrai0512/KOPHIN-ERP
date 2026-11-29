"use client";

import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
import { usePathname } from "next/navigation";

const TITLES: [string, string][] = [
  ["/ban-hang", "Bán hàng"],
  ["/don-hang", "Đơn hàng"],
  ["/san-pham/nha-cung-cap", "Nhà cung cấp"],
  ["/san-pham", "Sản phẩm"],
  ["/san-xuat/nguyen-phu-lieu", "Nguyên phụ liệu"],
  ["/san-xuat/dinh-muc", "Định mức NPL"],
  ["/san-xuat/nhap-npl", "Nhập NPL"],
  ["/san-xuat/xuat-npl", "Xuất NPL"],
  ["/san-xuat/kiem-npl", "Kiểm NPL"],
  ["/san-xuat", "Sản xuất"],
  ["/kho-hang/truy-vet", "Truy vết lô"],
  ["/kho-hang/kiem-kho", "Kiểm kho"],
  ["/kho-hang/nhap-hang", "Nhập hàng"],
  ["/kho-hang/xuat-hang", "Xuất hàng"],
  ["/kho-hang/xuat-nhap-kho", "Xuất - nhập kho"],
  ["/tai-chinh", "Tài chính"],
  ["/khach-hang", "Khách hàng"],
  ["/quang-cao", "Quảng cáo"],
  ["/thong-ke", "Thống kê"],
  ["/cau-hinh", "Cấu hình"],
];

export function AppTopbar({ userEmail, newOrders = 0 }: { userEmail?: string; newOrders?: number }) {
  const pathname = usePathname();
  const title = TITLES.find(([p]) => pathname.startsWith(p))?.[1] ?? "Tổng quan";

  return (
    <>
    <header className="flex shrink-0 items-center justify-between gap-3 bg-linear-to-b from-sky-400 to-sky-200 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 md:hidden">
      <div className="flex min-w-0 items-center gap-2 rounded-lg bg-card px-3 py-2 shadow-sm">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-bold text-secondary-foreground">
          KP
        </span>
        <p className="truncate text-sm font-semibold">KOPHIN · {title}</p>
      </div>
      <Link
        href="/don-hang?status=new"
        aria-label={`${newOrders} đơn mới`}
        className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-card shadow-sm"
      >
        <Bell className="size-5" />
        {newOrders > 0 && (
          <span className="absolute -top-1 -right-1 min-w-5 rounded-full bg-destructive px-1 text-center text-xs leading-5 text-white">
            {newOrders > 99 ? "99+" : newOrders}
          </span>
        )}
      </Link>
    </header>
    <header className="hidden h-14 items-center gap-3 border-b bg-card px-4 md:flex">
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
    </>
  );
}
