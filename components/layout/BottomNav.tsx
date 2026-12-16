"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChartLine, ClipboardList, LogOut, Menu, Package, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { NavLinks } from "./AppSidebar";

const TABS = [
  { label: "Thống kê", href: "/", icon: ChartLine },
  { label: "Đơn hàng", href: "/don-hang", icon: ClipboardList },
  { label: "Sản phẩm", href: "/san-pham", icon: Package },
];

const tabCls = (active: boolean) =>
  cn("flex flex-1 flex-col items-center gap-1 py-2 text-xs font-medium", active ? "text-primary" : "text-muted-foreground");

// Footer của giao diện mobile; mọi module còn lại nằm trong tờ "Điều hướng".
export function BottomNav({ userEmail }: { userEmail?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const inMenu = !TABS.some((t) => isActive(t.href));

  return (
    // Đang tạo/sửa đơn thì thanh nút của form nằm đáy; thoát bằng nút trên header.
    <footer className={cn("flex shrink-0 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden", (pathname === "/ban-hang" || pathname.startsWith("/don-hang/") || pathname.startsWith("/khach-hang/")) && "hidden")}>
      {TABS.map(({ label, href, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className={tabCls(isActive(href))}
        >
          <Icon className="size-5" />
          {label}
        </Link>
      ))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger className={tabCls(inMenu)}>
          <Menu className="size-5" />
          Điều hướng
        </DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          showCloseButton={false}
          className="top-auto bottom-0 flex max-h-[80dvh] max-w-full translate-y-0 flex-col gap-0 rounded-b-none p-0 pb-[env(safe-area-inset-bottom)] sm:max-w-full"
        >
          {/* Tài khoản lên đầu; tiêu đề "Điều hướng" và nút đóng ở hàng dưới cùng. */}
          <form action="/auth/signout" method="POST" className="border-b p-3">
            <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-muted">
              <LogOut className="size-4 shrink-0" />
              <span className="shrink-0">Đăng xuất</span>
              {userEmail && <span className="ml-auto truncate text-muted-foreground">{userEmail}</span>}
            </button>
          </form>
          <NavLinks onNavigate={() => setOpen(false)} />
          {/* Nút đóng nằm đúng chỗ nút "Điều hướng" ở footer: mở/đóng cùng một vị trí. */}
          <div className="flex h-14 shrink-0 border-t">
            <DialogTitle className="flex flex-[3] items-center px-4">Điều hướng</DialogTitle>
            <DialogClose aria-label="Đóng" className="flex flex-1 items-center justify-center">
              <span className="flex size-9 items-center justify-center rounded-full border">
                <X className="size-5" />
              </span>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </footer>
  );
}
