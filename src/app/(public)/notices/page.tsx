import { getLangFromCookie, requirePageAuth } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { NewsFeedClient } from "@/components/NewsFeedClient";

export default async function NoticesPage() {
  await requirePageAuth();
  const lang = await getLangFromCookie();
  const dict = getDictionary(lang);
  return (
    <NewsFeedClient
      initialCategory="notices"
      title={dict.news.noticesTitle}
      subtitle={dict.news.noticesSubtitle}
    />
  );
}
