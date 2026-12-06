import "server-only";

/**
 * Server-only bridge between Aeros Pay and Pixelized Gems.
 *
 * Reads live game catalog & DB counts via GitHub API (with TTL caching and
 * strict request timeouts to avoid GitHub rate limits) and communicates with
 * Pixelized Gems' /api/control-room endpoint using server-side credentials.
 */

export interface PixelizedGameItem {
  id: string;
  type: "game" | "site";
  title: string;
  description: string;
  url: string;
  thumbnail: string;
}

export interface PixelizedPromoRecord {
  code: string;
  gameId: string;
  rewardType: "diamonds" | "aeros" | "both";
  diamondsAmount: number;
  aerosAmount: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string | null;
  createdAt: string;
  createdBy?: string;
  note?: string;
  source?: string;
  username?: string;
  redeemed?: boolean;
}

export interface PixelizedUserSummary {
  username: string;
  diamonds: number;
  totalEarned: number;
  gamesCompleted: number;
  createdAt?: string;
}

export interface PixelizedMysteryBox {
  id: string;
  name: string;
  tier: string;
  diamondCost: number;
  minDiamonds: number;
  maxDiamonds: number;
  minAeros: number;
  maxAeros: number;
  active: boolean;
  updatedAt: string;
}

export interface PixelizedGemsOverview {
  connected: boolean;
  controlApiReachable: boolean;
  githubReachable: boolean;
  repoFullName: string;
  publicUrl: string;
  userCount: number;
  promoCount: number;
  activePromoCount: number;
  users: PixelizedUserSummary[];
  games: PixelizedGameItem[];
  promos: PixelizedPromoRecord[];
  mysteryBoxes: PixelizedMysteryBox[];
  error?: string;
  fetchedAt: string;
}

const DEFAULT_GAMES: PixelizedGameItem[] = [
  {
    id: "dungeon-of-pokemon",
    type: "game",
    title: "Dungeon of Pokémon",
    description: "A 2D pixel-art action platformer with bow, bombs, and flintlock.",
    url: "https://pixelizedgems.vercel.app/games/dungeon-of-pokemon/index.html",
    thumbnail: "https://pixelizedgems.vercel.app/assets/thumbnails/dungeon-of-pokemon.jpg",
  },
  {
    id: "dungeon-of-pokemon-part-2",
    type: "game",
    title: "Dungeon of Pokémon Part 2",
    description: "Echoes of the Astral Rift — 6-region open-world 2D action RPG with wild Pokémon catching & companions.",
    url: "https://pixelizedgems.vercel.app/games/dungeon-of-pokemon-part-2/index.html",
    thumbnail: "https://pixelizedgems.vercel.app/assets/thumbnails/dungeon-of-pokemon-part-2.jpg",
  },
  {
    id: "chaoss",
    type: "game",
    title: "CHAOSS",
    description:
      "Chaotic chess where pieces glide freely unless blocked—and random explosions shatter the board.",
    url: "https://pixelizedgems.vercel.app/games/chaoss/index.html",
    thumbnail: "https://pixelizedgems.vercel.app/assets/thumbnails/chaoss.jpg",
  },
  {
    id: "winter-2026-goodwills",
    type: "site",
    title: "Winter 2026 · Christmas & New Year 2027",
    description:
      "From autumn puja lights and 3 AM exam desks to snowy horizons and glowing Indian galiyas.",
    url: "https://pixelizedgems.vercel.app/games/winter-2026-goodwills/index.html",
    thumbnail: "https://pixelizedgems.vercel.app/assets/thumbnails/winter-2026-goodwills.jpg",
  },
];

const FETCH_TIMEOUT_MS = 8000;

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

const gamesCache: { entry?: CacheEntry<PixelizedGameItem[]> } = {};
const overviewCache: { entry?: CacheEntry<PixelizedGemsOverview> } = {};

export function invalidatePixelizedGemsCache(): void {
  delete gamesCache.entry;
  delete overviewCache.entry;
}

