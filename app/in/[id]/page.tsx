import { notFound } from "next/navigation";
import { getInvoice } from "@/lib/invoice";
import { getSettings } from "@/lib/settings";
import { InvoiceSheet } from "./InvoiceSheet";
import { PrintActions } from "./PrintActions";

export const metadata = { title: "Hoá đơn bán hàng" };

// Nằm ngoài (dashboard) để in không dính sidebar/thanh tab. In bằng hộp thoại
// in của trình duyệt.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [inv, settings] = await Promise.all([getInvoice(id), getSettings()]);
  if (!inv) notFound();

  return (
    <div className="mx-auto max-w-3xl bg-white p-6 text-sm text-black print:max-w-none print:p-0">
      <PrintActions id={id} code={inv.code} />
      <InvoiceSheet inv={inv} settings={settings} />
    </div>
  );
}
