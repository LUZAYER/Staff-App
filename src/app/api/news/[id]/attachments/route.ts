import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Connect a Supabase Storage bucket to enable cloud attachment uploads on Vercel." },
    { status: 501 }
  );
}
