import type { AppSettings } from "@/lib/settings";

// Đầu trang chung của các mẫu in: thông tin cửa hàng (Cấu hình → Mẫu in).
export function ShopHeader({ settings, title, sub }: { settings: AppSettings | null; title: string; sub: string }) {
  return (
    <header className="mb-4 border-b border-dashed border-black pb-3 text-center">
      <p className="text-lg font-bold">{settings?.shop_name || "KOPOS ERP"}</p>
      {settings?.shop_address && <p>{settings.shop_address}</p>}
      {settings?.shop_phone && <p>ĐT: {settings.shop_phone}</p>}
      <h1 className="mt-2 text-base font-bold uppercase">{title}</h1>
      <p>{sub}</p>
    </header>
  );
}
