import { NextResponse } from "next/server";
import { AnalyticsController } from "@/controllers/analyticsController";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await AnalyticsController.getDashboardSummary();
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
