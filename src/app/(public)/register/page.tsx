import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AerosLogo } from "@/components/logo";
import { RegisterForm } from "@/components/forms/register-form";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { MAINTENANCE_MODE } from "@/lib/maintenance";
import { MaintenanceView } from "@/components/maintenance-view";

export const metadata: Metadata = {
  title: "Join Platform",
  description:
    "Create your Aeros Pay citizen account with instant email verification, hold whole-number Aeros, and access the marketplace.",
  alternates: { canonical: "/register" },
};

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  if (MAINTENANCE_MODE) {
    return <MaintenanceView />;
  }

  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  const params = await searchParams;
  const referralCode =
    typeof params.ref === "string"
      ? params.ref.trim().toLowerCase().replace(/[^a-z0-9_]/g, "")
      : "";

  return (
    <div className="flex flex-1 flex-col bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-md items-center justify-between px-4 pt-5 sm:px-6">
        <Link
          href="/"
          className="text-xs font-medium text-muted hover:text-foreground transition-colors"
        >
          ← Back to Aeros Pay
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex flex-col items-center">
            <AerosLogo size={40} />
            <h1 className="mt-4 text-xl font-semibold">Create your account</h1>
            <p className="mt-1 text-xs text-muted text-center">
              Instant verification via official Aeros Pay email — no waiting required.
            </p>
          </div>
          <div className="card p-5 sm:p-6">
            <RegisterForm initialRef={referralCode} />
          </div>
          <p className="mt-6 text-center text-sm text-muted">
            Already registered?{" "}
            <Link href="/login" className="font-medium text-foreground underline">
              Log in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
