import { Badge } from "@/components/ui/badge";
import { RECEIPT_STATUS_CLASS, RECEIPT_STATUS_LABEL } from "@/lib/receiptStatus";

export function ReceiptStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={RECEIPT_STATUS_CLASS[status] ?? "text-muted-foreground"}>
      {RECEIPT_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}
