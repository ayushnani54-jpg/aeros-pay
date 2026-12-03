import "server-only";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { governmentPublicContent, type GovernmentPublicContent } from "@/db/schema";
import { asc, eq } from "drizzle-orm";

export const DEFAULT_PUBLIC_CONTENT: Record<string, { value: string; label: string; isPrivate: boolean }> = {
  support_email: {
    value: "aerospayofficial@gmail.com",
    label: "Official Support Email",
    isPrivate: false,
  },
  support_phone: {
    value: "919477081764",
    label: "Official Support Phone / WhatsApp",
    isPrivate: false,
  },
  instagram_url: {
    value: "https://ig.me/j/z4UsyUJYrbo8xeH3/",
    label: "Instagram Community",
    isPrivate: false,
  },
  intridium_url: {
    value: "https://intridium.com/d/aerospaypublic",
    label: "Intridium Community",
    isPrivate: false,
  },
  public_dock_url: {
    value: "https://docs.aerospay.com",
    label: "Public Documentation & Dock",
    isPrivate: false,
  },
  private_dock_url: {
    value: "https://docs.aerospay.com/members",
    label: "Member Private Updates Dock",
    isPrivate: true,
  },
};

export async function getPublicCommunityContent(): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const [key, item] of Object.entries(DEFAULT_PUBLIC_CONTENT)) {
    if (!item.isPrivate) {
      result[key] = item.value;
    }
  }

  try {
    await ensureV5SchemaMigrated();
    const rows = await db
      .select()
      .from(governmentPublicContent)
      .where(eq(governmentPublicContent.enabled, true))
      .orderBy(asc(governmentPublicContent.sortOrder));

    for (const row of rows) {
      if (!row.isPrivate) {
        if (
          row.key === "whatsapp_community_url" ||
          row.key === "whatsapp_group_url" ||
          row.key === "interdream_url"
        ) {
          continue;
        }
        if (
          row.key === "support_email" &&
          (row.value === "support@aerospay.com" || row.value === "aerospay.official@gmail.com")
        ) {
          result[row.key] = DEFAULT_PUBLIC_CONTENT.support_email.value;
        } else if (
          row.key === "instagram_url" &&
          row.value === "https://instagram.com/aerospay"
        ) {
          result[row.key] = DEFAULT_PUBLIC_CONTENT.instagram_url.value;
        } else {
          result[row.key] = row.value;
        }
      }
    }
  } catch (err) {
    console.warn("[public-content] Falling back to default community content:", err);
  }

  return result;
}

export async function getAllGovernmentContent(): Promise<GovernmentPublicContent[]> {
  try {
    await ensureV5SchemaMigrated();
    const rows = await db
      .select()
      .from(governmentPublicContent)
      .orderBy(asc(governmentPublicContent.sortOrder));

    if (rows.length === 0) {
      return Object.entries(DEFAULT_PUBLIC_CONTENT).map(([key, item], idx) => ({
        key,
        value: item.value,
        label: item.label,
        enabled: true,
        isPrivate: item.isPrivate,
        sortOrder: idx + 1,
        updatedBy: "SYSTEM_DEFAULT",
        updatedAt: new Date(),
      }));
    }
    const deprecatedKeys = new Set([
      "whatsapp_community_url",
      "whatsapp_group_url",
      "interdream_url",
    ]);
    const filtered = rows
      .filter((r) => !deprecatedKeys.has(r.key))
      .map((r) =>
        r.key === "instagram_url" && r.value === "https://instagram.com/aerospay"
          ? { ...r, value: DEFAULT_PUBLIC_CONTENT.instagram_url.value }
          : r
      );

    if (!filtered.some((r) => r.key === "intridium_url")) {
      filtered.push({
        key: "intridium_url",
        value: DEFAULT_PUBLIC_CONTENT.intridium_url.value,
        label: DEFAULT_PUBLIC_CONTENT.intridium_url.label,
        enabled: true,
        isPrivate: false,
        sortOrder: 3,
        updatedBy: "SYSTEM_DEFAULT",
        updatedAt: new Date(),
      });
    }
    return filtered;
  } catch (err) {
    console.warn("[public-content] Falling back to defaults:", err);
    return Object.entries(DEFAULT_PUBLIC_CONTENT).map(([key, item], idx) => ({
      key,
      value: item.value,
      label: item.label,
      enabled: true,
      isPrivate: item.isPrivate,
      sortOrder: idx + 1,
      updatedBy: "SYSTEM_DEFAULT",
      updatedAt: new Date(),
    }));
  }
}
