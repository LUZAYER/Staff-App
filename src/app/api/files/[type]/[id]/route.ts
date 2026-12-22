import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ error: "File not available in local storage on serverless runtime." }, { status: 404 });
}
