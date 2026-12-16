"use client";

import Link from "next/link";
import Image from "next/image";
import { Bell, ChevronLeft, LogOut, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { backOr } from "@/lib/back";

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
  ["/tai-chinh/thu-chi", "Thu chi"],
  ["/tai-chinh/cong-no", "Công nợ"],
  ["/khach-hang", "Khách hàng"],
  ["/quang-cao", "Quảng cáo"],
  ["/thong-ke", "Thống kê"],
  ["/cau-hinh", "Cấu hình"],
];

const SLOTTED = ["/san-pham", "/san-xuat", "/kho-hang/nhap-hang", "/kho-hang/xuat-nhap-kho"];

export function AppTopbar({ userEmail, newOrders = 0 }: { userEmail?: string; newOrders?: number }) {
  const pathname = usePathname();
  // Tạo đơn: header riêng theo mẫu khách (logo | tên | đóng).
  const creating = pathname === "/ban-hang" || pathname.startsWith("/khach-hang/");
  const router = useRouter();
  const [base, title = "Tổng quan"] = TITLES.find(([p]) => pathname.startsWith(p)) ?? [];
  // Trang chi tiết = đường dẫn nằm dưới một trang danh sách (đơn, khách, lệnh SX, lô...):
  // cùng một header "‹ Quay lại | Chi tiết ... | chuông".
  const detail = !!base && pathname !== base;
  // Trang nhiều tab gắn tab vào #topbar-slot (logo | tab | chuông) — xem ViewTabs.
  // Quyết theo pathname chứ không theo slot có con hay chưa: slot chỉ có con sau khi
  // client mount, dựa vào nó thì tên trang chớp hiện rồi mới mất.
  const slotted = SLOTTED.includes(pathname);
  // Còn lại (Tổng quan, Đơn hàng, chi tiết...): logo/nút quay lại | tên trang ở giữa | chuông.
  const centered = !slotted;
  const centerTitle = pathname === "/" ? "Thống kê" : !detail ? title : base === "/don-hang" ? "Chi tiết đơn" : `Chi tiết ${title.toLowerCase()}`;
  // Header tạo/chi tiết (logo | tên | X): tên và nơi X quay về theo trang.
  const [createTitle, closeHref] =
    pathname === "/ban-hang" ? ["Tạo đơn hàng", "/don-hang"] : [pathname === "/khach-hang/moi" ? "Tạo khách hàng" : "Chi tiết khách hàng", "/khach-hang"];

  return (
    <>
    {/* Mobile: logo (Tổng quan, Đơn hàng, Sản phẩm) hoặc tên trang; #topbar-slot cho trang
        tự gắn nội dung (vd. tab của Sản phẩm) và giãn hết chỗ trống; chuông thông
        báo đơn mới sát phải. */}
    {creating && (
      <header className="flex shrink-0 items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 md:hidden">
        {/* Logo không bấm được: rời trang giữa chừng là mất đơn đang nhập. */}
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card shadow-sm">
          <Image src="/kopos-mark.png" alt="" width={24} height={24} className="size-6 rounded-md" />
        </span>
        <p className="flex-1 text-center text-xl font-bold">{createTitle}</p>
        <Link href={closeHref} aria-label="Đóng" className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-card shadow-sm">
          <X className="size-5" />
        </Link>
      </header>
    )}
    <header
      className={`${creating ? "hidden" : "flex"} shrink-0 items-center gap-2 bg-linear-to-b px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 md:hidden ${centered ? "from-sky-100 to-background" : "from-sky-400 to-sky-200"}`}
    >
      {detail ? (
        <button
          type="button"
          aria-label="Quay lại"
          onClick={() => backOr(router, base!)}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card shadow-sm"
        >
          <ChevronLeft className="size-5" />
        </button>
      ) : (
        <Link href="/" aria-label="Tổng quan" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card shadow-sm">
          <Image src="/kopos-mark.png" alt="" width={24} height={24} className="size-6 rounded-md" />
        </Link>
      )}
      {centered && <p className="flex-1 text-center text-xl font-bold">{centerTitle}</p>}
      <div id="topbar-slot" className={centered ? "hidden" : "flex min-w-0 flex-1 gap-2"} />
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
