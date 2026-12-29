import { NextRequest, NextResponse } from "next/server";
import { DeviceController } from "@/controllers/deviceController";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token, isRemembered } = body;
    if (!token) {
      return NextResponse.json({ success: false, error: "Token is required" }, { status: 400 });
    }
    const result = await DeviceController.toggleRemember(token, isRemembered);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
