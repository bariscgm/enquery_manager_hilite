import { NextRequest, NextResponse } from "next/server";
import { DeviceController } from "@/controllers/deviceController";

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const result = await DeviceController.revoke(params.id);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
