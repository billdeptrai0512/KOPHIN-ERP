# Kophin ERP + MES

Hệ thống ERP + MES cho xưởng rang cà phê Kophin. Cốt lõi: **truy vết theo lô (lot traceability)** — mọi lô thành phẩm truy ngược được về lô nguyên liệu + nhà cung cấp, và truy xuôi đến đơn hàng + khách đã mua.

Stack: Next.js (App Router) · Supabase (Postgres, Auth) · Tailwind + shadcn/ui · PWA.

## Luồng nghiệp vụ chính (MVP)

```
Nhập NPL theo lô (san-xuat/nhap-npl) → Lệnh sản xuất (trừ NPL theo định mức
BOM, FIFO) → Lô thành phẩm → Nhập/xuất/kiểm kho thành phẩm (kho-hang)
→ Đơn bán theo lô → Thu tiền / công nợ → Truy vết lô 2 chiều
```

## Cài đặt

### 1. Tạo Supabase project

1. Vào [supabase.com](https://supabase.com) → New project (chọn region Singapore).
2. Vào **SQL Editor**, chạy lần lượt **toàn bộ** các file trong `supabase/migrations/`
   theo đúng thứ tự số (0001 → 0013 tại thời điểm viết, xem thư mục để biết bản mới nhất) —
   mỗi file là một bước schema/RLS nối tiếp, không bỏ file nào ở giữa.
   Sau đó chạy `supabase/seed.sql` (dữ liệu demo — tùy chọn).
3. Vào **Project Settings → API**, copy `URL` và `anon public` key.

### 2. Cấu hình env

Sửa `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

### 3. Tạo user đăng nhập

Supabase Dashboard → **Authentication → Users → Add user** (email + password).

Đăng nhập Google (tùy chọn): **Authentication → Sign In / Up → Google** — bật provider,
điền Client ID/Secret từ Google Cloud Console, thêm redirect URL
`https://xxxx.supabase.co/auth/v1/callback`.

### 4. Chạy

```bash
npm install
npm run dev
```

Mở http://localhost:3000 → đăng nhập → dùng thử luồng:
Sản phẩm (tạo SP) → Sản xuất / Nguyên phụ liệu (tạo NPL + định mức BOM) →
Sản xuất / Nhập NPL → Sản xuất / Lệnh sản xuất (tạo + hoàn thành lệnh) →
Kho hàng / Nhập-Xuất-Kiểm hàng thành phẩm → Đơn hàng (bán theo lô) →
Tài chính / Thu chi → Kho hàng / **Truy vết lô**.

## Cấu trúc

- `app/(dashboard)/*` — các module; mutations là Server Actions trong `actions.ts` cạnh page
  - `san-pham/` — sản phẩm, mẫu mã, nhà cung cấp
  - `san-xuat/` — nguyên phụ liệu (NPL) + mẫu mã + định mức BOM, nhập/xuất/kiểm NPL,
    lệnh sản xuất (tạo + hoàn thành, trừ NPL theo BOM bằng FIFO)
  - `kho-hang/` — nhập/xuất/kiểm kho **thành phẩm**, sổ xuất-nhập kho (ledger), truy vết lô
  - `don-hang/`, `ban-hang/` — đơn hàng và tạo đơn (POS)
  - `khach-hang/`, `tai-chinh/thu-chi/` — khách hàng, thu chi/công nợ
  - `quang-cao/`, `thong-ke/`, `cau-hinh/` — còn là placeholder
- `lib/supabase/` — browser/server client (@supabase/ssr), session refresh trong `proxy.ts`
- `lib/material-picks.ts`, `lib/product-picks.ts` — gộp NPL/sản phẩm + mẫu mã + tồn kho
  thành danh sách chọn dùng chung cho các modal nhập/xuất/kiểm
- `supabase/` — migration (đánh số thứ tự, chạy tuần tự) + seed
- `public/manifest.json`, `public/sw.js` — PWA (cài được từ Chrome/Android)

## Ghi chú thiết kế

- 1 kho duy nhất cho NPL (`Kho nguyên liệu`) và 1 kho cho thành phẩm (`Kho hàng`/`Kho thành phẩm`);
  multi-kho thêm sau khi có nhu cầu thật.
- Các module Quảng cáo, Thống kê, Cấu hình là placeholder.
- Giao diện bám Pancake nên nhiều ô/nút/cột được giữ đúng vị trí nhưng chưa nối dữ liệu —
  danh sách đầy đủ ở [PLACEHOLDERS.md](PLACEHOLDERS.md). Khách chốt bỏ ô nào thì xoá hẳn ô đó.
- Tồn kho trừ trực tiếp trên `quantity_remaining` của lô (`material_lots`/`product_lots`);
  sổ kho `warehouse_transactions` ghi mọi biến động (nhập/xuất/điều chỉnh) và là nguồn cho
  trang **Kho hàng / Xuất - nhập kho** (ledger có tồn chạy theo từng sản phẩm) và **Truy vết lô**.
- Nhập/xuất/kiểm kho NPL và thành phẩm dùng chung một mẫu: phiếu có trạng thái
  (draft/in_progress/confirmed/completed, một số có thêm cancelled) + dòng chi tiết; xác nhận
  phiếu xuất luôn kiểm tra đủ tồn kho cho **toàn bộ** các dòng trước khi trừ bất kỳ lô nào
  (tránh trừ tồn thật khi phiếu bị từ chối giữa chừng).
