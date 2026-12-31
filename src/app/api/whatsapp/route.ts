import { NextResponse } from "next/server";
import { WhatsAppController } from "@/controllers/whatsappController";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await WhatsAppController.getStatus();
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST() {
  try {
    const result = await WhatsAppController.connect();
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const result = await WhatsAppController.disconnect();
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
