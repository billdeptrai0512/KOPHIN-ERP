import { invoiceTotals, type Invoice } from "@/lib/invoice";
import { bankName, vietQrUrl } from "@/lib/bank";
import { num, vnd, vndate, vndWords } from "@/lib/format";
import type { AppSettings } from "@/lib/settings";

const cell = "border border-black px-1.5 py-1";

// Thân chung của Hoá đơn bán hàng và Phiếu giao hàng, theo mẫu khách gửi (khổ A4/A5).
export function InvoiceSheet({ inv, settings, delivery }: { inv: Invoice; settings: AppSettings | null; delivery?: boolean }) {
  // Mã QR theo số còn phải thu; đơn đã thu đủ thì bỏ cả khối chuyển khoản.
  const qr = inv.remaining > 0 ? vietQrUrl(settings, inv.remaining, inv.code) : null;
  const bank = bankName(settings?.bank_bin);
  const date = delivery ? inv.expectedAt : inv.createdAt;

  return (
    <>
      <header>
        {settings?.shop_logo_url && (
          // eslint-disable-next-line @next/next/no-img-element -- logo người dùng tải lên
          <img src={settings.shop_logo_url} alt="" className="mb-1 h-14 max-w-48 object-contain object-left" />
        )}
        <p className="font-bold uppercase">{settings?.shop_name || "KOPOS ERP"}</p>
        {settings?.shop_address && <p>Địa chỉ: {settings.shop_address}</p>}
        {settings?.shop_phone && <p>Điện thoại: {settings.shop_phone}</p>}
        {settings?.shop_tax_code && <p>MST: {settings.shop_tax_code}</p>}
      </header>

      <div className="my-4 text-center">
        <h1 className="text-lg font-bold uppercase">{delivery ? "Phiếu giao hàng" : "Hoá đơn bán hàng"}</h1>
        <p className="italic">Mã đơn hàng: {inv.code}</p>
        {date && (
          <p className="italic">
            {delivery ? "Ngày giao hàng" : "Ngày đặt hàng"}: {vndate(date)}
          </p>
        )}
      </div>

      <section className="mb-2">
        <p className="flex flex-wrap justify-between gap-x-4">
          <span>
            <b>Khách hàng:</b> <b>{inv.name}</b>
          </span>
          {inv.customerCode && (
            <span>
              <b>Mã khách hàng:</b> {inv.customerCode}
            </span>
          )}
        </p>
        <p>
          <b>Điện thoại:</b> {inv.phone}
        </p>
        <p>
          <b>Địa chỉ giao hàng:</b> {inv.address}
        </p>
        <p>
          <b>Phương thức thanh toán:</b> {inv.paymentMethod}: {vnd(inv.remaining)}
          {delivery && <span className="ml-4 whitespace-nowrap">☐ Tiền mặt &nbsp; ☐ Chuyển khoản</span>}
        </p>
        {!delivery && inv.expectedAt && (
          <p>
            <b>Ngày dự kiến nhận hàng:</b> {vndate(inv.expectedAt)}
          </p>
        )}
        {delivery && inv.shippingUnit && (
          <p>
            <b>Vận chuyển:</b> {inv.shippingUnit}
            {inv.trackingCode && ` · Mã vận đơn: ${inv.trackingCode}`}
          </p>
        )}
        <p className="whitespace-pre-line">
          <b>Ghi chú:</b> {inv.note}
        </p>
      </section>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              {["STT", "Sản phẩm", "Thuộc tính", "Ghi chú SP", "SL", "Đơn giá", "Thành tiền"].map((h) => (
                <th key={h} className={`${cell} font-normal`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {inv.items.map((it, i) => (
              <tr key={i} className="align-top">
                <td className={`${cell} text-center`}>{i + 1}</td>
                <td className={cell}>{it.name}</td>
                <td className={cell}>{it.attributes}</td>
                <td className={cell}>{it.note}</td>
                <td className={`${cell} text-center`}>{num(it.quantity)}</td>
                <td className={`${cell} text-right whitespace-nowrap`}>{vnd(it.price)}</td>
                <td className={`${cell} text-right whitespace-nowrap`}>{vnd(it.quantity * it.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="mt-3 space-y-1">
        {invoiceTotals(inv, Number(settings?.vat_rate ?? 8)).map(([label, v]) => (
          <p key={label} className="flex justify-between">
            <b>{label}:</b>
            <span>{vnd(v)}</span>
          </p>
        ))}
        <p className="flex justify-between font-bold">
          <span>Tổng tiền cần thanh toán:</span>
          <span>{vnd(inv.remaining)}</span>
        </p>
        <p className="text-right italic">Bằng chữ: {vndWords(inv.remaining)}.</p>
      </section>

      <div className="mt-6 grid break-inside-avoid grid-cols-3 text-center">
        {["Người nhận hàng", "Người giao hàng", "Người lập phiếu"].map((who) => (
          <p key={who}>
            <b>{who}</b>
            <br />
            <span className="text-xs italic">(Ký, ghi rõ họ tên)</span>
          </p>
        ))}
      </div>

      {qr && (
        <div className="mt-24 flex break-inside-avoid items-end justify-between gap-4">
          <div>
            <p className="font-bold uppercase">Quý khách thanh toán đơn hàng vui lòng quét mã QR bên cạnh hoặc chuyển khoản theo thông tin:</p>
            <p>Số tài khoản: {settings?.bank_account}</p>
            <p>Tên tài khoản: {settings?.bank_account_name}</p>
            <p>Ngân hàng: {bank}</p>
            <p className="italic">
              Nội dung: <b>TÊN + THANH TOÁN ĐƠN HÀNG {inv.code}</b>
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- ảnh ngoài */}
          <img src={qr} alt="Mã QR chuyển khoản" className="w-32 shrink-0" />
        </div>
      )}

      {settings?.invoice_footer && <p className="mt-4 text-center italic">{settings.invoice_footer}</p>}
    </>
  );
}
