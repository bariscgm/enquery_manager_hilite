import { NextResponse } from "next/server";
import { EnquiryController } from "@/controllers/enquiryController";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await EnquiryController.getUpcomingDeliveries();
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
