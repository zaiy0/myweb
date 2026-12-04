import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import {
  createWalkInOrder,
  listStaffOrders,
  walkInOrderSchema,
} from "@/services/posService";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getPosSession();
    return NextResponse.json({
      data: listStaffOrders(session),
      next_cursor: null,
    });
  } catch (error) {
    return handleV1Error(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getPosSession();
    const input = walkInOrderSchema.parse(await request.json());
    const order = await createWalkInOrder(session, input);
    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    return handleV1Error(error);
  }
}
