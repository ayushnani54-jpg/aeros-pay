export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category:
    | "Top Relevant"
    | "Account & Verification"
    | "Payments & Aeros"
    | "Friends & Privacy"
    | "Companies & Partnerships"
    | "Aeros Media"
    | "Marketplace & Games"
    | "Mobile & Android App";
  isTopRelevant?: boolean;
}

export const AEROS_FAQS: FaqItem[] = [
  // --- Top Relevant FAQs ---
  {
    id: "what-is-aeros-pay",
    category: "Top Relevant",
    isTopRelevant: true,
    question: "What is Aeros Pay (Aerospay)?",
    answer:
      "Aeros Pay is a closed-loop virtual economic platform for verified citizens and registered enterprises. It provides an atomic digital ledger to send and receive whole-number Æ (Aeros), manage company treasuries, settle marketplace orders, and participate in the community.",
  },
  {
    id: "is-aeros-real-money",
    category: "Top Relevant",
    isTopRelevant: true,
    question: "Is Aeros (Æ) real money or cryptocurrency?",
    answer:
      "No. Aeros (Æ) is strictly a virtual, whole-number integer unit native to Aeros Pay. It is NOT legal tender, NOT fiat currency, and NOT a cryptocurrency or blockchain token. It cannot be mined or traded on external crypto exchanges.",
  },
  {
    id: "old-user-email-popup",
    category: "Top Relevant",
    isTopRelevant: true,
    question: "Why am I seeing an email verification pop-up when I log in?",
    answer:
      "Accounts created before our V6 identity upgrade did not have a verified email linked. Linking and verifying your email with an 8-digit code immediately unlocks full payments, marketplace, and social features while keeping your existing Aeros balance and history safe.",
  },
  {
    id: "payment-processing-time",
    category: "Top Relevant",
    isTopRelevant: true,
    question: "Why can a payment take a few seconds to complete?",
    answer:
      "Every transfer on Aeros Pay runs inside an atomic database transaction with row-level locks, idempotency protection, and supply-invariant verification. Because of these security checks, confirmation may take a few seconds.",
  },
  {
    id: "where-are-missed-updates",
    category: "Top Relevant",
    isTopRelevant: true,
    question: "How do I see updates if I haven't logged in for a month?",
    answer:
      "Click the Notification Bell icon at the top of the app to open your Notifications & Platform Updates center. Every missed release, support reply, friend request, and account alert is preserved there.",
  },

  // --- Account & Verification ---
  {
    id: "how-to-register",
    category: "Account & Verification",
    question: "How do I create a new citizen account?",
    answer:
      "Open Register, enter your desired username, email address, and password, and click Send Instant Verification Code. You will receive an 8-digit code from our official email right away — enter it to activate your account immediately.",
  },
  {
    id: "invite-link-bonus",
    category: "Account & Verification",
    question: "How do invitation links and bonus Æ work?",
    answer:
      "Copy your personal invitation link from your Profile page and share it with friends. To receive the Æ100 invitation welcome bonus (when active), your friend must open your referral link directly or paste the full referral link (e.g. https://aerospay.vercel.app/register?ref=username) during registration — typing only a username will not grant the bonus.",
  },
  {
    id: "download-payment-qr",
    category: "Payments & Aeros",
    question: "Can I download my payment QR code?",
    answer:
      "Yes! Both your personal Profile and every approved Company page include a Download QR (PNG) button so you can save and share your scannable payment QR code anywhere.",
  },
  {
    id: "payment-tax-rates",
    category: "Payments & Aeros",
    question: "What are the tax rates when sending Æ?",
    answer:
      "Citizen-to-citizen transfers carry a 2% tax, while payments to registered companies carry a 5% tax. On the payment confirmation screen, the exact tax and net amount received are displayed at the top before you confirm.",
  },
  {
    id: "citizens-directory-friends",
    category: "Friends & Privacy",
    question: "How do I find citizens and add friends on Aeros Pay?",
    answer:
      "Open Aeros Media and switch to the Citizens tab (or visit People & Friends) to browse verified citizens with Government members listed at the top. You can also send or accept friend requests directly from any citizen's profile page. Companies are business entities and cannot be added as friends.",
  },
  {
    id: "official-notices-warnings",
    category: "Top Relevant",
    isTopRelevant: true,
    question: "What are Official Notices & Warnings?",
    answer:
      "The Notices & Warnings Center (/notices) lets Government, approved Companies, and active Citizens issue formal notices or warnings with clear severity levels (Info, Caution, Warning, and Government-only Final Warning). Recipients are alerted with an active banner for unacknowledged Government warnings and can acknowledge notices directly.",
  },
  {
    id: "signup-bonus-cap",
    category: "Account & Verification",
    question: "Do all new accounts receive a welcome Æ allocation?",
    answer:
      "Welcome allocations are subject to a configurable cap set by the Aeros Reserve Authority (for example, the first 10 new citizens). Once the cap is reached, new citizens can still join with Æ0 and earn Æ through jobs, marketplace sales, or transfers.",
  },
  {
    id: "banned-account-purge",
    category: "Account & Verification",
    question: "What happens to banned vs. suspended accounts?",
    answer:
      "Suspended accounts retain their balances and can still view their history until the suspension expires. Permanently banned accounts have any remaining personal or company Aeros swept back to the Central Reserve after 24 hours, and all personal data is permanently purged.",
  },

  // --- Payments & Aeros ---
  {
    id: "whole-number-aeros",
    category: "Payments & Aeros",
    question: "Why are there no decimals or cents in Æ?",
    answer:
      "Aeros Pay enforces strict integer-only accounting at the database level so rounding drift or floating-point errors can never occur. Every balance, fee, and settlement is an exact whole integer.",
  },
  {
    id: "transaction-history-storage",
    category: "Payments & Aeros",
    question: "How is my transaction history stored?",
    answer:
      "Active operational balances and recent transactions live in our primary database for instant access, while older terminal records are cryptographically verified and archived to our append-only historical ledger.",
  },

  // --- Friends & Privacy ---
  {
    id: "friends-vs-strangers",
    category: "Friends & Privacy",
    question: "Why do we have Friends on Aeros Pay?",
    answer:
      "You can pay any citizen or buy/sell on the Marketplace without being friends. However, forming Company Partnerships and deeper business collaborations requires an accepted Friendship (via People & Friends) to protect against unauthorized proposals.",
  },
  {
    id: "directory-privacy",
    category: "Friends & Privacy",
    question: "Is my phone number or email visible in the People directory?",
    answer:
      "Never. The People directory only displays your Display Name and @username. Your private sign-in email, phone number, and wallet balance are never exposed to other users.",
  },

  // --- Companies & Partnerships ---
  {
    id: "create-company",
    category: "Companies & Partnerships",
    question: "How do Companies and Corporate Treasuries work?",
    answer:
      "Verified citizens can apply to register a Company wallet with its own @handle, invoicing tools, marketplace listings, job postings, and separate corporate balance. You can switch between your personal wallet and company wallet from the dashboard.",
  },

  // --- Aeros Media ---
  {
    id: "aeros-media-7-days",
    category: "Aeros Media",
    question: "Why do Aeros Media posts expire after 7 days?",
    answer:
      "Aeros Media is an ephemeral text-first community feed with a strict 7-day hot retention window. Posts automatically expire after 7 days to keep the feed fresh, lightweight, and fast.",
  },

  // --- Marketplace, Market & Games ---
  {
    id: "games-and-promo-codes",
    category: "Marketplace & Games",
    question: "How do Games Hub, Pixelized Gems account linking, and promo codes work?",
    answer:
      "Visit the Games Hub (/games) from the navigation bar and enter your Pixelized Gems username and password right inside the Connect Your Pixelized Gems Account card to link 1-to-1 with your Citizen wallet. Your Pixelized Gems password is verified directly and never stored by Aeros Pay. Once linked, your live Æ balance syncs with Pixelized Gems for Exclusive Store purchases, and you can play featured titles, earn Diamonds, and redeem official collaboration promo codes for bonus Æ inside Aeros Pay.",
  },

  // --- Android App & Mobile Access ---
  {
    id: "android-app-install",
    category: "Mobile & Android App",
    question: "How does the Aeros Pay Android app work and stay updated?",
    answer:
      "The official Aeros Pay Android app connects directly to the live Aeros Pay platform using your existing account and persistent session. Whenever new platform features or security improvements are released, you receive them automatically during normal use without needing to reinstall the APK. An active internet connection is required.",
  },
  {
    id: "android-app-session-refresh",
    category: "Mobile & Android App",
    question: "Will I stay signed in when I close and reopen Aeros Pay, and how do I refresh?",
    answer:
      "Yes. Citizen sessions persist for up to 7 days across app and browser restarts until you sign out. In standalone mobile mode, simply pull down from the top of the screen to trigger the Aeros Pay refresh animation.",
  },
];
