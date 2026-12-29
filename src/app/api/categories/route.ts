import { NextRequest, NextResponse } from "next/server";
import { CategoryController } from "@/controllers/categoryController";

export async function GET() {
  try {
    const result = await CategoryController.list();
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = await CategoryController.create(body);
    return NextResponse.json(result, { status: result.status || 200 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
