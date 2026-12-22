import { PublicQuoteView } from "@/components/public-quote-view";
import { getQuoteByTokenAndMarkViewed } from "@/core/workflow";
import { getSeededDbContext } from "@/db/ensure-ready";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function PublicQuotePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const ctx = getSeededDbContext();
  const quote = getQuoteByTokenAndMarkViewed(ctx, token);
  if (!quote) {
    notFound();
  }
  return <PublicQuoteView initialQuote={quote} />;
}
