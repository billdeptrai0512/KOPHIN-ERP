import { notFound } from "next/navigation";
import { getInvoice } from "@/lib/invoice";
import { vietQrUrl } from "@/lib/bank";
import { getSettings } from "@/lib/settings";
import { ShopHeader } from "./ShopHeader";
import { num, vnd, vntime } from "@/lib/format";
import { PrintActions } from "./PrintActions";

export const metadata = { title: "Hoá đơn bán hàng" };

// Hoá đơn bán hàng khổ A5/K80 — nằm ngoài (dashboard) để in không dính
// sidebar/thanh tab. In bằng hộp thoại in của trình duyệt.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvoice(id);
  if (!inv) notFound();

  const settings = await getSettings();
  const qr = inv.remaining > 0 ? vietQrUrl(settings, inv.remaining, inv.code) : null;

  return (
    <div className="mx-auto max-w-md bg-white p-6 text-sm text-black print:max-w-none print:p-0">
      <PrintActions id={id} code={inv.code} />

      <ShopHeader settings={settings} title="Hoá đơn bán hàng" sub={`${inv.code} · ${vntime(inv.createdAt)}`} />

      <section className="mb-3 space-y-0.5">
        <p>
          Khách hàng: <b>{inv.name}</b>
        </p>
        {inv.phone && <p>SĐT: {inv.phone}</p>}
        {inv.address && <p>Địa chỉ: {inv.address}</p>}
      </section>

      <table className="mb-3 w-full border-collapse">
        <thead>
          <tr className="border-y border-black text-left">
            <th className="py-1">Sản phẩm</th>
            <th className="py-1 pl-3 text-right">SL</th>
            <th className="py-1 pl-3 text-right">Đơn giá</th>
            <th className="py-1 pl-3 text-right">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((it, i) => (
            <tr key={i} className="border-b border-dashed border-gray-400 align-top">
              <td className="py-1">{it.name}</td>
              <td className="py-1 pl-3 text-right whitespace-nowrap">
                {num(it.quantity)} {it.unit}
              </td>
              <td className="py-1 pl-3 text-right">{num(it.price)}</td>
              <td className="py-1 pl-3 text-right">{num(it.quantity * it.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="ml-auto max-w-64 space-y-0.5">
        {inv.totals.map(([label, v]) => (
          <p key={label} className="flex justify-between">
            <span>{label}</span>
            <span>{vnd(v)}</span>
          </p>
        ))}
        <p className="flex justify-between border-t border-black pt-1 text-base font-bold">
          <span>Tổng cộng</span>
          <span>{vnd(inv.total)}</span>
        </p>
        {inv.remaining > 0 && (
          <p className="flex justify-between font-semibold">
            <span>Còn phải thu</span>
            <span>{vnd(inv.remaining)}</span>
          </p>
        )}
      </section>

      {inv.note && <p className="mt-3 whitespace-pre-line">Ghi chú: {inv.note}</p>}

      {qr && (
        <div className="mt-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- ảnh ngoài */}
          <img src={qr} alt="Mã QR chuyển khoản" className="mx-auto w-40" />
          <p>Quét mã để chuyển khoản</p>
        </div>
      )}

      <p className="mt-4 text-center italic">{settings?.invoice_footer || "Cảm ơn quý khách!"}</p>
    </div>
  );
}
