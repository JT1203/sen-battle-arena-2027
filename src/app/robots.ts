import type { MetadataRoute } from "next";
import { EVENT_CONFIG } from "@/config/event";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${EVENT_CONFIG.siteUrl}/sitemap.xml`,
  };
}
