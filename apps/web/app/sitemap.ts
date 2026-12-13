import type { MetadataRoute } from "next";
import { PUBLIC_PATHS, SITE_URL } from "@/lib/site";

const PRIORITY: Record<(typeof PUBLIC_PATHS)[number], number> = {
  "/login": 1,
  "/cadastro": 0.9,
  "/termos": 0.3,
  "/termos/privacidade": 0.3,
};

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path.startsWith("/termos") ? "yearly" : "monthly",
    priority: PRIORITY[path],
  }));
}
