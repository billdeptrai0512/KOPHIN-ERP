"use client";

import Link from "next/link";
import Image from "next/image";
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
  // Đơn hàng: header chật vì có thêm nút lọc → bỏ chuông (đang ở đúng trang đơn rồi).
  const orders = pathname.startsWith("/don-hang");
  // Trang gắn ô ngày vào #topbar-slot: quyết theo pathname chứ không theo slot
  // có con hay chưa — slot chỉ có con sau khi client mount, nên dựa vào nó thì
  // tên trang chớp hiện rồi mới mất.
  const slotted = pathname === "/" || orders || pathname === "/san-pham";

  return (
    <>
    {/* Mobile: logo (Tổng quan, Đơn hàng) hoặc tên trang; #topbar-slot cho trang
        tự gắn nội dung (ô ngày, nút lọc) và giãn hết chỗ trống; chuông thông
        báo đơn mới sát phải (trừ Đơn hàng). */}
    <header className="flex shrink-0 items-center gap-2 bg-linear-to-b from-sky-400 to-sky-200 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 md:hidden">
      {slotted ? (
        <Link href="/" aria-label="Tổng quan" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card shadow-sm">
          <Image src="/kopos-mark.png" alt="" width={24} height={24} className="size-6 rounded-md" />
        </Link>
      ) : (
        <p className="min-w-0 truncate rounded-lg bg-card px-3 py-2 text-sm font-semibold shadow-sm">{title}</p>
      )}
      <div id="topbar-slot" className="flex min-w-0 flex-1 gap-2" />
      {!orders && (
      <Link
        href="/don-hang?status=new&from=&to="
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
      )}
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
