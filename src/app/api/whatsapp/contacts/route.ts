import { NextRequest, NextResponse } from "next/server";
import { WhatsAppController } from "@/controllers/whatsappController";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q") || undefined;
    const result = await WhatsAppController.getContacts(q);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
