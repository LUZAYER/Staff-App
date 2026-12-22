"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn-outline inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
    >
      <Printer className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
