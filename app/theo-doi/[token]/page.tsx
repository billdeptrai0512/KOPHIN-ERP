import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ALL_ORDER_STATUSES, ORDER_STATUS_BG } from "@/lib/orderStatus";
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
  total_amount: number;
  items: { name: string; quantity: number }[];
};

// Trang công khai cho khách (ngoài (dashboard), proxy cho qua): chỉ đọc qua hàm
// track_order (0039) bằng token ngẫu nhiên trong link.
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Token sai định dạng uuid thì Postgres báo lỗi — coi như không tìm thấy.
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const { data } = await (await createClient()).rpc("track_order", { p_token: token });
  const o = data as Tracking | null;
  if (!o) notFound();

  const status = ALL_ORDER_STATUSES.find((s) => s.slug === o.status);

  return (
    <div className="mx-auto max-w-md space-y-4 p-4">
      <h1 className="text-lg font-semibold">Đơn hàng {o.code}</h1>
      <span className={cn("inline-block rounded-md px-3 py-1 text-sm font-medium text-white", ORDER_STATUS_BG[o.status])}>
        {status?.label ?? o.status}
      </span>
      <dl className="space-y-1.5 rounded-xl border bg-card p-4 text-sm">
        <Row k="Ngày đặt" v={vndate(o.created_at)} />
        <Row k="Dự kiến nhận hàng" v={vndate(o.expected_delivery_at)} />
        {o.shipping_unit && <Row k="Đơn vị vận chuyển" v={o.shipping_unit} />}
        {o.tracking_code && <Row k="Mã vận đơn" v={o.tracking_code} />}
        <Row k="Tổng tiền" v={vnd(o.total_amount)} />
      </dl>
      <ul className="divide-y rounded-xl border bg-card px-4 text-sm">
        {o.items.map((it) => (
          <li key={it.name} className="flex justify-between py-2">
            <span>{it.name}</span>
            <span className="text-muted-foreground">x {num(it.quantity)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}
