import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { users } from "@/db/schema";
import {
  normalizeAerosUsername,
  verifyBridgeSecret,
} from "@/lib/pixelized-gems-bridge";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = verifyBridgeSecret(request.headers.get("x-pg-bridge-secret"));
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const username = normalizeAerosUsername(
    request.nextUrl.searchParams.get("username"),
  );
  if (!username) {
    return NextResponse.json(
      { error: "Missing required ?username= query parameter." },
      { status: 400 },
    );
  }

  await ensureV5SchemaMigrated();
  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      balance: users.balance,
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

  return NextResponse.json({ balance: user.balance }, { status: 200 });
}
