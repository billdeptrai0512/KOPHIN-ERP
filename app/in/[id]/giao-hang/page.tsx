import { notFound } from "next/navigation";
import { getInvoice } from "@/lib/invoice";
import { getSettings } from "@/lib/settings";
import { InvoiceSheet } from "../InvoiceSheet";
import { PrintActions } from "../PrintActions";

export const metadata = { title: "Phiếu giao hàng" };

// Phiếu đi kèm kiện hàng: như hoá đơn, thêm ô tick hình thức thu và đơn vị vận chuyển.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [inv, settings] = await Promise.all([getInvoice(id), getSettings()]);
  if (!inv) notFound();

  return (
    <div className="mx-auto max-w-3xl bg-white p-6 text-sm text-black print:max-w-none print:p-0">
      <PrintActions />
      <InvoiceSheet inv={inv} settings={settings} delivery />
    </div>
  );
}
