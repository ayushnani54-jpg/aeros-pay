import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { effectiveUserStatus } from "@/lib/status";
import {
  BridgeConfigError,
  buildPixelizedGemsConnectUrl,
} from "@/lib/pixelized-gems-bridge";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url), { status: 302 });
  }

  if (effectiveUserStatus(user) === "BANNED") {
    return NextResponse.redirect(new URL("/banned", request.url), { status: 302 });
  }

  try {
    const targetUrl = buildPixelizedGemsConnectUrl({
      aerosUserId: user.id,
      aerosUsername: user.username,
      aerosBalance: user.balance,
      returnUrl: "https://aerospay.vercel.app/games",
    });

    return NextResponse.redirect(targetUrl, { status: 302 });
  } catch (err) {
    if (err instanceof BridgeConfigError) {
      return NextResponse.redirect(
        new URL("/games?bridgeError=not_configured", request.url),
        { status: 302 },
      );
    }
    return NextResponse.redirect(
      new URL("/games?bridgeError=failed", request.url),
      { status: 302 },
    );
  }
}
