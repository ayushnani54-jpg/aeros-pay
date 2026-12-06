import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { users } from "@/db/schema";
import {
  normalizeAerosUsername,
  verifyBridgeRequest,
} from "@/lib/pixelized-gems-bridge";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const username = normalizeAerosUsername(
    request.nextUrl.searchParams.get("username") ||
      request.nextUrl.searchParams.get("aerosUsername"),
  );

  const auth = await verifyBridgeRequest(request.headers, {
    op: "wallet",
    aerosUsername: username || undefined,
  });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!username) {
    return NextResponse.json(
      { error: "Missing required ?username= query parameter." },
      { status: 400 },
    );
  }

  const pgUsername = (request.nextUrl.searchParams.get("pgUsername") || "")
    .trim()
    .replace(/^@+/, "");

  await ensureV5SchemaMigrated();
  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      balance: users.balance,
      pixelizedGemsUsername: users.pixelizedGemsUsername,
    })
    .from(users)
    .where(eq(users.username, username))
    .limit(1);

  if (!user) {
    return NextResponse.json(
      { error: "Citizen account not found." },
      { status: 404 },
    );
  }

  if (!user.pixelizedGemsUsername) {
    return NextResponse.json(
      { error: "Citizen account is not linked to Pixelized Gems." },
      { status: 403 },
    );
  }

  if (
    pgUsername &&
    user.pixelizedGemsUsername.toLowerCase() !== pgUsername.toLowerCase()
  ) {
    return NextResponse.json(
      { error: "Linked Pixelized Gems account mismatch." },
      { status: 403 },
    );
  }

  return NextResponse.json(
    { balance: user.balance, pgUsername: user.pixelizedGemsUsername },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
