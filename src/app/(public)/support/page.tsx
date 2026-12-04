import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { SupportForm } from "@/components/support/support-form";
import { getPublicCommunityContent } from "@/lib/public-content";
import { AerosLogo } from "@/components/logo";
import { HamburgerMenu } from "@/components/v6/hamburger-menu";
import {
  APP_NAME,
  OFFICIAL_SUPPORT_EMAIL,
  OFFICIAL_SUPPORT_PHONE,
  OFFICIAL_SUPPORT_PHONE_DISPLAY,
} from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const user = await getCurrentUser();
  const communityContent = await getPublicCommunityContent();
  const supportEmail = communityContent.support_email || OFFICIAL_SUPPORT_EMAIL;
  const supportPhone = communityContent.support_phone || OFFICIAL_SUPPORT_PHONE;
  const cleanPhone = supportPhone.replace(/[^0-9]/g, "");
  const web3FormsKey = (
    process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY ||
    process.env.WEB3FORMS_ACCESS_KEY ||
    ""
  ).trim();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href={user ? "/dashboard" : "/"} className="flex items-center gap-2">
            <AerosLogo size={28} />
            <span className="font-bold tracking-tight">{APP_NAME}</span>
          </Link>
          <HamburgerMenu isAuthenticated={Boolean(user)} />
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Contact &amp; Support Desk
          </h1>
          <p className="text-sm text-muted">
            Help &amp; Support, Platform Feedback, Improvement / Feature Requests, and Bug Reports — all routed directly to our support team.
          </p>
        </div>

        <SupportForm
          defaultEmail={user?.authEmail || user?.publicContactEmail || ""}
          username={user?.username || ""}
          web3FormsKey={web3FormsKey}
        />

        <div className="card p-5 bg-surface/50 border-border space-y-2">
          <h4 className="text-sm font-semibold text-foreground">Direct Email &amp; Phone Support</h4>
          <p className="text-xs text-muted leading-relaxed">
            In addition to this form, you can email support operations directly at{" "}
            <a href={`mailto:${supportEmail}`} className="font-semibold text-foreground underline">
              {supportEmail}
            </a>{" "}
            or reach us on phone/WhatsApp at{" "}
            <a href={`https://wa.me/${cleanPhone}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-foreground underline">
              {OFFICIAL_SUPPORT_PHONE_DISPLAY}
            </a>
            . Every ticket receives a permanent reference code for tracking.
          </p>
        </div>
      </div>
    </div>
  );
}
