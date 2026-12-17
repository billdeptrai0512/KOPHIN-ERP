import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ALL_ORDER_STATUSES, ORDER_STATUS_BG } from "@/lib/orderStatus";
import { vietQrUrl } from "@/lib/bank";
import { num, vnd, vndate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata = { title: "Theo dõi đơn hàng" };

type Tracking = {
  code: string;
  status: string;
  created_at: string;
  expected_delivery_at: string | null;
  shipping_unit: string | null;
  tracking_code: string | null;
  recipient_name: string | null;
  recipient_phone: string | null;
  recipient_address: string | null;
  note: string | null;
  subtotal: number;
  discount_amount: number;
  shipping_fee: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  vat_rate: number | null;
  bank_bin: string | null;
  bank_account: string | null;
  bank_account_name: string | null;
  items: { name: string; quantity: number; price: number }[];
};

// Trang công khai cho khách (ngoài (dashboard), proxy cho qua): chỉ đọc qua hàm
// track_order bằng token ngẫu nhiên trong link.
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Token sai định dạng uuid thì Postgres báo lỗi — coi như không tìm thấy.
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const { data } = await (await createClient()).rpc("track_order", { p_token: token });
  const o = data as Tracking | null;
  if (!o) notFound();

  const status = ALL_ORDER_STATUSES.find((s) => s.slug === o.status);
  const { subtotal, discount_amount: discount, shipping_fee: ship, tax_amount: tax, total_amount: total, paid_amount: paid } = o;
  // Đơn đã thu tiền/đã nhận coi như thanh toán đủ (giống hoá đơn in).
  const done = o.status === "paid" || o.status === "received";
  // Đơn đã huỷ không còn gì để thanh toán: không hiện số tiền cần trả và QR.
  const cancelled = o.status === "cancelled";
  const due = done || cancelled ? 0 : Math.max(0, total - paid);
  const qr = due > 0 ? vietQrUrl(o, due, o.code) : null;

  return (
    <div className="mx-auto max-w-md space-y-4 p-4">
      <h1 className="text-lg font-semibold">Đơn hàng #{o.code}</h1>
      <span className={cn("inline-block rounded-md px-3 py-1 text-sm font-medium text-white", ORDER_STATUS_BG[o.status])}>
        {status?.label ?? o.status}
      </span>

      <Section title="Thông tin">
        <Row k="Khách hàng" v={o.recipient_name} />
        <Row k="SĐT" v={o.recipient_phone} />
        <Row k="Địa chỉ nhận hàng" v={o.recipient_address} />
        <Row k="Ngày đặt" v={vndate(o.created_at)} />
        <Row k="Dự kiến nhận hàng" v={vndate(o.expected_delivery_at)} />
        <Row k="Ghi chú" v={o.note} />
      </Section>

      <Section title="Đơn hàng">
        {o.items.map((it) => (
          <div key={`${it.name}|${it.price}`} className="flex justify-between gap-3">
            <span>{it.name} <span className="text-muted-foreground">x {num(it.quantity)}</span></span>
            <span className="shrink-0 font-medium">{vnd(it.price)}</span>
          </div>
        ))}
      </Section>

      <Section title="Chi tiết thanh toán">
        <Row k="Tổng số tiền" v={vnd(subtotal)} />
        <Row k="Phí vận chuyển" v={ship ? vnd(ship) : null} />
        <Row k="Giảm giá" v={discount ? `-${vnd(discount)}` : null} />
        <Row k="Sau giảm giá" v={discount ? vnd(subtotal - discount) : null} />
        <Row k={`Tiền thuế GTGT (${o.vat_rate}%)`} v={tax ? vnd(tax) : null} />
        <Row k="Đã thanh toán" v={vnd(done ? total : paid)} />
        <Row k="Tổng tiền cần thanh toán" v={vnd(due)} bold />
        {qr && (
          <div className="pt-2 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- ảnh ngoài, đổi theo số tiền */}
            <img src={qr} alt={`Mã QR thanh toán ${vnd(due)}`} className="mx-auto w-52" />
            <p className="mt-1 text-xs text-muted-foreground">Mã thanh toán: quét bằng app ngân hàng, nội dung {o.code}</p>
          </div>
        )}
      </Section>

      <Section title="Vận chuyển">
        <Row k="Đơn vị vận chuyển" v={o.shipping_unit} />
        <Row k="Mã vận đơn" v={o.tracking_code} />
        <Row k="Trạng thái đơn hàng" v={status?.label ?? o.status} />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5 rounded-xl border bg-card p-4 text-sm">
      <h2 className="mb-1 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

// v rỗng thì không hiện dòng — khách không cần thấy "—" khắp nơi.
function Row({ k, v, bold }: { k: string; v?: string | null; bold?: boolean }) {
  if (!v) return null;
  return (
    <div className={cn("flex justify-between gap-3", bold && "border-t pt-1.5 text-base font-semibold")}>
      <dt className={bold ? "" : "text-muted-foreground"}>{k}</dt>
      <dd className={cn("text-right", !bold && "font-medium")}>{v}</dd>
    </div>
  );
}
