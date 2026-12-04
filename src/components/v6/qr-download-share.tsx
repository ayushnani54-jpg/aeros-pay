"use client";

import { useEffect, useRef, useState } from "react";

export function QrDownloadButton({
  svgMarkup,
  filename,
}: {
  svgMarkup: string;
  filename: string;
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const activeUrlRef = useRef<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }
    };
  }, []);

  const normalizeSvgForCanvas = (rawSvg: string, size: number) => {
    let normalized = rawSvg.trim();
    if (!/\bxmlns=/.test(normalized)) {
      normalized = normalized.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    if (!/\bwidth=/.test(normalized)) {
      normalized = normalized.replace("<svg", `<svg width="${size}"`);
    }
    if (!/\bheight=/.test(normalized)) {
      normalized = normalized.replace("<svg", `<svg height="${size}"`);
    }
    return normalized;
  };

  const handleDownload = () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadError(null);
    let url: string | null = null;
    try {
      const size = 512;
      const pad = 40;
      const svgBlob = new Blob([normalizeSvgForCanvas(svgMarkup, size)], {
        type: "image/svg+xml;charset=utf-8",
      });
      url = URL.createObjectURL(svgBlob);
      activeUrlRef.current = url;
      const img = new Image();
      const cleanup = () => {
        img.onload = null;
        img.onerror = null;
        if (url) {
          URL.revokeObjectURL(url);
          if (activeUrlRef.current === url) activeUrlRef.current = null;
        }
        if (mountedRef.current) setDownloading(false);
      };
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = size + pad * 2;
          canvas.height = size + pad * 2;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas unavailable");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, pad, pad, size, size);
          const pngUrl = canvas.toDataURL("image/png");
          const safeBase = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
          const a = document.createElement("a");
          a.href = pngUrl;
          a.download = safeBase.endsWith(".png") ? safeBase : `${safeBase}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
        } catch {
          if (mountedRef.current) setDownloadError("Could not export QR PNG. Please try again.");
        } finally {
          cleanup();
        }
      };
      img.onerror = () => {
        if (mountedRef.current) setDownloadError("Could not render QR image.");
        cleanup();
      };
      img.src = url;
    } catch {
      if (url) URL.revokeObjectURL(url);
      activeUrlRef.current = null;
      if (mountedRef.current) {
        setDownloadError("Could not prepare QR download.");
        setDownloading(false);
      }
    }
  };

  return (
    <div>
    <button
      type="button"
      onClick={handleDownload}
      disabled={downloading}
      aria-busy={downloading}
      className="btn btn-secondary mt-2 inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 text-xs"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      {downloading ? "Preparing PNG…" : "Download QR (PNG)"}
    </button>
    {downloadError && (
      <p role="alert" className="mt-1 text-[11px] text-danger">{downloadError}</p>
    )}
    </div>
  );
}

export function ShareInviteActions({
  profileUrl,
  inviteUrl,
  username,
}: {
  profileUrl: string;
  inviteUrl: string;
  username: string;
}) {
  const [copiedWhich, setCopiedWhich] = useState<"profile" | "invite" | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const copy = async (text: string, which: "profile" | "invite") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWhich(which);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedWhich(null), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const shareNative = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Join @${username} on Aeros Pay`,
          text: `Join Aeros Pay using my invitation link and get started with bonus Aeros!`,
          url: inviteUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
      }
    }
    void copy(inviteUrl, "invite");
  };

  return (
    <div className="flex flex-wrap gap-2">
      <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {copiedWhich === "profile"
          ? "Profile link copied to clipboard."
          : copiedWhich === "invite"
            ? "Invitation link copied to clipboard."
            : ""}
      </span>
      <button
        type="button"
        onClick={() => void copy(profileUrl, "profile")}
        className="btn btn-secondary min-h-[44px] sm:min-h-[36px] text-xs"
      >
        {copiedWhich === "profile" ? "Copied Profile Link ✓" : "Copy Profile Link"}
      </button>
      <button
        type="button"
        onClick={() => void copy(inviteUrl, "invite")}
        className="btn btn-secondary min-h-[44px] sm:min-h-[36px] text-xs"
      >
        {copiedWhich === "invite" ? "Copied Invite Link ✓" : "Copy Invite Link (+100 Aeros)"}
      </button>
      <button
        type="button"
        onClick={() => void shareNative()}
        className="btn btn-primary min-h-[44px] sm:min-h-[36px] text-xs"
      >
        Share Invite
      </button>
    </div>
  );
}
