import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AerosLogo } from "@/components/logo";
import { LoginForm } from "@/components/forms/login-form";
import { MAINTENANCE_MODE } from "@/lib/maintenance";
import { MaintenanceView } from "@/components/maintenance-view";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your Aeros Pay citizen wallet to send Aeros, redeem promo codes, and manage corporate accounts.",
  alternates: { canonical: "/login" },
};

export default async function LoginPage() {
  if (MAINTENANCE_MODE) {
    return <MaintenanceView />;
  }

  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <AerosLogo size={40} />
          <h1 className="mt-4 text-xl font-semibold">Log in to Aeros Pay</h1>
        </div>
        <div className="card p-6">
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-sm text-muted">
          New here?{" "}
          <Link href="/register" className="font-medium text-foreground underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
