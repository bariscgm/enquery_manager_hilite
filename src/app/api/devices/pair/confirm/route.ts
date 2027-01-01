import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { DeviceController } from "@/controllers/deviceController";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const cookieStore = await cookies();
    const existingToken = cookieStore.get("eq_device_token")?.value;

    const result = await DeviceController.confirmPairing(body.code, request.headers, {
      deviceName: body.deviceName,
      isRemembered: body.isRemembered !== undefined ? Boolean(body.isRemembered) : true,
      existingToken,
    });

    if (!result.success) {
      return NextResponse.json(result, { status: result.status || 400 });
    }

    const response = NextResponse.json(result);
    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.nextUrl.protocol === "https:";

    if (result.data?.device?.token) {
      response.cookies.set("eq_device_token", result.data.device.token, {
        httpOnly: true,
        secure: isHttps,
        sameSite: "lax",
        maxAge: result.data.device.isRemembered ? 365 * 24 * 60 * 60 : 24 * 60 * 60,
        path: "/",
      });
    }

    return response;
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
