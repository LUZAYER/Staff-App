import { getCurrentUser } from "@/lib/auth";
import { getSettingsMap } from "@/lib/db";
import { ensureBootstrapped } from "@/lib/bootstrap";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicFooter } from "@/components/PublicFooter";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  ensureBootstrapped();
  const user = await getCurrentUser();
  const settings = getSettingsMap();

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader user={user} />
      <main className="flex-1">{children}</main>
      <PublicFooter settings={settings} />
    </div>
  );
}
