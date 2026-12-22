export default function GlobalLoading() {
  return (
    <div className="flex min-h-[55vh] items-center justify-center p-8">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-[#dfe4de] border-t-[#14452f]" />
        <p className="text-xs font-medium text-[#5b665f]">লোড হচ্ছে... / Loading...</p>
      </div>
    </div>
  );
}
