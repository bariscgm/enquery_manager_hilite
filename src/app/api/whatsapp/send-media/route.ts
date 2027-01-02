import { NextRequest, NextResponse } from "next/server";
import { WhatsAppController } from "@/controllers/whatsappController";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const phone = String(formData.get("phone") || "");
    const sessionId = formData.get("sessionId") ? String(formData.get("sessionId")) : undefined;
    const mediaTypeRaw = String(formData.get("mediaType") || "image");
    const caption = formData.get("caption") ? String(formData.get("caption")) : undefined;
    const ptt = formData.get("ptt") !== "false";
    const file = formData.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ success: false, error: "Media file is required" }, { status: 400 });
    }

    const mediaType: "image" | "audio" = mediaTypeRaw === "audio" ? "audio" : "image";
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType =
      file.type || (mediaType === "image" ? "image/jpeg" : "audio/ogg; codecs=opus");

    const result = await WhatsAppController.sendMedia({
      phone,
      buffer,
      mimeType,
      mediaType,
      caption,
      ptt,
      sessionId,
    });

    return NextResponse.json(result, { status: (result as any).status || 200 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
