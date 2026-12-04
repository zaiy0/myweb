import { Badge } from "@/components/ui/Badge";
import { ORDER_STATUS_LABEL } from "@/lib/constants";
import type { OrderStatus } from "@/types";

const TONE: Record<OrderStatus, "neutral" | "success" | "warning" | "danger"> = {
  PENDING_PAYMENT: "warning",
  PAID: "neutral",
  PREPARING: "neutral",
  READY: "success",
  COMPLETED: "neutral",
  CANCELLED: "danger",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={TONE[status]}>{ORDER_STATUS_LABEL[status]}</Badge>;
}
