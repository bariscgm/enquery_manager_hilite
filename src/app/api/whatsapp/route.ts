import { NextRequest, NextResponse } from "next/server";
import { WhatsAppController } from "@/controllers/whatsappController";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sessionId = request.nextUrl.searchParams.get("sessionId");
    const result = await WhatsAppController.getStatus(sessionId);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    let body: { sessionId?: string; action?: string } = {};
    try {
      body = await request.json();
    } catch {
      // empty body ok
    }
    const createNew = body.action === "new";
    const result = await WhatsAppController.connect(body.sessionId, createNew);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const sessionId = request.nextUrl.searchParams.get("sessionId");
    const result = await WhatsAppController.disconnect(sessionId);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
