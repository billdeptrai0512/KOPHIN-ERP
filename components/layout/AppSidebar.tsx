"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  ShoppingCart,
  ClipboardList,
  Package,
  Factory,
  Warehouse,
  Wallet,
  Users,
  Megaphone,
  BarChart3,
  Settings,
  ChevronDown,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavChild = { label: string; href: string };
type NavItem = {
  label: string;
  href?: string;
  icon: React.ComponentType<{ className?: string }>;
  children?: NavChild[];
};

const NAV: NavItem[] = [
  { label: "Tổng quan", href: "/", icon: LayoutDashboard },
  { label: "Bán hàng", href: "/ban-hang", icon: ShoppingCart },
  { label: "Đơn hàng", href: "/don-hang", icon: ClipboardList },
  {
    label: "Sản phẩm",
    icon: Package,
    children: [
      { label: "Sản phẩm", href: "/san-pham" },
      { label: "Nhà cung cấp", href: "/san-pham/nha-cung-cap" },
    ],
  },
  {
    label: "Kho hàng",
    icon: Warehouse,
    children: [
      { label: "Kiểm kho", href: "/kho-hang/kiem-kho" },
      { label: "Nhập hàng", href: "/kho-hang/nhap-hang" },
      { label: "Xuất hàng", href: "/kho-hang/xuat-hang" },
      { label: "Xuất - nhập kho", href: "/kho-hang/xuat-nhap-kho" },
    ],
  },
  {
    label: "Sản xuất",
    icon: Factory,
    children: [
      { label: "Nguyên phụ liệu", href: "/san-xuat/nguyen-phu-lieu" },
      { label: "Nhập NPL", href: "/san-xuat/nhap-npl" },
      { label: "Xuất NPL", href: "/san-xuat/xuat-npl" },
      { label: "Kiểm NPL", href: "/san-xuat/kiem-npl" },
      { label: "Định mức sản xuất", href: "/san-xuat/nguyen-phu-lieu?tab=dinh-muc" },
      { label: "Lệnh sản xuất", href: "/san-xuat" },
    ],
  },
  {
    label: "Tài chính",
    icon: Wallet,
    children: [
      { label: "Thu chi", href: "/tai-chinh/thu-chi" },
      { label: "Công nợ", href: "/tai-chinh/cong-no" },
    ],
  },
  { label: "Khách hàng", href: "/khach-hang", icon: Users },
  { label: "Quảng cáo", href: "/quang-cao", icon: Megaphone },
  { label: "Thống kê", href: "/thong-ke", icon: BarChart3 },
  { label: "Cấu hình", href: "/cau-hinh", icon: Settings },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(() => {
    const parent = NAV.find((n) =>
      n.children?.some((c) => pathname.startsWith(c.href.split("?")[0]))
    );
    return parent?.label ?? null;
  });

  return (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
      {NAV.map((item) => {
        const Icon = item.icon;
        if (!item.children) {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href!);
          return (
            <Link
              key={item.label}
              href={item.href!}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground hover:bg-muted"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        }
        const expanded = open === item.label;
        const childActive = item.children.some((c) =>
          pathname.startsWith(c.href.split("?")[0])
        );
        return (
          <div key={item.label}>
            <button
              onClick={() => setOpen(expanded ? null : item.label)}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                childActive
                  ? "text-sidebar-accent-foreground"
                  : "text-sidebar-foreground hover:bg-muted"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-left">{item.label}</span>
              <ChevronDown
                className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")}
              />
            </button>
            {expanded && (
              <div className="ml-7 space-y-0.5 border-l pl-3">
                {item.children.map((c) => (
                  <Link
                    key={c.href}
                    href={c.href}
                    onClick={onNavigate}
                    className={cn(
                      "block rounded-lg px-3 py-1.5 text-sm transition-colors",
                      pathname === c.href.split("?")[0]
                        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                        : "text-sidebar-foreground hover:bg-muted"
                    )}
                  >
                    {c.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function SidebarHeader() {
  return (
    <div className="flex flex-col items-center gap-2 border-b px-4 py-5">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-lg font-bold text-secondary-foreground">
        KP
      </div>
      <span className="text-sm font-semibold tracking-wide">KOPHIN</span>
    </div>
  );
}

export function AppSidebar() {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r bg-sidebar md:flex">
      <SidebarHeader />
      <NavLinks />
    </aside>
  );
}

export function MobileSidebar() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="rounded-lg p-2 hover:bg-muted md:hidden"
        onClick={() => setOpen(true)}
        aria-label="Mở menu"
      >
        <Menu className="h-5 w-5" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-sidebar shadow-xl">
            <button
              className="absolute right-2 top-2 rounded-lg p-2 hover:bg-muted"
              onClick={() => setOpen(false)}
              aria-label="Đóng menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarHeader />
            <NavLinks onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
    </>
  );
}
