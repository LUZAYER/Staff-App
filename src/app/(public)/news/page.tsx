import { requirePageAuth } from "@/lib/auth";
import { NewsFeedClient } from "@/components/NewsFeedClient";

export default async function NewsPage() {
  await requirePageAuth();
  return <NewsFeedClient initialCategory="all" />;
}