function getConfig() {
  const pat = process.env.PIXELIZED_GEMS_GITHUB_PAT || "";
  const owner = process.env.PIXELIZED_GEMS_GITHUB_OWNER || "ayushnani54-jpg";
  const repo = process.env.PIXELIZED_GEMS_GITHUB_REPO || "pixelized-gems";
  const publicUrl = (
    process.env.PIXELIZED_GEMS_URL || "https://pixelizedgems.vercel.app"
  ).replace(/\/+$/, "");
  const controlCode = process.env.PIXELIZED_GEMS_CONTROL_CODE || "";
  return { pat, owner, repo, publicUrl, controlCode };
}

async function fetchGitHubJson<T>(path: string): Promise<T | null> {
  const { pat } = getConfig();
  if (!pat) return null;

  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${pat}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "Aeros-Pay-Control-Room",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!res.ok) return null;
  return (await res.json()) as T;
}

export async function fetchPixelizedGemsGames(): Promise<PixelizedGameItem[]> {
  const now = Date.now();
  if (gamesCache.entry && gamesCache.entry.expiresAt > now) {
    return gamesCache.entry.value;
  }

  const { owner, repo, publicUrl } = getConfig();
  try {
    const file = await fetchGitHubJson<{ content?: string }>(
      `/repos/${owner}/${repo}/contents/data/projects.json`,
    );
    if (file?.content) {
      const raw = Buffer.from(file.content, "base64").toString("utf8");
      const parsed = JSON.parse(raw) as Array<{
        id?: string;
        type?: string;
        title?: string;
        description?: string;
        url?: string;
        thumbnail?: string;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const items: PixelizedGameItem[] = parsed.map((p) => {
          const rawUrl = String(p.url || "");
          const rawThumb = String(p.thumbnail || "");
          return {
            id: String(p.id || ""),
            type: p.type === "site" ? "site" : "game",
            title: String(p.title || p.id || "Untitled"),
            description: String(p.description || ""),
            url: rawUrl.startsWith("http")
              ? rawUrl
              : `${publicUrl}/${rawUrl.replace(/^\.\//, "")}`,
            thumbnail: rawThumb.startsWith("http")
              ? rawThumb
              : `${publicUrl}/${rawThumb.replace(/^\.\//, "")}`,
          };
        });
        gamesCache.entry = { expiresAt: now + 30_000, value: items };
        return items;
      }
    }
  } catch {
    // Fall back to default catalog
  }

  return DEFAULT_GAMES;
}

async function fetchControlRoomApi<T>(
  method: "GET" | "POST",
  queryOrBody?: string | Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const { publicUrl, controlCode } = getConfig();
  if (!controlCode) {
    return { ok: false, status: 500, error: "PIXELIZED_GEMS_CONTROL_CODE not configured" };
  }

  const url =
    method === "GET"
      ? `${publicUrl}/api/control-room${typeof queryOrBody === "string" ? queryOrBody : ""}`
      : `${publicUrl}/api/control-room`;

  try {
    const res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        "x-aeros-control-code": controlCode,
      },
      body: method === "POST" && typeof queryOrBody === "object" ? JSON.stringify(queryOrBody) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    const json = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json.error || `Control Room API returned ${res.status}`,
      };
    }
    return { ok: true, status: res.status, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err instanceof Error ? err.message : "Failed to reach Pixelized Gems Control Room API",
    };
  }
}

