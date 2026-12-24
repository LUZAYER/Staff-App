import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "EMI entry is managed by administrators only. Members can request loans only." },
    { status: 403 }
  );
}
