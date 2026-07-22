import type { OrderStatusSlug } from "@/lib/orderStatus";

export type CartLine = {
  product_id: string;
  product_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
};

export type Draft = {
  key: string;
  createdAt: string;
  lines: CartLine[];

  freeShipping: boolean;
  chargeReturnFeeOnly: boolean;
  applyTax: boolean;
  discountAmount: number;
  shippingFee: number;
  surcharge: number;

  cashReceived: number;
  bankTransferAmount: number;

  noteInvoice: string;
  noteInternal: string;
  notePrint: string;

  assignedStaffId: string;
  careStaffId: string;
  tags: string[];

  customerName: string;
  customerPhone: string;
  customerEmail: string;

  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  expectedDeliveryAt: string;

  shippingUnit: string;
  trackingCode: string;
  carrierFee: number;
};

export function emptyDraft(defaultStaffId: string): Draft {
  return {
    key: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    lines: [],
    freeShipping: false,
    chargeReturnFeeOnly: false,
    applyTax: false,
    discountAmount: 0,
    shippingFee: 0,
    surcharge: 0,
    cashReceived: 0,
    bankTransferAmount: 0,
    noteInvoice: "",
    noteInternal: "",
    notePrint: "",
    assignedStaffId: defaultStaffId,
    careStaffId: "",
    tags: [],
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    recipientName: "",
    recipientPhone: "",
    recipientAddress: "",
    expectedDeliveryAt: "",
    shippingUnit: "",
    trackingCode: "",
    carrierFee: 0,
  };
}

export type SaveOrderPayload = Omit<Draft, "key" | "createdAt"> & {
  status: OrderStatusSlug;
};
