import type { Metadata } from "next";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { count } from "drizzle-orm";
import { APP_NAME } from "@/lib/constants";
import { InteractivePreview } from "@/components/preview/interactive-preview";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Interactive Economy Preview · ${APP_NAME}`,
  description:
    "Explore an interactive template preview of the Aeros Pay citizen wallet, payments, marketplace, companies, jobs, stocks, and Aeros Media before applying.",
};

export default async function PublicPreviewPage() {
  let activeCitizensCount = 0;
  try {
    const [row] = await db.select({ c: count() }).from(users);
    activeCitizensCount = row?.c ?? 0;
  } catch {
    activeCitizensCount = 0;
  }

  return <InteractivePreview activeCitizensCount={activeCitizensCount} />;
}
