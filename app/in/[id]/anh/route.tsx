import { ImageResponse } from "next/og";
import { getInvoice, invoiceTotals } from "@/lib/invoice";
import { getSettings } from "@/lib/settings";
import { bankName, vietQrUrl } from "@/lib/bank";
import { num, vndate, vndWords } from "@/lib/format";

// Font mặc định của next/og không có ký tự "₫" — viết "đ".
const vnd = (n: number) => `${num(n)} đ`;

const WIDTH = 900;
// Satori không tự tính chiều cao ảnh: ước số dòng của một đoạn theo số ký tự.
const rows = (text: string, perRow: number) => text.split("\n").reduce((n, s) => n + Math.max(1, Math.ceil(s.length / perRow)), 0);

// Ảnh PNG của hoá đơn để chia sẻ thẳng cho khách (Zalo/Messenger) — cùng nội dung
// với bản in, dựng bằng next/og có sẵn. Satori chỉ hiểu flexbox nên không dùng
// lại được InvoiceSheet (bảng); bỏ ô ký tên vì ảnh không để ký.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [inv, settings] = await Promise.all([getInvoice(id), getSettings()]);
  if (!inv) return new Response("Không tìm thấy đơn hàng", { status: 404 });

  const qrUrl = inv.remaining > 0 ? vietQrUrl(settings, inv.remaining, inv.code) : null;
  // VietQR trả SVG sau một lần chuyển hướng, Satori không tự nhận ra — nhúng data URI.
  // Dịch vụ lỗi thì ảnh vẫn có số tài khoản, chỉ thiếu mã.
  const qr = qrUrl
    ? await fetch(qrUrl)
        .then(async (res) => (res.ok ? `data:${res.headers.get("content-type")?.split(";")[0]};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}` : null))
        .catch(() => null)
    : null;
  const bank = bankName(settings?.bank_bin);
  const totals = invoiceTotals(inv, Number(settings?.vat_rate ?? 8));

  const info = [
    `Khách hàng: ${inv.name}`,
    inv.customerCode && `Mã khách hàng: ${inv.customerCode}`,
    inv.phone && `Điện thoại: ${inv.phone}`,
    inv.address && `Địa chỉ giao hàng: ${inv.address}`,
    `Phương thức thanh toán: ${inv.paymentMethod}: ${vnd(inv.remaining)}`,
    inv.expectedAt && `Ngày dự kiến nhận hàng: ${vndate(inv.expectedAt)}`,
    inv.note && `Ghi chú: ${inv.note}`,
  ].filter(Boolean) as string[];
  const shop = [
    settings?.shop_address && `Địa chỉ: ${settings.shop_address}`,
    settings?.shop_phone && `Điện thoại: ${settings.shop_phone}`,
    settings?.shop_tax_code && `MST: ${settings.shop_tax_code}`,
  ].filter(Boolean) as string[];
  const itemSubs = inv.items.map((it) => [it.attributes, it.note && `Ghi chú: ${it.note}`].filter(Boolean) as string[]);

  const line = 32;
  const height =
    80 +
    (settings?.shop_logo_url ? 90 : 0) +
    [`${settings?.shop_name ?? ""}`, ...shop, ...info].reduce((h, t) => h + rows(t, 68) * line, 0) +
    150 +
    inv.items.reduce((h, it, i) => h + 24 + (rows(it.name, 62) + 1) * line + itemSubs[i].reduce((n, t) => n + rows(t, 70) * line, 0), 0) +
    (totals.length + 1) * line +
    rows(vndWords(inv.remaining), 60) * line +
    40 +
    (qrUrl ? 270 : 0) +
    (settings?.invoice_footer ? rows(settings.invoice_footer, 68) * line + 24 : 0);

  const column = { display: "flex", flexDirection: "column" } as const;
  const between = { display: "flex", justifyContent: "space-between" } as const;

  return new ImageResponse(
    (
      <div style={{ ...column, width: "100%", height: "100%", background: "#fff", color: "#111", padding: 40, fontSize: 24, lineHeight: "32px" }}>
        {settings?.shop_logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- Satori
          <img src={settings.shop_logo_url} alt="" width={240} height={80} style={{ objectFit: "contain", objectPosition: "left", marginBottom: 10 }} />
        ) : null}
        <div style={{ display: "flex", fontWeight: 700 }}>{(settings?.shop_name || "KOPOS ERP").toUpperCase()}</div>
        {shop.map((t) => (
          <div key={t} style={{ display: "flex" }}>{t}</div>
        ))}

        <div style={{ ...column, alignItems: "center", margin: "24px 0 16px" }}>
          <div style={{ fontSize: 32, fontWeight: 700 }}>HOÁ ĐƠN BÁN HÀNG</div>
          <div style={{ display: "flex" }}>{`Mã đơn hàng: ${inv.code}`}</div>
          <div style={{ display: "flex" }}>{`Ngày đặt hàng: ${vndate(inv.createdAt)}`}</div>
        </div>

        {info.map((t) => (
          <div key={t} style={{ display: "flex", whiteSpace: "pre-wrap" }}>{t}</div>
        ))}

        <div style={{ ...column, borderTop: "2px solid #111", marginTop: 16 }}>
          {inv.items.map((it, i) => (
            <div key={i} style={{ ...column, borderBottom: "1px solid #999", padding: "12px 0" }}>
              <div style={{ display: "flex", fontWeight: 700 }}>{`${i + 1}. ${it.name}`}</div>
              {itemSubs[i].map((t) => (
                <div key={t} style={{ display: "flex", color: "#555" }}>{t}</div>
              ))}
              <div style={between}>
                <span>{`${num(it.quantity)} ${it.unit} × ${vnd(it.price)}`}</span>
                <span>{vnd(it.quantity * it.price)}</span>
              </div>
            </div>
          ))}
        </div>

        <div style={{ ...column, marginTop: 16 }}>
          {totals.map(([label, v]) => (
            <div key={label} style={between}>
              <span>{`${label}:`}</span>
              <span>{vnd(v)}</span>
            </div>
          ))}
          <div style={{ ...between, fontWeight: 700 }}>
            <span>Tổng tiền cần thanh toán:</span>
            <span>{vnd(inv.remaining)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>{`Bằng chữ: ${vndWords(inv.remaining)}.`}</div>
        </div>

        {qrUrl ? (
          <div style={{ ...between, alignItems: "center", marginTop: 24 }}>
            <div style={{ ...column, width: 560 }}>
              <div style={{ display: "flex", fontWeight: 700 }}>Quét mã QR hoặc chuyển khoản:</div>
              <div style={{ display: "flex" }}>{`Số tài khoản: ${settings?.bank_account}`}</div>
              <div style={{ display: "flex" }}>{`Tên tài khoản: ${settings?.bank_account_name ?? ""}`}</div>
              <div style={{ display: "flex" }}>{`Ngân hàng: ${bank ?? ""}`}</div>
              <div style={{ display: "flex" }}>{`Nội dung: TÊN + THANH TOÁN ĐƠN HÀNG ${inv.code}`}</div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- Satori */}
            {qr ? <img src={qr} alt="" width={230} height={230} /> : null}
          </div>
        ) : null}

        {settings?.invoice_footer ? (
          <div style={{ display: "flex", justifyContent: "center", marginTop: 24, fontStyle: "italic" }}>{settings.invoice_footer}</div>
        ) : null}
      </div>
    ),
    // ponytail: chiều cao ước theo số ký tự — lệch thì chỉnh hệ số ở trên.
    { width: WIDTH, height }
  );
}
