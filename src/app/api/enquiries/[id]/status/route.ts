import { NextRequest, NextResponse } from "next/server";
import { EnquiryController } from "@/controllers/enquiryController";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const result = await EnquiryController.updateStatus(params.id, body);
    return NextResponse.json(result, { status: result.status || 200 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
