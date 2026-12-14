import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getInvoice } from "@/lib/invoice";
import { vietQrUrl, type BankSettings } from "@/lib/bank";
import { num, vnd, vntime } from "@/lib/format";
import { PrintActions } from "./PrintActions";

export const metadata = { title: "Hoá đơn bán hàng" };

// Hoá đơn bán hàng khổ A5/K80 — nằm ngoài (dashboard) để in không dính
// sidebar/thanh tab. In bằng hộp thoại in của trình duyệt.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await getInvoice(id);
  if (!inv) notFound();

  const { data: bank } = await (await createClient())
    .from("app_settings")
    .select("bank_bin, bank_account, bank_account_name")
    .eq("id", 1)
    .maybeSingle<BankSettings>();
  const qr = inv.remaining > 0 ? vietQrUrl(bank, inv.remaining, inv.code) : null;

  const rows: [string, number][] = [
    ["Tổng tiền hàng", inv.subtotal],
    ["Giảm giá", -inv.discount],
    ["Phí vận chuyển + phụ thu", inv.extra],
    ["Thuế", inv.tax],
  ];

  return (
    <div className="mx-auto max-w-md bg-white p-6 text-sm text-black print:max-w-none print:p-0">
      <PrintActions id={id} code={inv.code} />

      <header className="mb-4 border-b border-dashed border-black pb-3 text-center">
        <p className="text-lg font-bold">KOPOS ERP</p>
        <h1 className="mt-1 text-base font-bold uppercase">Hoá đơn bán hàng</h1>
        <p>
          {inv.code} · {vntime(inv.createdAt)}
        </p>
      </header>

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
        {rows
          .filter(([, v]) => v !== 0)
          .map(([label, v]) => (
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

      <p className="mt-4 text-center italic">Cảm ơn quý khách!</p>
    </div>
  );
}
