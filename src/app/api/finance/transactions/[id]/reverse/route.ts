import { NextRequest, NextResponse } from "next/server";
import { logAudit, requireApiRole } from "@/lib/auth";
import { reverseFinancialTransaction } from "@/lib/finance";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiRole(["super_admin", "accountant"]);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const txId = Number(id);
  const body = await req.json().catch(() => ({}));
  const reason = String(body?.reason || "Administrative adjustment / correction").trim();

  try {
    const result = reverseFinancialTransaction(txId, reason, auth.user.id);
    logAudit({
      actor: auth.user,
      action: "TRANSACTION_REVERSED",
      entityType: "transaction",
      entityId: txId,
      details: { reason, reversalEntryNo: result.reversalEntryNo },
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reverse transaction" },
      { status: 400 }
    );
  }
}
