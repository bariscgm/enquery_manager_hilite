import { NextResponse } from "next/server";
import { WhatsAppController } from "@/controllers/whatsappController";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await WhatsAppController.getInbox();
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
