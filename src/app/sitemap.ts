import type { MetadataRoute } from "next";
import { EVENT_CONFIG } from "@/config/event";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: EVENT_CONFIG.siteUrl,
      lastModified: new Date("2026-12-24"),
      changeFrequency: "daily",
      priority: 1,
    },
  ];
}
