import { redirect } from "next/navigation";

// Hồ sơ khách giờ là modal, mở ngay tại chỗ đang đứng (giống Pancake, không có
// trang chi tiết riêng). Trong app không còn link nào trỏ vào đây, nhưng URL
// này từng tồn tại nên giữ lại cho link cũ / bookmark: chuyển về danh sách kèm
// ?customer=<id> để modal bung sẵn.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/khach-hang?customer=${id}`);
}