export async function fetchPixelizedGemsOverview(
  forceRefresh = false,
): Promise<PixelizedGemsOverview> {
  const now = Date.now();
  if (!forceRefresh && overviewCache.entry && overviewCache.entry.expiresAt > now) {
    return overviewCache.entry.value;
  }

  const { pat, owner, repo, publicUrl } = getConfig();
  const games = await fetchPixelizedGemsGames();

  // 1. Try authoritative Control Room API on pixelizedgems.vercel.app
  const apiRes = await fetchControlRoomApi<{
    users?: PixelizedUserSummary[];
    userCount?: number;
    promos?: PixelizedPromoRecord[];
    mysteryBoxes?: PixelizedMysteryBox[];
  }>("GET", "?action=overview");

  // 2. Also query GitHub db tree via PAT for resilient user/promo counts
  let githubReachable = false;
  let ghUserCount = 0;
  let ghPromoCount = 0;
  if (pat) {
    try {
      const tree = await fetchGitHubJson<{ tree?: Array<{ path: string; type: string }> }>(
        `/repos/${owner}/${repo}/git/trees/db?recursive=1`,
      );
      if (tree?.tree) {
        githubReachable = true;
        ghUserCount = tree.tree.filter(
          (t) => t.type === "blob" && t.path.startsWith("db/users/") && t.path.endsWith(".json"),
        ).length;
        ghPromoCount = tree.tree.filter(
          (t) => t.type === "blob" && t.path.startsWith("db/promos/") && t.path.endsWith(".json"),
        ).length;
      }
    } catch {
      githubReachable = false;
    }
  }

  const promos = apiRes.ok && Array.isArray(apiRes.data?.promos) ? apiRes.data.promos : [];
  const users = apiRes.ok && Array.isArray(apiRes.data?.users) ? apiRes.data.users : [];
  const mysteryBoxes =
    apiRes.ok && Array.isArray(apiRes.data?.mysteryBoxes) ? apiRes.data.mysteryBoxes : [];

  const nowMs = Date.now();
  const activePromoCount = promos.filter((p) => {
    if (!p.active) return false;
    if (p.expiresAt && Date.parse(p.expiresAt) <= nowMs) return false;
    if (p.maxUses > 0 && p.usedCount >= p.maxUses) return false;
    return true;
  }).length;

  const overview: PixelizedGemsOverview = {
    connected: Boolean(pat) || apiRes.ok,
    controlApiReachable: apiRes.ok,
    githubReachable,
    repoFullName: `${owner}/${repo}`,
    publicUrl,
    userCount: apiRes.ok ? (apiRes.data?.userCount ?? users.length) : ghUserCount,
    promoCount: apiRes.ok ? promos.length : ghPromoCount,
    activePromoCount,
    users,
    games,
    promos,
    mysteryBoxes,
    error: apiRes.ok ? undefined : apiRes.error,
    fetchedAt: new Date().toISOString(),
  };

  overviewCache.entry = { expiresAt: now + 15_000, value: overview };
  return overview;
}

export async function createLivePixelizedGemsPromo(params: {
  code: string;
  gameId: string;
  rewardType: "diamonds" | "aeros" | "both";
  diamondsAmount: number;
  aerosAmount: number;
  expirationDays: number;
  maxUses: number;
  note?: string;
  createdBy: string;
}): Promise<{ ok: boolean; promo?: PixelizedPromoRecord; error?: string }> {
  invalidatePixelizedGemsCache();
  const res = await fetchControlRoomApi<{ promo?: PixelizedPromoRecord }>("POST", {
    action: "create-promo",
    ...params,
  });
  if (!res.ok) {
    return { ok: false, error: res.error || "Failed to execute promo code on Pixelized Gems." };
  }
  return { ok: true, promo: res.data?.promo };
}

export async function toggleLivePixelizedGemsPromo(params: {
  code: string;
  active: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  invalidatePixelizedGemsCache();
  const res = await fetchControlRoomApi("POST", {
    action: "toggle-promo",
    code: params.code,
    active: params.active,
  });
  return res.ok ? { ok: true } : { ok: false, error: res.error };
}

export async function upsertLivePixelizedGemsMysteryBox(params: {
  id?: string;
  name: string;
  tier: string;
  diamondCost: number;
  minDiamonds: number;
  maxDiamonds: number;
  minAeros: number;
  maxAeros: number;
  active: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  invalidatePixelizedGemsCache();
  const res = await fetchControlRoomApi("POST", {
    action: "upsert-mystery-box",
    ...params,
  });
  return res.ok ? { ok: true } : { ok: false, error: res.error };
}
