import { NextRequest, NextResponse } from "next/server";
import { WhatsAppController } from "@/controllers/whatsappController";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await WhatsAppController.requestPairingCode(body);
    return NextResponse.json(result, { status: (result as any).status || 200 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
