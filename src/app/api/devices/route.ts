import { NextRequest, NextResponse } from "next/server";
import { DeviceController } from "@/controllers/deviceController";
import { cookies } from "next/headers";

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const currentToken = cookieStore.get("eq_device_token")?.value;
    const result = await DeviceController.list(currentToken);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const currentToken = cookieStore.get("eq_device_token")?.value;
    const result = await DeviceController.syncDevice(request.headers, currentToken);

    const response = NextResponse.json(result);

    // Set cookie for 1 year if device token registered
    if (result.success && result.data?.token) {
      const isHttps =
        request.headers.get("x-forwarded-proto") === "https" ||
        request.nextUrl.protocol === "https:";

      response.cookies.set("eq_device_token", result.data.token, {
        httpOnly: true,
        secure: isHttps,
        sameSite: "lax",
        maxAge: 365 * 24 * 60 * 60, // 1 year remember duration
        path: "/",
      });
    }

    return response;
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
