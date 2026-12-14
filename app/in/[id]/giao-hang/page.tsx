import { notFound } from "next/navigation";
import { getInvoice } from "@/lib/invoice";
import { getSettings } from "@/lib/settings";
import { SHIPPING_LABEL } from "@/lib/orderStatus";
import { num, vnd, vndate, vntime } from "@/lib/format";
import { PrintActions } from "../PrintActions";
import { ShopHeader } from "../ShopHeader";

export const metadata = { title: "Phiếu giao hàng" };

// Phiếu giao hàng: người nhận, hàng (không kèm giá), tiền thu hộ (COD) và chỗ
// ký nhận — đi kèm kiện hàng.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [inv, settings] = await Promise.all([getInvoice(id), getSettings()]);
  if (!inv) notFound();

  return (
    <div className="mx-auto max-w-md bg-white p-6 text-sm text-black print:max-w-none print:p-0">
      <PrintActions />
      <ShopHeader settings={settings} title="Phiếu giao hàng" sub={`${inv.code} · ${vntime(inv.createdAt)}`} />

      <section className="mb-3 space-y-0.5">
        <p>
          Người nhận: <b>{inv.name}</b>
        </p>
        {inv.phone && (
          <p>
            SĐT: <b>{inv.phone}</b>
          </p>
        )}
        {inv.address && <p>Địa chỉ: {inv.address}</p>}
        {inv.shippingUnit && (
          <p>
            Vận chuyển: {SHIPPING_LABEL[inv.shippingUnit] ?? inv.shippingUnit}
            {inv.trackingCode && ` · Mã vận đơn: ${inv.trackingCode}`}
          </p>
        )}
        {inv.expectedAt && <p>Dự kiến giao: {vndate(inv.expectedAt)}</p>}
      </section>

      <table className="mb-3 w-full border-collapse">
        <thead>
          <tr className="border-y border-black text-left">
            <th className="py-1">Sản phẩm</th>
            <th className="py-1 pl-3 text-right">Số lượng</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((it, i) => (
            <tr key={i} className="border-b border-dashed border-gray-400">
              <td className="py-1">{it.name}</td>
              <td className="py-1 pl-3 text-right whitespace-nowrap">
                {num(it.quantity)} {it.unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="flex justify-between border-y border-black py-2 text-base font-bold">
        <span>Thu hộ (COD)</span>
        <span>{vnd(inv.remaining)}</span>
      </p>

      {inv.note && <p className="mt-3 whitespace-pre-line">Ghi chú: {inv.note}</p>}

      <div className="mt-6 grid grid-cols-2 text-center">
        <p>
          Người giao
          <br />
          <span className="text-xs italic">(Ký, ghi rõ họ tên)</span>
        </p>
        <p>
          Người nhận
          <br />
          <span className="text-xs italic">(Ký, ghi rõ họ tên)</span>
        </p>
      </div>
      <div className="h-20" />
    </div>
  );
}
