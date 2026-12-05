"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  createMediaPostAction,
  toggleMediaLikeAction,
  createMediaCommentAction,
  recordMediaShareAction,
  moderateMediaPostAction,
} from "@/actions/v5";
import {
  fetchCitizensDirectoryAction,
  type DirectoryCitizenItem,
} from "@/actions/friends";
import { FriendActionButton } from "@/components/v6/friend-action-button";
import { UserBadges } from "@/components/status-badge";
import { V5ActionForm } from "./action-feedback";
import {
  MEDIA_COMMENT_MAX_LENGTH,
  MEDIA_POST_MAX_LENGTH,
  MEDIA_RETENTION_DAYS,
} from "@/lib/constants";

export interface SerializedMediaComment {
  id: string;
  authorUsername: string;
  authorDisplayName: string;
  content: string;
  createdAt: string;
}

export interface SerializedMediaPost {
  id: string;
  postNumber: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  isOfficialGov: boolean;
  content: string;
  moderationStatus: "ACTIVE" | "FLAGGED" | "MODERATED_HIDDEN";
  moderatorReason: string | null;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  likedByMe: boolean;
  mentions: string[];
  comments: SerializedMediaComment[];
  createdAt: string;
  expiresAt: string;
}

function formatMediaTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatMediaDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function renderContentWithMentions(content: string) {
  const parts = content.split(/(@[a-zA-Z0-9_]{3,24})/g);
  return parts.map((part, idx) => {
    if (/^@[a-zA-Z0-9_]{3,24}$/.test(part)) {
      const handle = part.slice(1).toLowerCase();
      return (
        <Link
          key={idx}
          href={`/u/${encodeURIComponent(handle)}`}
          className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-xs font-semibold text-foreground hover:underline"
        >
          {part}
        </Link>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function AerosMediaFeedClient({
  posts,
  currentUsername,
  canModerate = false,
  initialCitizens = [],
  totalCitizens = 0,
  initialCitizensHasMore = false,
}: {
  posts: SerializedMediaPost[];
  currentUsername: string;
  canModerate?: boolean;
  initialCitizens?: DirectoryCitizenItem[];
  totalCitizens?: number;
  initialCitizensHasMore?: boolean;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [activeTab, setActiveTab] = useState<"feed" | "citizens">("feed");
  const [charCount, setCharCount] = useState(0);
  const [hasPostContent, setHasPostContent] = useState(false);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [filterMention, setFilterMention] = useState<string>("");

  // Citizens Directory state (scroll-to-load)
  const [citizens, setCitizens] = useState<DirectoryCitizenItem[]>(initialCitizens);
  const [citizensTotal, setCitizensTotal] = useState(totalCitizens);
  const [citizensHasMore, setCitizensHasMore] = useState(initialCitizensHasMore);
  const [citizensLoading, setCitizensLoading] = useState(false);
  const [citizenSearch, setCitizenSearch] = useState("");
  const [appliedCitizenSearch, setAppliedCitizenSearch] = useState("");
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const loadMoreCitizens = useCallback(
    async (reset = false, queryOverride?: string) => {
      if (citizensLoading) return;
      setCitizensLoading(true);
      try {
        const nextOffset = reset ? 0 : citizens.length;
        const q = queryOverride !== undefined ? queryOverride : appliedCitizenSearch;
        const res = await fetchCitizensDirectoryAction({
          offset: nextOffset,
          limit: 10,
          query: q,
        });
        if (res.ok) {
          setCitizensTotal(res.data.totalCitizens);
          setCitizensHasMore(res.data.hasMore);
          setCitizens((prev) => (reset ? res.data.items : [...prev, ...res.data.items]));
        }
      } finally {
        setCitizensLoading(false);
      }
    },
    [citizensLoading, citizens.length, appliedCitizenSearch],
  );

  useEffect(() => {
    if (activeTab !== "citizens" || !citizensHasMore) return;
    const node = loadMoreRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !citizensLoading && citizensHasMore) {
          void loadMoreCitizens(false);
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [activeTab, citizensHasMore, citizensLoading, loadMoreCitizens]);

  // Sync character counter when V5ActionForm's onSuccessReset calls native form.reset()
  useEffect(() => {
    const form = textareaRef.current?.form;
    if (!form) return;
    const onReset = () => {
      setCharCount(0);
      setHasPostContent(false);
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  const nearLimit = charCount >= Math.floor(MEDIA_POST_MAX_LENGTH * 0.9);
  const normalizedFilter = filterMention.trim().toLowerCase().replace(/^@/, "");

  const filteredPosts = normalizedFilter
    ? posts.filter(
        (p) =>
          p.mentions.includes(normalizedFilter) ||
          p.authorUsername.toLowerCase().includes(normalizedFilter),
      )
    : posts;

  return (
    <div className="space-y-5">
      {/* Clean Compact Aeros Media Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Aeros Media</h1>
            <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted">
              {MEDIA_RETENTION_DAYS}-Day Feed
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Text-only community feed &amp; citizen directory. Mention citizens with{" "}
            <code className="font-mono">@username</code>.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-surface p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab("feed")}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              activeTab === "feed"
                ? "bg-foreground text-background shadow-sm"
                : "text-muted hover:text-foreground"
            }`}
          >
            Feed
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("citizens")}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              activeTab === "citizens"
                ? "bg-foreground text-background shadow-sm"
                : "text-muted hover:text-foreground"
            }`}
          >
            Citizens ({citizensTotal.toLocaleString()})
          </button>
        </div>
      </div>

      {activeTab === "citizens" ? (
        <section className="space-y-4">
          <div className="card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Citizens Directory ({citizensTotal.toLocaleString()})
                </h2>
                <p className="text-xs text-muted">
                  Only name and @username are shown. Government members appear at the top.
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAppliedCitizenSearch(citizenSearch.trim());
                void loadMoreCitizens(true, citizenSearch.trim());
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                type="search"
                value={citizenSearch}
                onChange={(e) => setCitizenSearch(e.target.value)}
                placeholder="Search citizens by name or @username..."
                className="input min-w-0 flex-1 text-xs"
              />
              <button type="submit" className="btn btn-secondary text-xs shrink-0">
                Search
              </button>
              {appliedCitizenSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setCitizenSearch("");
                    setAppliedCitizenSearch("");
                    void loadMoreCitizens(true, "");
                  }}
                  className="btn btn-secondary text-xs shrink-0"
                >
                  Clear
                </button>
              )}
            </form>
          </div>

          {citizens.length === 0 && !citizensLoading ? (
            <div className="card p-8 text-center text-sm text-muted">
              No citizens found matching your search.
            </div>
          ) : (
            <div className="card divide-y divide-border">
              {citizens.map((citizen) => (
                <div
                  key={citizen.id}
                  className="flex flex-col gap-2.5 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/u/${encodeURIComponent(citizen.username)}`}
                        className="font-semibold text-foreground hover:underline break-words"
                      >
                        {citizen.displayName}
                      </Link>
                      <UserBadges official={citizen.isOfficial} member={citizen.isGovMember} />
                      {citizen.isSelf && (
                        <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
                          You
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-xs text-muted">@{citizen.username}</p>
                  </div>

                  {!citizen.isSelf && (
                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        href={`/u/${encodeURIComponent(citizen.username)}`}
                        className="btn btn-secondary text-xs py-1.5 px-3"
                      >
                        Profile
                      </Link>
                      <FriendActionButton targetUserId={citizen.id} relation={citizen.relation} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {citizensHasMore && (
            <div ref={loadMoreRef} className="flex justify-center py-3">
              <button
                type="button"
                disabled={citizensLoading}
                onClick={() => void loadMoreCitizens(false)}
                className="btn btn-secondary text-xs"
              >
                {citizensLoading ? "Loading citizens…" : "Load more citizens"}
              </button>
            </div>
          )}
        </section>
      ) : (
        <>

      {/* Compose New Text-Only Post Card */}
      <div className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <h2 className="min-w-0 truncate text-sm font-semibold">
            Publish Text Post as @{currentUsername}
          </h2>
          <span
            aria-live={nearLimit ? "polite" : "off"}
            className={`shrink-0 text-[11px] tabular-nums ${
              nearLimit ? "font-semibold text-danger" : "text-muted"
            }`}
          >
            Text-only (no images) · {charCount}/{MEDIA_POST_MAX_LENGTH}
          </span>
        </div>

        <V5ActionForm
          action={createMediaPostAction}
          operationKey="create-media-post"
          operationTitle="Publishing Aeros Media Post"
          processingDetail="Validating text-only post and indexing @mentions..."
          className="mt-2.5 space-y-3"
          onSuccessReset
        >
          {(pending) => (
            <>
              <textarea
                ref={textareaRef}
                name="content"
                rows={3}
                maxLength={MEDIA_POST_MAX_LENGTH}
                required
                defaultValue=""
                aria-label="Write a new Aeros Media post"
                onChange={(e) => {
                  setCharCount(e.target.value.length);
                  setHasPostContent(e.target.value.trim().length > 0);
                }}
                placeholder="What is happening in the Aeros economy? Tag citizens using @username..."
                className="input text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted">
                  Posts automatically expire from the live public feed after {MEDIA_RETENTION_DAYS}{" "}
                  days.
                </span>
                <button
                  type="submit"
                  disabled={pending || !hasPostContent}
                  className="btn btn-primary min-h-[40px] text-xs"
                >
                  {pending ? "Publishing..." : "Publish Post"}
                </button>
              </div>
            </>
          )}
        </V5ActionForm>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <input
            type="search"
            value={filterMention}
            onChange={(e) => setFilterMention(e.target.value)}
            aria-label="Filter posts by username or mention"
            placeholder="Filter by @username or mention..."
            className="input w-full py-1.5 text-xs sm:max-w-xs"
          />
          {filterMention && (
            <button
              type="button"
              onClick={() => setFilterMention("")}
              className="btn btn-secondary shrink-0 py-1.5 text-xs"
            >
              Clear
            </button>
          )}
        </div>
        <span className="text-xs text-muted">
          Showing {filteredPosts.length} live post{filteredPosts.length === 1 ? "" : "s"} (last{" "}
          {MEDIA_RETENTION_DAYS} days)
        </span>
      </div>

      {/* Live Feed */}
      {filteredPosts.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">
          No live posts in the last {MEDIA_RETENTION_DAYS} days match your view. Publish the first
          update above!
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredPosts.map((post) => {
            const commentsOpen = openCommentsId === post.id;
            const commentsPanelId = `comments-${post.id}`;

            return (
              <article key={post.id} className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Link
                      href={`/u/${encodeURIComponent(post.authorUsername)}`}
                      className="break-words font-semibold hover:underline"
                    >
                      {post.authorDisplayName}
                    </Link>
                    <Link
                      href={`/u/${encodeURIComponent(post.authorUsername)}`}
                      className="font-mono text-xs text-muted hover:underline"
                    >
                      @{post.authorUsername}
                    </Link>
                    {post.isOfficialGov && (
                      <span className="rounded bg-foreground px-2 py-0.5 text-[10px] font-bold text-background">
                        OFFICIAL
                      </span>
                    )}
                    {post.moderationStatus === "FLAGGED" && (
                      <span className="badge badge-suspended text-[10px]">
                        FLAGGED: {post.moderatorReason || "Under review"}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <time dateTime={post.createdAt} title={post.postNumber}>
                      {formatMediaTimestamp(post.createdAt)}
                    </time>
                    <span aria-hidden="true">·</span>
                    <Link
                      href={`/pay?to=${encodeURIComponent(post.authorUsername)}`}
                      className="rounded border border-border bg-surface px-2 py-0.5 font-semibold text-foreground transition-colors hover:bg-foreground hover:text-background"
                    >
                      Send Aeros <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </div>

                {/* Post Content with clickable @mentions */}
                <p className="mt-3 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-relaxed">
                  {renderContentWithMentions(post.content)}
                </p>

                {/* Interaction Bar: Like, Comment, Share, Expiry */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <V5ActionForm
                      action={toggleMediaLikeAction}
                      operationKey={`like-${post.id}`}
                      operationTitle="Updating Like"
                      className="inline-block"
                    >
                      {(pending) => (
                        <>
                          <input type="hidden" name="postId" value={post.id} />
                          <button
                            type="submit"
                            disabled={pending}
                            aria-pressed={post.likedByMe}
                            aria-label={`${post.likedByMe ? "Unlike" : "Like"} post (${post.likesCount})`}
                            className={`inline-flex min-h-[36px] items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 ${
                              post.likedByMe
                                ? "border-foreground bg-foreground text-background"
                                : "border-border bg-surface text-foreground hover:border-foreground"
                            }`}
                          >
                            <span aria-hidden="true">♥</span> {post.likesCount}
                          </button>
                        </>
                      )}
                    </V5ActionForm>

                    <button
                      type="button"
                      aria-expanded={commentsOpen}
                      aria-controls={commentsPanelId}
                      onClick={() => setOpenCommentsId(commentsOpen ? null : post.id)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50"
                    >
                      <span aria-hidden="true">💬</span> {post.commentsCount} Comment
                      {post.commentsCount === 1 ? "" : "s"}
                    </button>

                    <V5ActionForm
                      action={recordMediaShareAction}
                      operationKey={`share-${post.id}`}
                      operationTitle="Sharing Post"
                      className="inline-block"
                    >
                      {(pending) => (
                        <>
                          <input type="hidden" name="postId" value={post.id} />
                          <button
                            type="submit"
                            disabled={pending}
                            aria-label={`Share post (${post.sharesCount})`}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50"
                          >
                            <span aria-hidden="true">↻</span> Share ({post.sharesCount})
                          </button>
                        </>
                      )}
                    </V5ActionForm>
                  </div>

                  <span className="text-[11px] text-muted">
                    7d public window · Expires {formatMediaDate(post.expiresAt)}
                  </span>
                </div>

                {/* Expandable Comments Section */}
                {commentsOpen && (
                  <div
                    id={commentsPanelId}
                    className="mt-3 space-y-2.5 rounded-xl bg-surface p-3 text-xs"
                  >
                    {post.comments.length === 0 ? (
                      <p className="text-muted">No comments yet. Start the conversation below.</p>
                    ) : (
                      <div className="space-y-2 divide-y divide-border/60">
                        {post.comments.map((c) => (
                          <div key={c.id} className="pt-2 first:pt-0">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                <Link
                                  href={`/u/${encodeURIComponent(c.authorUsername)}`}
                                  className="font-semibold hover:underline"
                                >
                                  {c.authorDisplayName}
                                </Link>
                                <span className="font-mono text-[11px] text-muted">
                                  @{c.authorUsername}
                                </span>
                              </div>
                              <time dateTime={c.createdAt} className="text-[11px] text-muted">
                                {formatMediaTimestamp(c.createdAt)}
                              </time>
                            </div>
                            <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-foreground">
                              {renderContentWithMentions(c.content)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    <V5ActionForm
                      action={createMediaCommentAction}
                      operationKey={`comment-${post.id}`}
                      operationTitle="Posting Comment"
                      className="flex gap-2 pt-2"
                      onSuccessReset
                    >
                      {(pending) => (
                        <>
                          <input type="hidden" name="postId" value={post.id} />
                          <input
                            name="content"
                            maxLength={MEDIA_COMMENT_MAX_LENGTH}
                            required
                            pattern=".*\S.*"
                            aria-label={`Write a comment on ${post.authorDisplayName}'s post`}
                            placeholder="Write a comment..."
                            className="input min-w-0 flex-1 py-1.5 text-xs"
                          />
                          <button
                            type="submit"
                            disabled={pending}
                            className="btn btn-primary min-h-[36px] shrink-0 px-3 py-1.5 text-xs"
                          >
                            {pending ? "..." : "Reply"}
                          </button>
                        </>
                      )}
                    </V5ActionForm>
                  </div>
                )}

                {/* Optional Moderator Controls */}
                {canModerate && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-2.5 text-xs">
                    <span className="font-semibold text-muted">Platform Moderation:</span>
                    <V5ActionForm
                      action={moderateMediaPostAction}
                      operationKey={`mod-flag-${post.id}`}
                      operationTitle={`Flagging ${post.postNumber}`}
                      className="inline-flex gap-1"
                    >
                      {(pending) => (
                        <>
                          <input type="hidden" name="postId" value={post.id} />
                          <input type="hidden" name="action" value="FLAG" />
                          <input
                            type="hidden"
                            name="reason"
                            value="Community guideline notice"
                          />
                          <button
                            type="submit"
                            disabled={pending}
                            className="btn btn-secondary px-2 py-1 text-[11px]"
                          >
                            Flag
                          </button>
                        </>
                      )}
                    </V5ActionForm>
                    <V5ActionForm
                      action={moderateMediaPostAction}
                      operationKey={`mod-hide-${post.id}`}
                      operationTitle={`Hiding ${post.postNumber}`}
                      className="inline-flex gap-1"
                    >
                      {(pending) => (
                        <>
                          <input type="hidden" name="postId" value={post.id} />
                          <input type="hidden" name="action" value="HIDE" />
                          <input
                            type="hidden"
                            name="reason"
                            value="Removed by platform moderation"
                          />
                          <button
                            type="submit"
                            disabled={pending}
                            className="btn btn-danger px-2 py-1 text-[11px]"
                          >
                            Hide Post
                          </button>
                        </>
                      )}
                    </V5ActionForm>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}
