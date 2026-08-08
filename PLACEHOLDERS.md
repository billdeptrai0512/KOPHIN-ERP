# Ô để trống (chưa có tác dụng)

Giao diện bám theo Pancake, nên nhiều ô/nút/cột được giữ đúng vị trí dù **chưa
nối vào dữ liệu nào**. Chúng đều bị khoá (`disabled`) hoặc hiện `—` chứ không
âm thầm nhận input rồi vứt đi.

Đây là danh sách để sau này biết đường bật hoặc bỏ hẳn. Quy ước: khách chốt
không dùng ô nào thì **xoá** ô đó khỏi code, đừng để lay lắt.

Trong code, chỗ nào cố ý làm gọn / để trống đều có comment mở đầu bằng
`ponytail:` — `grep -rn "ponytail:" app lib components` ra bản đầy đủ nhất.

## Tài chính / Thu chi — modal phiếu

`app/(dashboard)/tai-chinh/thu-chi/PaymentFormDialog.tsx`

| Ô | Vì sao trống | Cần gì để bật |
| --- | --- | --- |
| Phiếu thu/chi **quảng cáo** (segmented) | Luồng riêng của Pancake, gắn tài khoản ads | Module Quảng cáo có dữ liệu thật |
| Loại thu/chi | Chưa có bảng phân loại thu chi | Bảng danh mục + cột trên `payments` |
| Kho hàng | Mỗi loại 1 kho cố định (xem README) | Bảng `warehouses` thật |
| Thời gian phân bổ | Chưa có kế toán phân bổ chi phí theo kỳ | Cột `allocated_from/to` + báo cáo theo kỳ |
| Nguồn thu / chi | Chưa có danh mục nguồn tiền (ví, tài khoản NH) | Bảng nguồn + cột trên `payments` |
| Ghi chú | `payments.note` đã dùng cho ô **Mô tả** (cột "Mô tả" ở bảng) | Thêm cột riêng nếu cần cả hai |
| Hình ảnh | Chưa dùng Supabase Storage ở đâu cả | Bucket + cột mảng đường dẫn |
| Hạch toán tài chính · Khoá | Chưa có sổ kế toán / khoá phiếu | Cột cờ trên `payments` + chặn sửa khi khoá |

Ngoài modal: **Số dư đầu kỳ** ở thanh tổng luôn `0` vì chưa có sổ quỹ/kỳ kế
toán (`page.tsx`), và nút **Nhập** (import file) chưa làm.

## Khách hàng

| Ô | Ở đâu | Vì sao trống |
| --- | --- | --- |
| Icon lịch sử · khoá hồ sơ | header modal hồ sơ | Chưa có bảng nhật ký sửa hồ sơ |
| Tab **Đơn đổi trả** | modal hồ sơ | Chưa có luồng trả hàng (`orders.status` dừng ở `shipped`, xem 0023) |
| Cột **Đơn hoàn** | bảng danh sách | Cùng lý do trên |
| Ô chọn Tỉnh/Quận/Phường | modal thêm địa chỉ | Chưa có dữ liệu hành chính — đang để nhập tay |
| Nút **Nhập** | thanh trên | Chưa làm import |

## Đơn hàng · Sản phẩm · Nhà cung cấp · Công nợ

| Ô | Ở đâu |
| --- | --- |
| Nút **Chọn đơn**, **Vận hành**, **Xuất**, **Nhập** | `don-hang/page.tsx` |
| Hàng icon tiện ích (làm mới, lịch, bố cục, lọc) | đầu bảng ở hầu hết trang danh sách |
| Nút **Nhập** | `san-pham`, `san-pham/nha-cung-cap`, `tai-chinh/cong-no`, cả 3 trang `kho-hang` |
| Nút **in phiếu** và **menu ba chấm** ở thanh chọn nhiều dòng | `components/dashboard/BulkSelect.tsx` — chưa có bản in, cũng chưa có hành động nào cho menu |
| Nút gắn sao · gắn thẻ nhà cung cấp | `san-pham/nha-cung-cap/page.tsx` |
| Cột tốc độ bán, chuyển kho, đổi trả, hàng lỗi | `san-pham/page.tsx` — chưa có nguồn dữ liệu |
| Ô **SP tặng kèm** | `san-pham/ProductFormDialog.tsx` — chưa có bảng khuyến mãi |
| Ô chọn tiền tệ | `tai-chinh/cong-no/DebtFormDialog.tsx` — cả app chỉ dùng VND |
| Menu ba chấm ở mỗi thẻ | `components/dashboard/Panel.tsx` — chưa có hành động nào để nhét vào |

## Kho hàng · Sản xuất — modal nhập/xuất/kiểm

| Ô | Vì sao trống |
| --- | --- |
| **Gắn thẻ** (phiếu nhập/xuất) | Phiếu kho chưa có cột `tags` |
| **Loại xuất hàng** | Chỉ có một loại "Mặc định" |
| Nút quét mã **(F9)** | Chưa nối máy quét |
| **Hình ảnh** · **Hình ảnh hóa đơn** | Chưa dùng Storage |
| **In barcode / QR Code** | Chưa làm in ấn |
| Ô mã mẫu mã + nút **Đồng bộ** | Mã mẫu sinh tự động từ mã cha + thuộc tính, không sửa tay |
| Dòng tồn theo kho ở modal NPL | Mới có 1 kho NPL |
| Cột **Thanh toán**, **Thẻ** (lệnh sản xuất) | `payment_status`/`tags` (0018) chưa có chỗ ghi |

Phiếu kho **đã chốt** (đã kiểm hàng / đã nhập hàng / hoàn thành) mở ra xem được
nhưng khoá nút Lưu — sửa nội dung phải đảo lô rồi ghi lại. Đường duy nhất là
**huỷ** phiếu, chọn ở ô trạng thái trên dòng: sổ kho được đảo và tồn về đúng
như trước lúc lập phiếu (`lib/warehouse-cancel.ts`). Huỷ phiếu nhập mà hàng đã
xuất đi một phần thì bị chối — phải gỡ các đơn/phiếu đã lấy hàng trước.

Ô trạng thái chỉ hiện những trạng thái đi tới được. Trạng thái chốt sổ
('completed' / 'confirmed') không nằm trong đó vì nó sinh lô hoặc trừ FIFO từ
dòng hàng — phải bấm nút trong modal.

## Module còn là placeholder

`quang-cao/`, `thong-ke/`, `cau-hinh/` — mới có khung trang.
