import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Deposit entry is managed by administrators only." },
    { status: 403 }
  );
}
