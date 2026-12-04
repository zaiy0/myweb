"use server";

import {
  endBaristaSession,
  isBaristaAuthenticated,
  isPinValid,
  startBaristaSession,
} from "@/lib/baristaAuth";
import { advanceOrder, cancelOrder } from "@/services/orderService";
import { toggleProductAvailability } from "@/services/menuService";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

async function requireBarista(): Promise<void> {
  if (!(await isBaristaAuthenticated())) redirect("/barista");
}

export async function loginAction(formData: FormData): Promise<void> {
  const pin = String(formData.get("pin") ?? "");
  if (!isPinValid(pin)) redirect("/barista?error=1");
  await startBaristaSession();
  redirect("/barista");
}

export async function logoutAction(): Promise<void> {
  await endBaristaSession();
  redirect("/barista");
}

export async function advanceOrderAction(formData: FormData): Promise<void> {
  await requireBarista();
  await advanceOrder(String(formData.get("code")));
  revalidatePath("/barista");
}

export async function cancelOrderAction(formData: FormData): Promise<void> {
  await requireBarista();
  await cancelOrder(String(formData.get("code")));
  revalidatePath("/barista");
}

export async function toggleAvailabilityAction(
  formData: FormData,
): Promise<void> {
  await requireBarista();
  await toggleProductAvailability(
    Number(formData.get("productId")),
    formData.get("available") === "true",
  );
  revalidatePath("/barista");
  revalidatePath("/");
}
