import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AerosLogo } from "@/components/logo";
import { RegisterForm } from "@/components/forms/register-form";
import { MAINTENANCE_MODE } from "@/lib/maintenance";
import { MaintenanceView } from "@/components/maintenance-view";

export const metadata: Metadata = {
  title: "Join Platform",
  description: "Create your Aeros Pay citizen account to hold whole-number Aeros, redeem Pixelized Games promo codes, and access the marketplace.",
  alternates: { canonical: "/register" },
};

export default async function RegisterPage() {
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
          <h1 className="mt-4 text-xl font-semibold">Create your account</h1>
        </div>
        <div className="card p-6">
          <RegisterForm />
        </div>
        <p className="mt-6 text-center text-sm text-muted">
          Already registered?{" "}
          <Link href="/login" className="font-medium text-foreground underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
