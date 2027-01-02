import { NextRequest, NextResponse } from "next/server";
import { WhatsAppController } from "@/controllers/whatsappController";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id") || "";
  const sessionId = request.nextUrl.searchParams.get("sessionId");
  const media = WhatsAppController.getMedia(id, sessionId);

  if (!media) {
    return NextResponse.json({ success: false, error: "Media not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(media.buffer), {
    status: 200,
    headers: {
      "Content-Type": media.mimeType || "application/octet-stream",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
