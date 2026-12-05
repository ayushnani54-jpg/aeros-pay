import type { MetadataRoute } from "next";
import { getCanonicalBaseUrl } from "@/lib/constants";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getCanonicalBaseUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/register", "/preview", "/prototype", "/support", "/faq", "/android", "/terms", "/privacy"],
        disallow: [
          "/api/",
          "/gov/",
          "/government/",
          "/government-access/",
          "/dashboard",
          "/pay",
          "/send",
          "/people",
          "/companies",
          "/marketplace",
          "/market",
          "/transactions",
          "/notifications",
          "/updates",
          "/profile",
          "/my-company",
          "/invoices",
          "/contact-government",
          "/government-profile",
          "/exchange",
          "/aeros-market",
          "/refunds",
          "/media",
          "/jobs",
          "/partnerships",
          "/loans",
          "/games",
          "/notices",
          "/banned",
          "/u/",
          "/c/",
        ],
      },
      {
        userAgent: ["Googlebot", "Bingbot"],
        allow: ["/", "/login", "/register", "/preview", "/prototype", "/support", "/faq", "/android", "/terms", "/privacy"],
        disallow: ["/api/", "/gov/", "/government/", "/government-access/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
