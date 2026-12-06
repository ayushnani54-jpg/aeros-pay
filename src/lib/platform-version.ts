/**
 * AEROS PAY — CANONICAL PLATFORM VERSIONING & RELEASE REGISTRY
 *
 * This file is the single source of truth for user-facing platform upgrades.
 *
 * HOW IT WORKS:
 * Whenever a new platform version is deployed:
 * 1. Increment `CURRENT_PLATFORM_VERSION` (e.g. "6.1.0").
 * 2. Prepend a new release object to `PLATFORM_RELEASES` with user-facing highlights.
 * 3. Any citizen, business, or visitor visiting the application will automatically
 *    see a clean upgrade prompt detailing the improvements.
 *
 * CONFIDENTIALITY RULE:
 * Backend internals, internal hashes, secrets, and private administrative routes
 * MUST NEVER be included in these public release highlights.
 */

export const CURRENT_PLATFORM_VERSION = "6.3.11";
export const PLATFORM_VERSION_STORAGE_KEY = "aeros_last_seen_platform_version";

export interface PlatformRelease {
  version: string;
  title: string;
  releaseDate: string;
  tagline: string;
  highlights: string[];
  docUrl?: string;
}

export const PLATFORM_RELEASES: PlatformRelease[] = [
  {
    version: "6.3.11",
    title: "Aeros Pay V6.3.11 — Verified Referral Link Registration",
    releaseDate: "December 2026",
    tagline:
      "Invitation welcome bonuses now require a valid Aeros Pay referral link during signup.",
    highlights: [
      "Referral Link Enforcement: Citizens must register through a shared referral link or paste the full referral URL — bare usernames are no longer accepted for the Æ100 invite bonus.",
      "Clear Signup Feedback: The registration form validates pasted referral links in real time and displays the inviting citizen once verified.",
    ],
  },
  {
    version: "6.3.10",
    title: "Aeros Pay V6.3.10 — Direct In-App Pixelized Gems Account Connection",
    releaseDate: "December 2026",
    tagline:
      "Connect your Pixelized Gems account right inside the Aeros Pay Games Hub by entering your Pixelized Gems username and password.",
    highlights: [
      "Direct In-App Linking: Enter your Pixelized Gems username and password directly on /games to connect 1-to-1 without leaving Aeros Pay.",
      "Live Connected Status: View your linked Pixelized Gems username and sync status right in the Games Hub.",
      "Privacy-First Verification: Your Pixelized Gems password is verified directly and never stored by Aeros Pay.",
    ],
  },
  {
    version: "6.3.9",
    title: "Aeros Pay V6.3.9 — Official Æ Currency Symbol Across Platform & Pixelized Gems",
    releaseDate: "December 2026",
    tagline:
      "Introducing Æ as the official currency symbol for Aeros across every wallet, transfer, invoice, marketplace listing, chart, and Pixelized Gems crossover.",
    highlights: [
      "Official Æ Symbol Everywhere: Balances, transfers, taxes, invoices, contracts, jobs, and market charts now display with the crisp Æ prefix (e.g. Æ1,000), matching ₹ notation.",
      "Unified Pixelized Gems Display: Store prices, Mystery Box drops, promo codes, and linked wallet readouts on Pixelized Gems now use the exact Æ symbol.",
      "Updated FAQs & Ledger Clarity: Refreshed platform FAQs and notifications for seamless whole-number Æ readability.",
    ],
  },
  {
    version: "6.3.8",
    title: "Aeros Pay V6.3.8 — Pixelized Gems 1-to-1 Account Linking & Exclusive Store",
    releaseDate: "December 2026",
    tagline:
      "Connect your Citizen account 1-to-1 with Pixelized Gems directly from the Games Hub and spend Aeros seamlessly in the Exclusive Store.",
    highlights: [
      "One-Click Account Linking: Link your Aeros Pay Citizen account to Pixelized Gems (1 account per Citizen) directly from /games.",
      "Live Wallet Sync: View your live Aeros balance inside Pixelized Gems without leaving your game.",
      "Exclusive Store Purchases: Spend Aeros directly in the Pixelized Gems Exclusive Store with instant ledger receipts.",
    ],
  },
  {
    version: "6.3.7",
    title: "Aeros Pay V6.3.7 — Persistent Sessions, Standalone Refresh & Full Governance Visibility",
    releaseDate: "December 2026",
    tagline:
      "Stay signed in across app restarts, enjoy a branded pull-to-refresh gesture in standalone mode, and upgraded Government citizen inspection.",
    highlights: [
      "Persistent Sign-In Sessions: Your Aeros Pay session now stays signed in across app restarts instead of asking you to log in every time you reopen the app.",
      "Branded Pull-to-Refresh: Pull down from the top of any screen in standalone mode to trigger a smooth Aeros Pay refresh.",
      "Standalone Android WebView Source: Added the native standalone Android WebView app source so future APK builds run completely outside Chrome.",
    ],
  },
  {
    version: "6.3.6",
    title: "Aeros Pay V6.3.6 — Official Android App (.APK) Launch",
    releaseDate: "December 2026",
    tagline:
      "The official signed Aeros Pay Android app (.APK) is now live for direct download right from the home page and /android.",
    highlights: [
      "One-Tap Android Download: Download the signed AerosPay.apk directly from the landing page hero or /android.",
      "Live Auto-Updated App: Connects directly to the live Aeros Pay platform so new features and updates arrive automatically without reinstalling.",
      "Verified Digital Asset Links: Seamless standalone Android experience with your existing account and session.",
    ],
  },
  {
    version: "6.3.5",
    title: "Aeros Pay V6.3.5 — Android App Readiness & Live Auto-Update PWA",
    releaseDate: "December 2026",
    tagline:
      "Introducing full Progressive Web App readiness, high-resolution Android icons, live online-first update handling, and the dedicated /android app page.",
    highlights: [
      "Android App Page (/android): Dedicated installation guide and release status page for the upcoming signed Aeros Pay Android APK.",
      "High-Resolution App Icons: Crisp 192x192, 512x512, and adaptive maskable icons for clean home-screen presentation.",
      "Live Auto-Updated Experience: Streamlined caching rules ensure platform updates appear automatically on normal navigation without stale pages.",
    ],
  },
  {
    version: "6.3.4",
    title: "Aeros Pay V6.3.4 — Official Notices & Warnings + Security Hardening",
    releaseDate: "December 2026",
    tagline:
      "Introducing the Official Notices & Warnings Center (/notices), stronger anti-spam & payment security protections, and a cleaner mobile landing header.",
    highlights: [
      "Official Notices & Warnings (/notices): Send and acknowledge formal notices and warnings across Citizens, Companies, and Government, with an instant alert banner for active Government warnings.",
      "Cleaner Landing Header: Streamlined public landing navigation so the Aeros Pay logo stays crisp on every screen size.",
      "Stronger Payment & Anti-Abuse Protections: Enhanced partnership settlement controls, idempotency verification, and multi-account anti-spam defenses.",
    ],
  },
  {
    version: "6.3.3",
    title: "Aeros Pay V6.3.3 — Smooth Payment Flow, Air-Burst & Citizens Directory",
    releaseDate: "December 2026",
    tagline:
      "Redesigned Google Pay-style payment experience with instant profile payments, scroll-to-select recipients, synchronized air-burst confirmation, and the Citizens Directory in Aeros Media.",
    highlights: [
      "Smooth Payment Experience: Centered amount entry with quick-add chips, concise 2% citizen / 5% company tax summary at confirmation, and direct amount entry when tapping Pay on any profile.",
      "Search or Scroll Recipients: Find recipients by @username search or browse the scrollable Citizens & Companies list manually.",
      "Synchronized Air-Burst & Chime: Crisp theme-aware air-burst animation plays alongside the confirmation chime the instant your payment settles.",
      "Citizens Directory & Profile Friend Requests: Browse all citizens (with Government members at the top) in Aeros Media's Citizens tab and send friend requests directly from citizen profiles.",
    ],
  },
  {
    version: "6.3.2",
    title: "Aeros Pay V6.3.2 — Instant Signup, Invite Rewards, Downloadable QR & Cleaner UI",
    releaseDate: "December 2026",
    tagline:
      "Instant automated email signup, shareable invitation links with bonus Aeros, downloadable payment QR codes, Top-3 Leaderboard podium, and Instagram-style notifications.",
    highlights: [
      "Instant Email Signup: Verify your email with an instant 8-digit code and enter Aeros Pay immediately — no waiting.",
      "Shareable Profile & Invite Links: Share your profile or invitation link so friends receive bonus Aeros on signup, plus downloadable PNG payment QR codes.",
      "Instagram-Style Notifications & Top-3 Leaderboard: Compact expandable alerts, 7d/30d/All-Time Top-3 podiums, and 9 verifiable activity milestones.",
      "Dismissible Event Banner: Close the Pixelized Gems event banner anytime during your session.",
    ],
  },
  {
    version: "6.3.0",
    title: "Aeros Pay V6.3 — Friends, Structured Profile, Notifications & Deep FAQs",
    releaseDate: "December 2026",
    tagline:
      "A major usability, security, and social upgrade introducing Friends, a global Hamburger Menu with deep FAQs & legal policies, unified Notifications, and smoother mobile layouts.",
    highlights: [
      "Global Hamburger Menu & Notification Bell: Quick access to FAQs, Contact & Support, Terms & Conditions, Privacy Policy, and your full release & alert history.",
      "People & Friends System: Search citizens safely by display name or @username and send friend requests to collaborate on company partnerships.",
      "Seamless Email Verification Unlock: Returning accounts can verify their email directly from the security prompt to unlock all payment and marketplace features.",
      "Structured Profile & Cleaner Aeros Media: Organized Profile tabs (Overview, Edit Profile, Security, Companies) and a streamlined 7-day Aeros Media feed.",
    ],
  },
  {
    version: "6.1.0",
    title: "Aeros Pay V6.1 — Pixelized Gems Collaboration & Games Hub",
    releaseDate: "December 2026",
    tagline:
      "Introducing the new Games Hub in collaboration with Pixelized Gems — play games, win Diamonds every match, and unlock special-event Aeros!",
    highlights: [
      "New Games Hub (/games): Explore featured Pixelized Gems titles and launch directly into gameplay.",
      "Win Diamonds & Special-Event Aeros: Earn Diamonds in every game and redeem collaboration promo codes right inside Aeros Pay.",
      "14-Day Launch Collaboration Event: Limited-time collaboration banner & special promo drops live for 14 days.",
      "Mystery Boxes Preview: Coming soon — spend Diamonds on Mystery Boxes for bonus Diamonds and Aeros.",
    ],
  },
  {
    version: "6.0.2",
    title: "Aeros Pay V6.0.2 — Reliable Account Creation & 6-Digit Activation",
    releaseDate: "December 2026",
    tagline: "Stabilized citizen onboarding, application submission, and 6-digit access code activation.",
    highlights: [
      "Seamless Account Activation: Fixed dashboard redirect after entering your 6-digit access code.",
      "Zero-Loss Application Submissions: Account applications are reliably queued even if email delivery is busy.",
      "Direct 6-Digit Code Support: Activate your account with a direct 6-digit invite code and desired username.",
      "Clearer Validation Feedback: Unified email domain checks and improved error handling on registration.",
    ],
  },
  {
    version: "6.0.1",
    title: "Aeros Pay V6.0.1 — Interactive Preview, Onboarding & Reliability",
    releaseDate: "December 2026",
    tagline: "Incremental platform update introducing the interactive preview experience, smoother onboarding, and stability improvements.",
    highlights: [
      "Interactive Platform Preview: Explore Aeros Pay workflows and features directly from the public preview.",
      "Smoother Onboarding & Registration: Refined account registration, invite code handling, and profile settings.",
      "Improved Support & Delivery Reliability: Enhanced in-app support routing and system stability.",
      "Automatic Release Notifications: Every platform upgrade now notifies users cleanly on login.",
    ],
  },
  {
    version: "6.0.0",
    title: "Aeros Pay V6.0 — Identity, Security & Pure Dark Architecture",
    releaseDate: "November 2026",
    tagline: "A foundational upgrade bringing automated email verification, pure institutional dark mode, in-app support, and enhanced sovereign identity controls.",
    highlights: [
      "Automated 8-Digit Email Verification: Safe account onboarding with secure email code delivery.",
      "Pure Dark & Grayish Theme: Sleek, high-contrast dark mode with zero harsh glare and adaptive brand logo.",
      "In-App Official Support: Direct support ticketing system for bug reports, account assistance, and inquiries.",
      "Three-Tier Identity Progression: Unverified → Verified Limited → Active Member access architecture.",
      "Government Authority Gateway: Hardened administrative access with cryptographic single-use activation codes.",
      "Integer Monetary System: 100% whole-number Aeros supply preservation across all transactions.",
    ],
  },
  {
    version: "5.0.0",
    title: "Aeros Pay V5.0 — Historical Ledger, Citizen Jobs & Aeros Media",
    releaseDate: "October 2026",
    tagline: "Introduction of long-term historical ledger preservation, citizen jobs board, and text-only Aeros Media platform.",
    highlights: [
      "Permanent historical ledger preservation with automated integrity verification.",
      "Aeros Media text-only sovereign social microblogging feed with @mentions.",
      "Citizen Jobs Board and corporate partnership profit-sharing contracts.",
      "Enhanced enterprise invoicing, escrow workflows, and verifiable ledger auditability.",
    ],
  },
];

export function getLatestRelease(): PlatformRelease {
  return PLATFORM_RELEASES[0];
}

