import { ShieldCheck } from "lucide-react";

export default function GlobalLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="card-surface flex flex-col items-center gap-4 px-10 py-8 shadow-sm">
        <div className="relative flex h-16 w-16 items-center justify-center">
          {/* Outer rotating institutional ring */}
          <div className="absolute inset-0 rounded-full border-[3px] border-[#dfe4de] border-t-[#14452f] border-r-[#2d8a60] animate-spin" />
          {/* Inner static crest */}
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#eaf2ed] text-[#14452f]">
            <ShieldCheck className="h-6 w-6 animate-pulse" />
          </div>
        </div>

        <div className="text-center">
          <div className="text-base font-bold text-[#14271e]">
            স্টাফ কল্যাণ সমিতি
          </div>
          <div className="mt-1 flex items-center justify-center gap-1.5 text-sm font-medium text-[#5b665f]">
            <span>তথ্য লোড হচ্ছে</span>
            <span className="inline-flex gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#14452f] animate-bounce [animation-delay:0ms]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#14452f] animate-bounce [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#14452f] animate-bounce [animation-delay:300ms]" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
